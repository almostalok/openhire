import Stripe from "stripe";
import nodemailer from "nodemailer";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { BadRequestException } from "@nestjs/common";
import { Me, day, nextDue } from "../shared/catalog";
import { tiers } from "../shared/platform";
import { query, transact } from "./db";
import {
  check,
  parse,
  plan,
  workspace,
  save,
  notify,
  ingest,
  now,
} from "./platform";
const env = process.env;
const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export async function requestRecovery(email: string) {
  if (!env.OH_SMTP_URL || !env.OH_MAIL_FROM)
    throw new BadRequestException("Email recovery is unavailable.");
  const code = randomBytes(16).toString("hex");
  const [row] = await query(
    "insert into recovery_codes(member,digest) select id,$2 from members where email=$1 and not demo on conflict(member) do update set digest=excluded.digest,sent=now(),attempts=0 where recovery_codes.sent<now()-interval '2 minutes' returning member",
    [email, digest(code)],
  );
  if (!row) return;
  void nodemailer
    .createTransport(env.OH_SMTP_URL)
    .sendMail({
      from: env.OH_MAIL_FROM,
      to: email,
      subject: "Reset your Open Hire password",
      text:
        "Your single-use reset code is " +
        code +
        ". It expires in ten minutes. If you did not request this, ignore this email.",
    })
    .catch(() => console.error("Password recovery delivery failed"));
}
export async function recover(
  email: string,
  code: string,
  derive: (id: string) => Promise<string>,
) {
  const ok = await transact(async (q) => {
    const [m] = await q(
      "select id from members where email=$1 and not demo for update",
      [email],
    );
    if (!m) return false;
    const [r] = await q(
      "update recovery_codes set attempts=attempts+1 where member=$1 and attempts<5 and sent>now()-interval '10 minutes' returning digest",
      [m.id],
    );
    if (!r || r.digest !== digest(code.trim().toLowerCase())) return false;
    await q("update members set secret=$1 where id=$2", [
      await derive(m.id),
      m.id,
    ]);
    await q("delete from sessions where member=$1", [m.id]);
    await q("delete from recovery_codes where member=$1", [m.id]);
    await q("delete from mail_codes where member=$1", [m.id]);
    return true;
  });
  check(ok, "Invalid or expired reset code.");
}
export async function confirmMail(me: Me, code?: unknown) {
  check(
    !me.demo && env.OH_SMTP_URL && env.OH_MAIL_FROM,
    "Email delivery is unavailable.",
  );
  if (code === undefined) {
    const value = randomBytes(8).toString("hex");
    const rows = await query(
      "insert into mail_codes(member,digest) values($1,$2) on conflict(member) do update set digest=excluded.digest,sent=now(),attempts=0 where mail_codes.sent<now()-interval '2 minutes' returning member",
      [me.id, digest(value)],
    );
    check(rows.length, "Wait two minutes before requesting another code.");
    try {
      await nodemailer.createTransport(env.OH_SMTP_URL).sendMail({
        from: env.OH_MAIL_FROM,
        to: me.email,
        subject: "Confirm your Open Hire email",
        text:
          "Enter " +
          value +
          " in Open Hire within 10 minutes. If you did not request this, ignore this message.",
      });
    } catch {
      throw new BadRequestException(
        "Could not deliver a code. Try again later.",
      );
    }
    return;
  }
  const valid = await transact(async (q) => {
    const [r] = await q(
      "update mail_codes set attempts=attempts+1 where member=$1 and attempts<5 and sent>now()-interval '10 minutes' returning digest",
      [me.id],
    );
    if (
      !r ||
      typeof code !== "string" ||
      r.digest !== digest(code.trim().toLowerCase())
    )
      return false;
    const w = await workspace(q, me.id, true);
    w.emailVerified = true;
    await save(q, me.id, w);
    await q("delete from mail_codes where member=$1", [me.id]);
    return true;
  });
  check(valid, "Invalid or expired code.");
}
export function billingReady() {
  return !!(
    env.STRIPE_SECRET_KEY &&
    env.STRIPE_WEBHOOK_SECRET &&
    env.OH_PUBLIC_URL &&
    Object.keys(tiers).every((t) => env["OH_PRICE_" + t.toUpperCase()])
  );
}
export async function checkout(me: Me, b: any) {
  check(billingReady() && !me.demo && me.role === "employer");
  const stripe = new Stripe(env.STRIPE_SECRET_KEY!);
  const w = await workspace(query, me.id);
  check(w.verified, "Verify your organization first.");
  const home = env.OH_PUBLIC_URL!;
  if (w.customer)
    return stripe.billingPortal.sessions
      .create({ customer: w.customer, return_url: home })
      .then((s) => ({ url: s.url }));
  const tier = parse(plan, b.plan);
  const session = await stripe.checkout.sessions.create(
    {
      mode: "subscription",
      line_items: [
        { quantity: 1, price: env["OH_PRICE_" + tier.toUpperCase()] },
      ],
      subscription_data: { metadata: { member: me.id } },
      success_url: home,
      cancel_url: home,
    },
    {
      idempotencyKey:
        "open-hire-" +
        me.id +
        "-" +
        tier +
        "-" +
        Math.floor(Date.now() / 600000),
    },
  );
  return { url: session.url };
}
export async function billingEvent(req: any) {
  check(billingReady());
  const stripe = new Stripe(env.STRIPE_SECRET_KEY!);
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.rawBody,
      req.headers["stripe-signature"],
      env.STRIPE_WEBHOOK_SECRET!,
    );
  } catch {
    throw new BadRequestException("Invalid billing event.");
  }
  if (!event.type.startsWith("customer.subscription."))
    return { received: true };
  const sub = await stripe.subscriptions.retrieve(
    (event.data.object as Stripe.Subscription).id,
  );
  const id = sub.metadata.member;
  if (!id) return { received: true };
  await transact(async (q) => {
    if (
      !(
        await q(
          "insert into receipts(id,member) values($1,$2) on conflict do nothing returning id",
          [event.id, id],
        )
      ).length
    )
      return;
    const w = await workspace(q, id, true);
    const item = sub.items.data[0];
    const tier = (Object.keys(tiers) as (keyof typeof tiers)[]).find(
      (t) => env["OH_PRICE_" + t.toUpperCase()] === item?.price.id,
    );
    if (!tier || (w.customer && w.customer !== sub.customer)) return;
    if (w.reference && w.reference !== sub.id && sub.status !== "active")
      return;
    w.customer =
      typeof sub.customer === "string" ? sub.customer : sub.customer.id;
    w.reference = sub.id;
    w.plan = tier;
    w.limit = tiers[tier];
    w.until = ["active", "trialing"].includes(sub.status)
      ? new Date(item.current_period_end * 1000).toISOString()
      : now();
    w.requested = undefined;
    await save(q, id, w);
    await notify(q, id, "Subscription updated");
  });
  return { received: true };
}
export async function documentAction(me: Me, b: any) {
  check(me.role === "candidate" && !me.demo);
  const bytes = Buffer.from(
    typeof b.content === "string" ? b.content : "",
    "base64",
  );
  check(
    bytes.length <= 5 * 1024 * 1024 &&
      bytes.subarray(0, 5).toString() === "%PDF-",
    "Upload a PDF up to 5 MB.",
  );
  const id = randomUUID();
  await transact(async (q) => {
    await q("select id from members where id=$1 for update", [me.id]);
    // Keep files explicitly shared on applications when replacing the profile copy.
    await q(
      "delete from documents d where d.member=$1 and not exists (select 1 from applications a where a.member=d.member and a.data->>'documentId'=d.id)",
      [me.id],
    );
    await q("insert into documents values ($1,$2,$3,$4,now())", [
      id,
      me.id,
      "Resume.pdf",
      bytes,
    ]);
    await q(
      "insert into events(member,kind,record) values ($1,'document',$2)",
      [me.id, id],
    );
  });
}
export async function download(me: Me, id: string, res: any) {
  const [r] = await query(
    "select d.content from applications a join jobs j on a.job=j.id join documents d on d.id=a.data->>'documentId' and d.member=a.member where a.id=$1 and (a.member=$2 or (j.owner=$2 and a.data->>'status'='Shortlisted' and a.data->>'withdrawn' is null))",
    [id, me.id],
  );
  check(r);
  await query(
    "insert into events(member,kind,record) values($1,'download',$2)",
    [me.id, id],
  );
  res.setHeader("Content-Disposition", 'attachment; filename="Resume.pdf"');
  res.setHeader("Content-Type", "application/pdf");
  res.end(Buffer.from(r.content));
}
export async function scheduled() {
  await query(
    "delete from recovery_codes where sent<now()-interval '10 minutes'",
  );
  await query("delete from sessions where expires<=now()");
  await query("delete from auth_limits where expires<=now()");
  await query(
    "delete from mail_codes where sent < now()-interval '10 minutes'",
  );
  const applications = await query(
    "select a.id,a.member,a.data,j.owner from applications a join jobs j on j.id=a.job",
  );
  for (const a of applications) {
    const due = nextDue(a.data);
    if (!due || Date.parse(due) > Date.now() + day) continue;
    const overdue = Date.parse(due) < Date.now();
    for (const user of overdue ? [a.owner, a.member] : [a.owner]) {
      await notify(
        query,
        user,
        overdue ? "Response overdue" : "Response due within 24 hours",
        a.id + "-" + user + "-" + due + "-" + overdue,
      );
    }
  }
  for (const c of await query(
    "select id,member,data from credentials where data->>'status' in ('Pending','Disputed') and data->>'due'<=$1",
    [now()],
  )) {
    await notify(
      query,
      c.member,
      "Assessment review still pending",
      c.id + c.data.due,
    );
  }
  const smtp = env.OH_SMTP_URL;
  if (!smtp || !env.OH_MAIL_FROM) return;
  const transport = nodemailer.createTransport(smtp);
  for (let n = 0; n < 20; n++) {
    const record = await transact(async (q) => {
      const [row] = await q(
        "select n.id,n.tries,m.email from notices n join members m on m.id=n.member join workspaces w on w.member=n.member where n.state='waiting' and n.retry<=now() and w.state->>'emailAlerts'='true' and w.state->>'emailVerified'='true' and not n.seen and not m.demo order by n.created limit 1 for update of n skip locked",
      );
      if (row)
        await q(
          "update notices set retry=now()+interval '10 minutes',tries=tries+1 where id=$1",
          [row.id],
        );
      return row;
    });
    if (!record) break;
    try {
      await transport.sendMail({
        from: env.OH_MAIL_FROM,
        to: record.email,
        subject: "Open Hire update",
        text: "Sign in to Open Hire to review a new account update.",
        messageId:
          "<" +
          Buffer.from(record.id).toString("base64url") +
          "@openhire.local>",
      });
      await query("update notices set state='sent' where id=$1", [record.id]);
    } catch {
      await query("update notices set state=$2,retry=$3 where id=$1", [
        record.id,
        record.tries >= 3 ? "failed" : "waiting",
        new Date(Date.now() + 60000 * 2 ** record.tries).toISOString(),
      ]);
    }
  }
}
export async function refreshFeeds() {
  const feeds = JSON.parse(env.OH_AUTHORIZED_FEEDS || "[]");
  for (const feed of feeds) {
    try {
      const u = new URL(feed.url);
      if (
        u.protocol !== "https:" ||
        !feed.permission ||
        !feed.source ||
        !feed.domain
      )
        throw Error();
      const r = await fetch(u, {
        redirect: "error",
        signal: AbortSignal.timeout(12000),
      });
      if (!r.ok) throw Error();
      const items = await r.json();
      await transact(async (q) => {
        await q("delete from listings where source=$1", [feed.source]);
        await ingest(q, feed.source, feed.domain, items);
        await q(
          "insert into events(member,kind,record,details) values ('worker','import',$1,$2)",
          [
            feed.source,
            JSON.stringify({
              permission: feed.permission,
              count: items.length,
            }),
          ],
        );
      });
    } catch {
      console.warn("Partner refresh failed", feed.source);
    }
  }
}
export function startJobs() {
  let running = false,
    lastFeed = 0;
  async function tick() {
    if (running) return;
    running = true;
    try {
      await scheduled();
      if (Date.now() - lastFeed > 6 * 3600000) {
        await refreshFeeds();
        lastFeed = Date.now();
      }
    } catch {
      console.warn("Open Hire worker will retry.");
    } finally {
      running = false;
    }
  }
  void tick();
  return setInterval(tick, 60000);
}
