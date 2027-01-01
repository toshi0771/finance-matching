import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { createAdminClient } from '@/lib/supabase';
import { deliverInquiry, markPaid } from '@/lib/company-billing';

export async function POST(request: Request) {
  const body = await request.text();
  const sig = request.headers.get('stripe-signature');

  if (!sig) {
    return NextResponse.json({ error: 'Missing stripe-signature' }, { status: 400 });
  }

  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    console.error('Webhook signature verification failed:', err);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  if (event.type === 'payment_intent.succeeded') {
    const inquiryId = event.data.object.metadata?.inquiry_id;
    if (inquiryId) {
      try {
        // 引き落としの直後に通信が切れたときも、ここで「支払済」にしてメールを届ける
        const { data, error } = await createAdminClient().from('inquiries').select('id').eq('id', inquiryId);
        if (error) throw new Error(error.message);
        if (data.length) {
          await markPaid(inquiryId);
          await deliverInquiry(inquiryId);
        }
      } catch (err) {
        console.error('[webhook]', inquiryId, err);
        return NextResponse.json({ error: 'Handler error' }, { status: 500 });
      }
    }
  }

  return NextResponse.json({ received: true });
}
