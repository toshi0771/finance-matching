import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { stripe } from '@/lib/stripe';
import { createAdminClient } from '@/lib/supabase';
import { ensureCustomer, getAccount, hasActivePlan } from '@/lib/company-billing';

export async function POST(request: NextRequest) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'ログインが必要です' }, { status: 401 });
  }

  try {
    const { data: company } = await createAdminClient()
      .from('finance_companies')
      .select('id, name')
      .eq('clerk_user_id', userId)
      .maybeSingle();
    const account = company && (await getAccount(company.id));
    // 会社がないまま、または審査の前に、支払いだけが済んでしまうのを防ぐ
    if (!company || !account) {
      return NextResponse.json({ error: '先に会社の登録をお願いします。' }, { status: 409 });
    }
    if (account.review_status !== 'approved') {
      return NextResponse.json({ error: '運営の確認が終わると、お申し込みいただけます。' }, { status: 409 });
    }

    const customer = await ensureCustomer(account, company.name);
    const current = await stripe.subscriptions.list({ customer, status: 'all', limit: 20 });
    const busy = current.data.some(s => ['active', 'trialing', 'past_due', 'unpaid', 'incomplete'].includes(s.status));
    if (busy || (await hasActivePlan(company.id))) {
      return NextResponse.json({ error: 'すでにお申し込み済みです。' }, { status: 409 });
    }

    const origin = new URL(request.url).origin;
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer,
      locale: 'ja',
      line_items: [{ price: process.env.STRIPE_PRICE_ID!, quantity: 1 }],
      subscription_data: { metadata: { company_id: company.id, clerk_user_id: userId } },
      success_url: `${origin}/company?plan=done`,
      cancel_url: `${origin}/company/pricing`,
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error('[create-subscription]', err);
    return NextResponse.json({ error: 'お申し込みの画面を開けませんでした。時間をおいてお試しください。' }, { status: 500 });
  }
}
