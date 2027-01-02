'use server';

import { headers } from 'next/headers';
import { auth } from '@clerk/nextjs/server';
import { createAdminClient } from '@/lib/supabase';
import { createCardSession, refreshAccepts } from '@/lib/company-billing';
import { CATEGORIES } from '@/lib/company-options';
import { areaOf, geocode } from '@/lib/geocode';
import { SITE, tryMail } from '@/lib/mail';

export type RegisterState = { error?: string; success?: boolean };

export async function registerCompany(_prev: RegisterState, form: FormData): Promise<RegisterState> {
  const { userId } = await auth();
  if (!userId) return { error: 'ログインが必要です' };

  const text = (key: string, max: number) => String(form.get(key) ?? '').normalize('NFC').trim().slice(0, max);
  const name = text('name', 100);
  const address = text('address', 200).replace(/\s+/g, '');
  const contactName = text('contact_name', 100);
  const contactEmail = text('contact_email', 200);
  const contactPhone = text('contact_phone', 30);
  const license = text('license_number', 60) || null;
  const description = text('description', 1000) || null;
  const categories = CATEGORIES.filter(c => form.getAll('categories').includes(c));

  if (!name || !address || !contactName || !contactEmail || !contactPhone) return { error: '必須項目をすべて入力してください' };
  if (!/^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/.test(contactEmail)) return { error: 'メールアドレスの形を確認してください' };
  if (!/^[0-9０-９+()（）\-ー－‐ ]{9,}$/.test(contactPhone)) return { error: '電話番号の形を確認してください' };
  if (!categories.length) return { error: '取り扱いを1つ以上選んでください' };
  const area = areaOf(address);
  if (!area) return { error: '住所は「大阪府」から、市区町村まで入力してください(例: 大阪府大阪市北区梅田1-1-1)' };
  if (form.get('agree') !== 'yes') return { error: '利用規約と手数料のお支払いについて、同意のチェックをお願いします' };

  const db = createAdminClient();
  const { data: current, error: readErr } = await db
    .from('finance_companies')
    .select('id, lat, lng, company_accounts(address, review_status)')
    .eq('clerk_user_id', userId)
    .maybeSingle();
  if (readErr) {
    console.error('[register] read:', readErr.message);
    return { error: '登録できませんでした。時間をおいてお試しください' };
  }
  const before = current?.company_accounts as unknown as { address: string; review_status: string } | null;
  const approved = before?.review_status === 'approved';
  const keepPosition = current?.lat != null && before?.address === address;
  const position = keepPosition ? { lat: current.lat, lng: current.lng } : await geocode(address);

  const shown = {
    name,
    area_code: area,
    description,
    license_number: license,
    lat: position?.lat ?? null,
    lng: position?.lng ?? null,
  };
  const account = {
    address,
    contact_name: contactName,
    contact_email: contactEmail,
    contact_phone: contactPhone,
    // 承認済みの会社の変更は、掲載を続けたまま運営に知らせる。見送りのあとの出し直しは、確認待ちに戻す
    ...(!approved && { review_status: 'pending', review_note: null }),
  };

  let companyId = current?.id as string | undefined;
  const created = !companyId;
  try {
    if (!companyId) {
      const { data, error } = await db
        .from('finance_companies')
        .insert({ ...shown, clerk_user_id: userId, registration_type: 'free', is_active: false, accepts_inquiries: false })
        .select('id')
        .single();
      if (error) throw error;
      companyId = data.id as string;
    } else {
      const { error } = await db.from('finance_companies').update(shown).eq('id', companyId);
      if (error) throw error;
    }
    const { error: accErr } = await db.from('company_accounts').upsert({ company_id: companyId, ...account });
    if (accErr) throw accErr;
    const { error: delErr } = await db.from('company_categories').delete().eq('company_id', companyId);
    if (delErr) throw delErr;
    const { error: catErr } = await db
      .from('company_categories')
      .insert(categories.map(category => ({ company_id: companyId, category })));
    if (catErr) throw catErr;
    await refreshAccepts(companyId);
  } catch (err) {
    console.error('[register] save:', err);
    if (created && companyId) await db.from('finance_companies').delete().eq('id', companyId);
    return { error: '登録できませんでした。時間をおいてお試しください' };
  }

  await tryMail({
    to: process.env.ADMIN_EMAIL!,
    subject: approved ? `【MoneyFind】掲載中の会社が内容を変更しました: ${name}` : `【MoneyFind】会社の登録がありました(確認待ち): ${name}`,
    text: `会社名: ${name}
住所: ${address}
取り扱い: ${categories.join('、')}
貸金業の登録番号: ${license ?? 'なし'}
担当者: ${contactName}
メール: ${contactEmail}
電話: ${contactPhone}

確認する: ${SITE}/admin/companies`,
  });
  return { success: true };
}

export async function startCardSetup(): Promise<{ url?: string; error?: string }> {
  const { userId } = await auth();
  if (!userId) return { error: 'ログインが必要です' };
  const { data: company } = await createAdminClient()
    .from('finance_companies')
    .select('id, name')
    .eq('clerk_user_id', userId)
    .maybeSingle();
  if (!company) return { error: '先に会社の登録をお願いします' };
  try {
    const h = await headers();
    const host = h.get('host') ?? '';
    // 戻り先は、自分のサイトだけにする
    const origin = host === 'test.moneyfind.online' ? 'https://test.moneyfind.online' : SITE;
    return { url: await createCardSession(company.id, company.name, origin) };
  } catch (err) {
    console.error('[card]', err);
    return { error: 'カード登録の画面を開けませんでした。時間をおいてお試しください' };
  }
}
