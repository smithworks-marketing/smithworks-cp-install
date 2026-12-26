import nodemailer from "nodemailer";

export async function sendMail(message: { to: string; subject: string; text: string }) {
  const host = process.env.SMTP_HOST || "";
  const from = process.env.SMTP_FROM || "";
  if (!host || !from) return false;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER || "";
  const pass = process.env.SMTP_PASSWORD || process.env.SMTP_API_KEY || "";
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: user ? { user, pass } : undefined,
  });
  await transport.sendMail({ from, to: message.to, subject: message.subject, text: message.text });
  return true;
}
