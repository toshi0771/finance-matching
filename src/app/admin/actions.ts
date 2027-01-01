'use server';

import { currentUser } from '@clerk/nextjs/server';
import { createAdminClient } from '@/lib/supabase';
import { revalidatePath } from 'next/cache';
import { deliverInquiry, getAccount, refreshAccepts } from '@/lib/company-billing';
import { geocode } from '@/lib/geocode';
import { SITE, tryMail } from '@/lib/mail';

async function assertAdmin() {
  const user = await currentUser();
  if (!user || user.publicMetadata?.role !== 'admin') {
    throw new Error('Unauthorized');
  }
}

export async function updateInquiryStatus(inquiryId: string, status: string) {
  await assertAdmin();
  const client = createAdminClient();
  const { error } = await client
    .from('inquiries')
    .update({ status })
    .eq('id', inquiryId);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/inquiries');
}

export async function toggleCompanyVisibility(companyId: string, isActive: boolean) {
  await assertAdmin();
  const account = await getAccount(companyId);
  if (isActive && account && account.review_status !== 'approved') throw new Error('先に承認してください');
  const client = createAdminClient();
  const { error } = await client
    .from('finance_companies')
    .update({ is_active: isActive })
    .eq('id', companyId);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/companies');
}

export async function approveCompany(companyId: string) {
  await assertAdmin();
  const db = createAdminClient();
  const account = await getAccount(companyId);
  if (!account) throw new Error('会社の登録情報がありません');
  const { data: company } = await db.from('finance_companies').select('name, lat').eq('id', companyId).single();
  const position = company?.lat == null ? await geocode(account.address) : null;

  const { error } = await db
    .from('company_accounts')
    .update({ review_status: 'approved', review_note: null, reviewed_at: new Date().toISOString() })
    .eq('company_id', companyId);
  if (error) throw new Error(error.message);
  const { error: showErr } = await db
    .from('finance_companies')
    .update({ is_active: true, ...(position ?? {}) })
    .eq('id', companyId);
  if (showErr) throw new Error(showErr.message);
  const accepts = await refreshAccepts(companyId);

  await tryMail({
    to: account.contact_email,
    subject: '【MoneyFind】掲載を開始しました',
    text: `${company?.name ?? ''}
${account.contact_name} 様

ご登録ありがとうございます。内容を確認し、地図への掲載を開始しました。
${accepts ? '問い合わせがあると、このメールアドレスにお届けします。' : '\nお支払い用のカードがまだ登録されていないため、問い合わせは受け付けていません。次のページからご登録をお願いします。'}
${SITE}/company

MoneyFind`,
  });
  revalidatePath('/admin/companies');
}

export async function rejectCompany(companyId: string, note: string) {
  await assertAdmin();
  const reason = note.trim().slice(0, 500);
  if (!reason) throw new Error('理由を入力してください');
  const db = createAdminClient();
  const account = await getAccount(companyId);
  if (!account) throw new Error('会社の登録情報がありません');
  const { error } = await db
    .from('company_accounts')
    .update({ review_status: 'rejected', review_note: reason, reviewed_at: new Date().toISOString() })
    .eq('company_id', companyId);
  if (error) throw new Error(error.message);
  const { error: hideErr } = await db.from('finance_companies').update({ is_active: false }).eq('id', companyId);
  if (hideErr) throw new Error(hideErr.message);
  await refreshAccepts(companyId);

  await tryMail({
    to: account.contact_email,
    subject: '【MoneyFind】掲載のお申し込みについて',
    text: `${account.contact_name} 様

お申し込みありがとうございます。内容を確認しましたが、今回は掲載を見送らせていただきました。

理由:
${reason}

内容を直して、もう一度お申し込みいただけます。
${SITE}/company/register

MoneyFind`,
  });
  revalidatePath('/admin/companies');
}

// 会社へのメールが届いていない問い合わせを、送り直す
export async function resendInquiry(inquiryId: string) {
  await assertAdmin();
  await deliverInquiry(inquiryId);
  revalidatePath('/admin/inquiries');
}
