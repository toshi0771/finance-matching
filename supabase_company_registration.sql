-- 会社の登録・審査・カード登録・5,000円の自動引き落とし
-- 何度実行しても同じ結果になる。今あるデータは消さない
begin;

-- 誰でも読める表に足す項目(見えてよいものだけ)
alter table finance_companies add column if not exists license_number text;
alter table finance_companies add column if not exists accepts_inquiries boolean not null default false;

-- 連絡先・審査・カードの状態。外から読めない表に分ける
create table if not exists company_accounts (
  company_id         uuid primary key references finance_companies(id) on delete cascade,
  address            text not null,
  contact_name       text not null,
  contact_email      text not null,
  contact_phone      text not null,
  review_status      text not null default 'pending' check (review_status in ('pending', 'approved', 'rejected')),
  review_note        text,
  reviewed_at        timestamptz,
  stripe_customer_id text unique,
  card_status        text not null default 'none' check (card_status in ('none', 'ready', 'failed')),
  card_payment_method text,
  card_last4         text,
  card_session_id    text,
  agreed_at          timestamptz not null default now(),
  created_at         timestamptz not null default now()
);
alter table company_accounts enable row level security;  -- 許可のルールを作らない = サーバーだけが読み書きできる
revoke all on company_accounts from anon, authenticated;
grant all on company_accounts to service_role;

-- 会社へ問い合わせのメールを届けた時刻
alter table inquiries add column if not exists notified_at timestamptz;

-- 同じ人が同じ会社に二重に送る(=二重に請求する)のを防ぐ。古いデータには影響しない
create unique index if not exists inquiries_once_idx
  on inquiries (company_id, user_id) where created_at >= '2027-01-01 12:00:00+00';
create unique index if not exists company_plans_subscription_idx
  on company_plans (stripe_subscription_id) where stripe_subscription_id is not null;

-- 審査前の会社を、外から読めないようにする
drop policy if exists "finance_companies: public read" on finance_companies;
create policy "finance_companies: public read" on finance_companies for select using (is_active = true);

drop policy if exists "public read active companies" on finance_companies;  -- 同じ役割の古い許可

-- 書き込みはサーバーだけにする(会社が自分で「掲載」「有料」に変えられないように)
drop policy if exists "finance_companies: own write" on finance_companies;
drop policy if exists "company_categories: own write" on company_categories;
drop policy if exists "company_plans: own" on company_plans;
drop policy if exists "inquiries: parties" on inquiries;
drop policy if exists "inquiry_fees: parties" on inquiry_fees;

-- 本番は「読める項目」を1つずつ許可している。掲載ページに出す2つだけを足す
grant select (license_number, accepts_inquiries) on finance_companies to anon, authenticated;

commit;
notify pgrst, 'reload schema';

-- 確認用。全部「OK」なら成功
select '1 会社の項目' as "確認", case when count(*) = 2 then 'OK' else 'NG' end as "結果"
  from information_schema.columns where table_schema = 'public' and table_name = 'finance_companies' and column_name in ('license_number', 'accepts_inquiries')
union all
select '2 連絡先の表は外から読めない', case when to_regclass('public.company_accounts') is not null
  and not has_table_privilege('anon', 'public.company_accounts', 'select')
  and not has_table_privilege('authenticated', 'public.company_accounts', 'select') then 'OK' else 'NG' end
union all
select '3 審査前の会社は外から読めない', case when count(*) = 1 and bool_and(cmd = 'SELECT' and qual like '%is_active%') then 'OK' else 'NG: ' || string_agg(policyname, ', ') end
  from pg_policies where schemaname = 'public' and tablename = 'finance_companies'
union all
select '4 外から書き込めない', case when count(*) = 0 then 'OK' else 'NG: ' || string_agg(tablename || '/' || policyname, ', ') end
  from pg_policies where schemaname = 'public' and cmd <> 'SELECT'
  and tablename in ('finance_companies', 'company_categories', 'company_plans', 'inquiries', 'inquiry_fees')
union all
select '5 守りの設定(RLS)が有効', case when bool_and(relrowsecurity) then 'OK' else 'NG' end
  from pg_class where relnamespace = 'public'::regnamespace
  and relname in ('users', 'finance_companies', 'company_categories', 'company_plans', 'company_accounts', 'inquiries', 'inquiry_fees')
union all
select '6 今の会社の数', count(*)::text from finance_companies
order by 1;
