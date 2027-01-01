import { Resend } from 'resend';

const FROM = 'MoneyFind <noreply@mail.moneyfind.online>';

// 送れなかったときは必ずエラーにする(Resendは失敗しても例外を出さないため)
export async function sendMail(mail: { to: string; subject: string; text: string; replyTo?: string }) {
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: FROM,
    to: mail.to,
    subject: mail.subject.replace(/[\r\n]+/g, ' ').slice(0, 200),
    text: mail.text,
    ...(mail.replyTo && { replyTo: mail.replyTo }),
  });
  if (error) throw new Error(`mail: ${error.name} ${error.message}`);
}

// 本筋の処理を止めたくないお知らせ用
export async function tryMail(mail: Parameters<typeof sendMail>[0]) {
  try {
    await sendMail(mail);
  } catch (err) {
    console.error('[mail]', err);
  }
}

export const SITE = 'https://moneyfind.online';
