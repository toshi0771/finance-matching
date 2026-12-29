import { stripe } from '@/lib/stripe';
import { createAdminClient } from '@/lib/supabase';

// サーバー内からだけ呼ぶ。'use server' を付けると外部から呼べてしまうので付けない
export async function createInquiryCharge(inquiryId: string, companyId: string) {
  const paymentIntent = await stripe.paymentIntents.create({
    amount: 5000,
    currency: 'jpy',
    metadata: { inquiry_id: inquiryId, company_id: companyId },
  });

  const { error } = await createAdminClient().from('inquiry_fees').insert({
    inquiry_id: inquiryId,
    amount: 5000,
    status: 'pending',
    stripe_invoice_id: paymentIntent.id,
  });
  if (error) throw new Error(`inquiry_fees insert error: ${error.message}`);
}
