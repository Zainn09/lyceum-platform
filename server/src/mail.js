import nodemailer from 'nodemailer';

/**
 * Sends through SMTP when SMTP_URL is set. Without it, development prints the
 * mail to the console; production only warns, because these messages contain
 * one-time sign-in links that don't belong in server logs.
 */
export function createMailer(env = process.env) {
  if (env.SMTP_URL) {
    const transport = nodemailer.createTransport(env.SMTP_URL);
    const from = env.MAIL_FROM || 'Lyceum <no-reply@localhost>';
    return { send: (to, subject, text) => transport.sendMail({ from, to, subject, text }) };
  }
  return {
    async send(to, subject, text) {
      if (env.NODE_ENV === 'test') return;
      if (env.NODE_ENV === 'production') console.warn(`[mail] SMTP_URL is not set, so "${subject}" was not sent.`);
      else console.log(`[mail] to=${to} subject="${subject}"\n${text}`);
    }
  };
}
