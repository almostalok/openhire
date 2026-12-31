import test from "node:test";
import assert from "node:assert/strict";
import mail from "../dist/api/mail.js";

test("Brevo checks the active sender, sends only the intended content and rejects quota errors", async (t) => {
  process.env.OH_BREVO_KEY = "test-only";
  process.env.OH_MAIL_FROM = "sender@example.org";
  const request = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.headers["api-key"], "test-only");
    assert.equal(options.redirect, "error");
    if (url === "https://api.brevo.com/v3/senders")
      return Response.json({
        senders: [{ email: "sender@example.org", active: true }],
      });
    assert.equal(url, "https://api.brevo.com/v3/smtp/email");
    assert.equal(options.method, "POST");
    assert.deepEqual(JSON.parse(options.body), {
      sender: { name: "Open Hire", email: "sender@example.org" },
      to: [{ email: "candidate@example.org" }],
      subject: "Confirm",
      textContent: "Synthetic confirmation",
    });
    return Response.json({ messageId: "test" });
  });
  const provider = mail.mailTransport();
  const message = {
    to: "candidate@example.org",
    subject: "Confirm",
    text: "Synthetic confirmation",
  };
  await provider.verify();
  await provider.sendMail(message);
  request.mock.mockImplementation(
    async () => new Response("", { status: 429 }),
  );
  await assert.rejects(provider.sendMail(message), /rejected/);
  await assert.rejects(provider.verify(), /Verify/);
});
