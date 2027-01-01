'use server';

import { auth } from '@clerk/nextjs/server';
import { createAdminClient } from '@/lib/supabase';
import { chargeInquiry, deliverInquiry, getAccount, hasActivePlan, markCardFailed } from '@/lib/company-billing';

export type InquiryState = {
  error?: string;
  success?: boolean;
  duplicate?: boolean;
  needsProfile?: boolean;
};

const CLOSED = 'この会社は現在、問い合わせを受け付けていません。ほかの会社をお試しください';
const DUPLICATE = { duplicate: true, error: 'この会社にはすでに問い合わせ済みです' };

export async function submitInquiry(
  companyId: string,
  _prev: InquiryState,
  formData: FormData,
): Promise<InquiryState> {
  const { userId } = await auth();
  if (!userId) return { error: 'ログインが必要です' };

  const message = String(formData.get('message') ?? '').trim();
  if (!message) return { error: '相談内容を入力してください' };
  if (message.length > 2000) return { error: '相談内容は2,000文字以内で入力してください' };

  const client = createAdminClient();

  const { data: user } = await client.from('users').select('id, name').eq('clerk_user_id', userId).maybeSingle();
  if (!user?.name) return { needsProfile: true, error: '先に、お名前と連絡先の入力をお願いします。' };

  const { data: company } = await client
    .from('finance_companies')
    .select('id, name, clerk_user_id, is_active, accepts_inquiries')
    .eq('id', String(companyId))
    .maybeSingle();
  if (!company?.is_active || !company.accepts_inquiries) return { error: CLOSED };
  if (company.clerk_user_id === userId) return { error: 'ご自身の会社には問い合わせできません' };

  const { data: existing, error: dupErr } = await client
    .from('inquiries')
    .select('id')
    .eq('company_id', company.id)
    .eq('user_id', user.id)
    .limit(1);
  if (dupErr) return { error: '問い合わせの送信に失敗しました。時間をおいてお試しください' };
  if (existing.length) return DUPLICATE;

  const { data: inquiry, error: insertErr } = await client
    .from('inquiries')
    .insert({ company_id: company.id, user_id: user.id, message, status: 'pending', is_duplicate: false })
    .select('id')
    .single();
  if (insertErr?.code === '23505') return DUPLICATE;
  if (insertErr || !inquiry) {
    console.error('[inquiry] insert:', insertErr?.message);
    return { error: '問い合わせの送信に失敗しました' };
  }

  const inquiryId = inquiry.id as string;
  let paid: Awaited<ReturnType<typeof chargeInquiry>>;
  try {
    const account = await getAccount(company.id);
    if (!account) throw new Error('account not found');
    // 有料プランは手数料なし。それ以外は、先に手数料を引き落とせたときだけ受け付ける
    paid = (await hasActivePlan(company.id)) ? 'paid' : await chargeInquiry(inquiryId, account);
    if (paid === 'rejected') {
      await client.from('inquiries').delete().eq('id', inquiryId);
      await markCardFailed(account, company.name);
      return { error: CLOSED };
    }
  } catch (err) {
    // ここに来るのは、引き落とされていないと分かっているとき。受け付けなかったことにする
    console.error('[inquiry] not charged:', err);
    await client.from('inquiries').delete().eq('id', inquiryId);
    return { error: '問い合わせの送信に失敗しました。時間をおいてお試しください' };
  }

  if (paid === 'paid') {
    // メールに失敗しても問い合わせは残る。運営管理画面に「未送信」と出て、送り直せる
    await deliverInquiry(inquiryId).catch(err => console.error('[inquiry] deliver:', err));
  }
  return { success: true };
}
