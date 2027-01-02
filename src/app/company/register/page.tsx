import { currentUser } from '@clerk/nextjs/server';
import { SignInButton, SignUpButton } from '@clerk/nextjs';
import Navbar from '@/components/Navbar';
import { SiteFooter } from '@/components/SiteLinks';
import { createAdminClient } from '@/lib/supabase';
import RegisterForm, { type RegisterValues } from './RegisterForm';

export const metadata = { title: '会社の登録 | MoneyFind' };
export const dynamic = 'force-dynamic';

export default async function RegisterPage() {
  const user = await currentUser();
  let values: RegisterValues = { contact_email: user?.primaryEmailAddress?.emailAddress ?? '' };
  let editing = false;

  if (user) {
    const { data } = await createAdminClient()
      .from('finance_companies')
      .select('name, description, license_number, company_categories(category), company_accounts(*)')
      .eq('clerk_user_id', user.id)
      .maybeSingle();
    if (data) {
      editing = true;
      const account = data.company_accounts as unknown as RegisterValues | null;
      values = {
        ...values,
        name: data.name,
        description: data.description,
        license_number: data.license_number,
        categories: data.company_categories.map(c => c.category as string),
        address: account?.address,
        contact_name: account?.contact_name,
        contact_email: account?.contact_email ?? values.contact_email,
        contact_phone: account?.contact_phone,
      };
    }
  }

  return (
    <>
      <Navbar />
      <main className="min-h-screen pt-24 pb-16 px-4" style={{ background: 'var(--bg-page)' }}>
        <div
          className="max-w-xl mx-auto rounded-2xl border p-6 sm:p-8"
          style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
        >
          <h1 className="text-2xl font-bold mb-2" style={{ color: 'var(--navy)' }}>
            {editing ? '会社情報の変更' : '会社の登録'}
          </h1>
          {user ? (
            <RegisterForm values={values} editing={editing} />
          ) : (
            <>
              <p className="text-sm leading-relaxed mb-6" style={{ color: 'var(--text-muted)' }}>
                会社を登録するには、先に会員登録(無料)かログインをお願いします。終わったら、この画面に戻ります。
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <SignUpButton mode="modal" forceRedirectUrl="/company/register" signInForceRedirectUrl="/company/register">
                  <button className="rounded-full px-6 py-3 text-sm font-bold cursor-pointer" style={{ background: 'var(--navy)', color: 'white' }}>
                    新規登録(無料)
                  </button>
                </SignUpButton>
                <SignInButton mode="modal" forceRedirectUrl="/company/register" signUpForceRedirectUrl="/company/register">
                  <button className="rounded-full px-6 py-3 text-sm font-bold cursor-pointer" style={{ background: 'var(--gold)', color: 'var(--navy)' }}>
                    ログイン
                  </button>
                </SignInButton>
              </div>
            </>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
