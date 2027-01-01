import Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { createAdminClient } from '@/lib/supabase';
import { SITE, sendMail, tryMail } from '@/lib/mail';

// このファイルの関数は、サーバーの中からだけ呼ぶ。'use server' は付けない
export const INQUIRY_FEE = 5000;

export type CompanyAccount = {
  company_id: string;
  address: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  review_status: 'pending' | 'approved' | 'rejected';
  review_note: string | null;
  stripe_customer_id: string | null;
  card_status: 'none' | 'ready' | 'failed';
  card_payment_method: string | null;
  card_last4: string | null;
  card_session_id: string | null;
};

export async function getAccount(companyId: string): Promise<CompanyAccount | null> {
  const { data, error } = await createAdminClient()
    .from('company_accounts')
    .select('*')
    .eq('company_id', companyId)
    .maybeSingle();
  if (error) throw new Error(`company_accounts: ${error.message}`);
  return data as CompanyAccount | null;
}

async function saveAccount(companyId: string, patch: Partial<CompanyAccount>) {
  const { error } = await createAdminClient().from('company_accounts').update(patch).eq('company_id', companyId);
  if (error) throw new Error(`company_accounts: ${error.message}`);
}

export async function hasActivePlan(companyId: string): Promise<boolean> {
  const db = createAdminClient();
  const { data, error } = await db
    .from('company_plans')
    .select('id, status, stripe_subscription_id')
    .eq('company_id', companyId)
    .in('status', ['active', 'past_due']);
  if (error) throw new Error(`company_plans: ${error.message}`);
  if (data.some(p => p.status === 'active')) return true;
  // 支払い遅延のあとに払い直されていれば、有料に戻す(5,000円を二重にいただかないため)
  for (const plan of data) {
    const sub = await stripe.subscriptions.retrieve(plan.stripe_subscription_id as string);
    if (sub.status === 'active') {
      await db.from('company_plans').update({ status: 'active' }).eq('id', plan.id);
      return true;
    }
  }
  return false;
}

// 問い合わせを受けられるのは「承認済み」かつ「カード登録済みか有料プラン」の会社だけ
export async function refreshAccepts(companyId: string): Promise<boolean> {
  const account = await getAccount(companyId);
  const accepts =
    account?.review_status === 'approved' && (account.card_status === 'ready' || (await hasActivePlan(companyId)));
  const { error } = await createAdminClient()
    .from('finance_companies')
    .update({ accepts_inquiries: accepts })
    .eq('id', companyId);
  if (error) throw new Error(`finance_companies: ${error.message}`);
  return accepts;
}

// Stripeの顧客を1社に1つだけ作る
export async function ensureCustomer(account: CompanyAccount, name: string): Promise<string> {
  if (account.stripe_customer_id) return account.stripe_customer_id;
  const customer = await stripe.customers.create(
    { name, email: account.contact_email, metadata: { company_id: account.company_id } },
    { idempotencyKey: `customer-${account.company_id}-${account.contact_email}` },
  );
  await saveAccount(account.company_id, { stripe_customer_id: customer.id });
  return customer.id;
}

// カード登録の画面(Stripe側)を作る
export async function createCardSession(companyId: string, name: string, origin: string): Promise<string> {
  const account = await getAccount(companyId);
  if (!account) throw new Error('account not found');
  const session = await stripe.checkout.sessions.create({
    mode: 'setup',
    customer: await ensureCustomer(account, name),
    payment_method_types: ['card'],
    locale: 'ja',
    metadata: { company_id: companyId },
    success_url: `${origin}/api/stripe/card-return`,
    cancel_url: `${origin}/company`,
  });
  await saveAccount(companyId, { card_session_id: session.id });
  return session.url!;
}

// Stripeの画面で登録が終わっていれば、そのカードを使うように記録する。何度呼んでもよい
export async function syncCard(companyId: string): Promise<void> {
  const account = await getAccount(companyId);
  if (!account?.card_session_id || !account.stripe_customer_id) return;
  const session = await stripe.checkout.sessions.retrieve(account.card_session_id, {
    expand: ['setup_intent.payment_method'],
  });
  if (session.status === 'expired') return saveAccount(companyId, { card_session_id: null });
  const intent = session.setup_intent as Stripe.SetupIntent | null;
  const method = intent?.payment_method as Stripe.PaymentMethod | null | undefined;
  if (session.status !== 'complete' || intent?.status !== 'succeeded' || !method) return;
  if (session.customer !== account.stripe_customer_id) return;

  await stripe.customers.update(account.stripe_customer_id, {
    invoice_settings: { default_payment_method: method.id },
  });
  await saveAccount(companyId, {
    card_status: 'ready',
    card_payment_method: method.id,
    card_last4: method.card?.last4 ?? null,
    card_session_id: null,
  });
  await refreshAccepts(companyId);
}

// 5,000円を引き落とす
// paid=済み / rejected=カードが使えない / unknown=通信が切れて結果が不明(あとで通知が届く)
// それ以外の失敗(引き落とされていないと分かるもの)はエラーにする
export async function chargeInquiry(
  inquiryId: string,
  account: CompanyAccount,
): Promise<'paid' | 'rejected' | 'unknown'> {
  if (account.card_status !== 'ready' || !account.stripe_customer_id || !account.card_payment_method) return 'rejected';
  const db = createAdminClient();
  const { error } = await db
    .from('inquiry_fees')
    .insert({ inquiry_id: inquiryId, amount: INQUIRY_FEE, status: 'pending' });
  if (error) throw new Error(`inquiry_fees: ${error.message}`);

  try {
    const intent = await stripe.paymentIntents.create(
      {
        amount: INQUIRY_FEE,
        currency: 'jpy',
        customer: account.stripe_customer_id,
        payment_method: account.card_payment_method,
        payment_method_types: ['card'],
        off_session: true,
        confirm: true,
        description: 'MoneyFind 問い合わせ手数料',
        receipt_email: account.contact_email,
        metadata: { inquiry_id: inquiryId, company_id: account.company_id },
      },
      { idempotencyKey: `inquiry-${inquiryId}` },
    );
    await db.from('inquiry_fees').update({ stripe_invoice_id: intent.id }).eq('inquiry_id', inquiryId);
    if (intent.status !== 'succeeded') return 'unknown';
    await markPaid(inquiryId);
    return 'paid';
  } catch (err) {
    console.error('[charge]', inquiryId, err instanceof Error ? err.message : err);
    if (err instanceof Stripe.errors.StripeCardError || err instanceof Stripe.errors.StripeInvalidRequestError) {
      return 'rejected';
    }
    if (
      err instanceof Stripe.errors.StripeAuthenticationError ||
      err instanceof Stripe.errors.StripePermissionError ||
      err instanceof Stripe.errors.StripeRateLimitError
    ) {
      throw err;
    }
    return 'unknown';
  }
}

export async function markPaid(inquiryId: string) {
  const { error } = await createAdminClient()
    .from('inquiry_fees')
    .update({ status: 'paid', paid_at: new Date().toISOString() })
    .eq('inquiry_id', inquiryId)
    .eq('status', 'pending');
  if (error) throw new Error(`inquiry_fees: ${error.message}`);
}

// カードが使えなくなったら受付を止め、会社に知らせる
export async function markCardFailed(account: CompanyAccount, companyName: string) {
  await saveAccount(account.company_id, { card_status: 'failed' });
  await refreshAccepts(account.company_id);
  await tryMail({
    to: account.contact_email,
    subject: '【MoneyFind】カードをご確認ください(問い合わせの受付を止めています)',
    text: `${companyName}
${account.contact_name} 様

お客様から問い合わせがありましたが、ご登録のカードで手数料をお支払いいただけなかったため、受け付けできませんでした。
今回の手数料は発生していません。

カードを登録し直していただくと、すぐに受付を再開します。
${SITE}/company

MoneyFind`,
  });
}

// 問い合わせを会社にメールで届ける。二重に届かないよう、先に「届けた」印を付けてから送る
export async function deliverInquiry(inquiryId: string): Promise<void> {
  const db = createAdminClient();
  const { data: claimed, error } = await db
    .from('inquiries')
    .update({ notified_at: new Date().toISOString() })
    .eq('id', inquiryId)
    .is('notified_at', null)
    .select('company_id, message, users(name, email, phone, prefecture, city, occupation, user_type), finance_companies(name)');
  if (error) throw new Error(`inquiries: ${error.message}`);
  const row = claimed?.[0];
  if (!row) return;

  try {
    const account = await getAccount(row.company_id as string);
    if (!account) throw new Error('account not found');
    const user = row.users as unknown as Record<string, string | null> | null;
    const company = row.finance_companies as unknown as { name: string } | null;
    await sendMail({
      to: account.contact_email,
      subject: '【MoneyFind】新しい問い合わせが届きました',
      replyTo: user?.email ?? undefined,
      text: `${company?.name ?? ''}
${account.contact_name} 様

MoneyFindから問い合わせが届きました。お客様へ直接ご連絡をお願いします。

ご利用　: ${user?.user_type === 'corporate' ? '法人' : '個人・個人事業主'}
お名前　: ${user?.name ?? '(未登録)'}
メール　: ${user?.email ?? '—'}
電話番号: ${user?.phone ?? '—'}
お住まい: ${user?.prefecture ?? ''}${user?.city ?? ''}
職業・業種: ${user?.occupation ?? '—'}

ご相談内容:
${row.message ?? ''}

---
お客様の情報は、このご相談への対応にだけお使いください。
MoneyFind ${SITE}`,
    });
  } catch (err) {
    await db.from('inquiries').update({ notified_at: null }).eq('id', inquiryId);
    throw err;
  }
}
