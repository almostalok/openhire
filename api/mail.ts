import nodemailer from "nodemailer";

const env = process.env;
export function mailReady() {
  return Boolean(
    env.OH_MAIL_FROM && (env.OH_SMTP_URL || env.OH_BREVO_KEY?.trim()),
  );
}

export function mailTransport() {
  const key = env.OH_BREVO_KEY?.trim();
  if (!key) return nodemailer.createTransport(env.OH_SMTP_URL!);
  const headers = { "api-key": key, "content-type": "application/json" };
  return {
    async sendMail(message: {
      to: string;
      from?: string;
      subject: string;
      text: string;
      messageId?: string;
    }) {
      const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers,
        redirect: "error",
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          sender: { name: "Open Hire", email: env.OH_MAIL_FROM },
          to: [{ email: message.to }],
          subject: message.subject,
          textContent: message.text,
        }),
      });
      if (!response.ok || !(await response.json()).messageId)
        throw Error("Email delivery request rejected");
    },
    async verify() {
      const response = await fetch("https://api.brevo.com/v3/senders", {
        headers,
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      });
      if (
        !response.ok ||
        !(await response.json()).senders?.some(
          (s: { email: string; active: boolean }) =>
            s.active && s.email === env.OH_MAIL_FROM,
        )
      )
        throw Error("Verify the configured sender in Brevo");
    },
    close() {},
  };
}
