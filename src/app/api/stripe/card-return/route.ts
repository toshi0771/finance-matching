import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { createAdminClient } from '@/lib/supabase';
import { syncCard } from '@/lib/company-billing';

// Stripeのカード登録画面から戻ってくる場所。自分の会社の登録だけを確かめる
export async function GET(request: Request) {
  const { userId } = await auth();
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url), 303);
  if (!userId) return to('/sign-in');
  const { data: company } = await createAdminClient()
    .from('finance_companies')
    .select('id')
    .eq('clerk_user_id', userId)
    .maybeSingle();
  if (!company) return to('/company/register');
  try {
    await syncCard(company.id);
  } catch (err) {
    console.error('[card-return]', err);
    return to('/company?card=error');
  }
  return to('/company?card=done');
}
