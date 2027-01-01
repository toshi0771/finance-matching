import { NextRequest, NextResponse } from 'next/server';
import { sendMail } from '@/lib/mail';

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = text(body.name, 100);
    const email = text(body.email, 200);
    const company = text(body.company, 200);
    const message = text(body.message, 5000);
    if (!name || !message || !/^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/.test(email)) {
      return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
    }

    await sendMail({
      to: process.env.ADMIN_EMAIL!,
      subject: body.type === 'company' ? `【業者様からのお問い合わせ】${company} ${name}` : `【ユーザーからのお問い合わせ】${name}`,
      replyTo: email,
      text: `お名前: ${name}\n${company ? `会社名: ${company}\n` : ''}メール: ${email}\n\n内容:\n${message}`,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[contact]', error);
    return NextResponse.json({ error: 'Failed to send' }, { status: 500 });
  }
}
