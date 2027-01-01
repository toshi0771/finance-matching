import { currentUser } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase';
import ProfileSetupForm, { type ProfileValues } from './ProfileSetupForm';

export const metadata = { title: 'プロフィール設定 | MoneyFind' };
export const dynamic = 'force-dynamic';

export default async function ProfileSetupPage() {
  const user = await currentUser();
  if (!user) redirect('/');
  const { data } = await createAdminClient()
    .from('users')
    .select('name, phone, age, gender, prefecture, city, occupation, user_type')
    .eq('clerk_user_id', user.id)
    .maybeSingle();
  const saved = (data ?? {}) as ProfileValues;
  return (
    <ProfileSetupForm
      values={{ ...saved, name: saved.name || [user.lastName, user.firstName].filter(Boolean).join(' ') }}
    />
  );
}
