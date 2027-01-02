import { currentUser } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import Navbar from '@/components/Navbar';
import { SiteFooter } from '@/components/SiteLinks';
import CardButton from '@/components/CardButton';
import { createAdminClient } from '@/lib/supabase';
import { getAccount, hasActivePlan, syncCard } from '@/lib/company-billing';

export const metadata = { title: '会社のページ | MoneyFind' };
export const dynamic = 'force-dynamic';

export default async function CompanyHome({ searchParams }: { searchParams: Promise<{ card?: string; plan?: string }> }) {
  const query = await searchParams;
  const user = await currentUser();
  if (!user) redirect('/company/register');

  const { data: company } = await createAdminClient()
    .from('finance_companies')
    .select('id, name, area_code, is_active, accepts_inquiries')
    .eq('clerk_user_id', user.id)
    .maybeSingle();
  if (!company) redirect('/company/register');

  // カード登録のあとに画面を閉じてしまった場合も、ここで反映する
  await syncCard(company.id).catch(err => console.error('[company] syncCard:', err));
  const [account, paid] = await Promise.all([getAccount(company.id), hasActivePlan(company.id)]);
  if (!account) redirect('/company/register');

  const approved = account.review_status === 'approved';
  const cardOk = account.card_status === 'ready';
  const open = approved && (cardOk || paid);

  const summary = open
    ? company.is_active
      ? { text: '地図に掲載中です。問い合わせを受け付けています。', ok: true }
      : { text: '現在、地図に表示されていません。お心当たりがなければ、運営にお問い合わせください。', ok: false }
    : account.review_status === 'rejected'
      ? { text: '掲載を見送りました。内容を直して、もう一度お申し込みいただけます。', ok: false }
      : account.card_status === 'failed'
        ? { text: '手数料をお支払いいただけなかったため、問い合わせの受付を止めています。カードを登録し直してください。', ok: false }
        : !cardOk && !paid
          ? { text: 'お支払い用のカードを登録すると、問い合わせを受けられるようになります。', ok: false }
          : { text: '運営が内容を確認しています。終わりましたら、メールでお知らせします。', ok: false };

  return (
    <>
      <Navbar />
      <main className="min-h-screen pt-24 pb-16 px-4" style={{ background: 'var(--bg-page)' }}>
        <div className="max-w-xl mx-auto space-y-5">
          <h1 className="text-2xl font-bold" style={{ color: 'var(--navy)' }}>{company.name}</h1>

          {query.card === 'error' && (
            <Note ok={false}>カードの登録を確認できませんでした。この画面を読み込み直しても変わらなければ、もう一度お試しください。</Note>
          )}
          {query.plan === 'done' && !paid && (
            <Note ok={false}>お申し込みを確認しています。数秒たってから、この画面を読み込み直してください。</Note>
          )}
          <Note ok={summary.ok}>{summary.text}</Note>

          <Step title="会社情報" state="登録済み" ok>
            <a href="/company/register" className="text-sm underline" style={{ color: 'var(--navy)' }}>内容を見る・変更する</a>
          </Step>

          <Step
            title="お支払い用のカード"
            state={cardOk ? `登録済み(末尾 ${account.card_last4 ?? '----'})` : account.card_status === 'failed' ? '要確認' : '未登録'}
            ok={cardOk}
          >
            <p className="text-sm mb-3 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              問い合わせを1件受けるごとに、5,000円を自動でお支払いいただきます。カード番号は決済会社のStripeが管理し、MoneyFindには保存されません。
            </p>
            <CardButton label={cardOk ? '別のカードに変える' : 'カードを登録する'} />
          </Step>

          <Step
            title="運営の確認"
            state={approved ? '承認済み' : account.review_status === 'rejected' ? '見送り' : '確認中'}
            ok={approved}
          >
            {account.review_status === 'rejected' && account.review_note && (
              <p className="text-sm whitespace-pre-wrap" style={{ color: 'var(--text-body)' }}>理由: {account.review_note}</p>
            )}
          </Step>

          <Step title="プラン" state={paid ? '有料サブスクプラン(手数料0円)' : '無料登録プラン(1件5,000円)'} ok>
            <a href={paid ? '/company/dashboard' : '/company/pricing'} className="text-sm underline" style={{ color: 'var(--navy)' }}>
              {paid ? 'ダッシュボードを開く' : '月額10,000円(税込)で手数料0円にする'}
            </a>
          </Step>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function Note({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <p
      className="rounded-xl px-4 py-3 text-sm leading-relaxed"
      style={ok ? { background: '#D1FAE5', color: '#065F46' } : { background: '#FEF3C7', color: '#92400E' }}
    >
      {children}
    </p>
  );
}

function Step({ title, state, ok, children }: { title: string; state: string; ok: boolean; children?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border p-5" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <h2 className="text-base font-semibold" style={{ color: 'var(--navy)' }}>{title}</h2>
        <span className="text-sm font-medium" style={{ color: ok ? '#047857' : '#B45309' }}>{state}</span>
      </div>
      {children}
    </section>
  );
}
