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
