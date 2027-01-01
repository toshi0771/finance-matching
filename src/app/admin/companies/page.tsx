import { createAdminClient } from '@/lib/supabase';
import { requireAdmin } from '@/lib/require-admin';
import { LENDING } from '@/lib/company-options';
import type { CompanyAccount } from '@/lib/company-billing';
import CompanyVisibilityToggle from './CompanyVisibilityToggle';
import ReviewButtons from './ReviewButtons';

export const metadata = { title: '金融会社管理 | Admin' };
export const dynamic = 'force-dynamic';

type Company = {
  id: string;
  name: string;
  area_code: string | null;
  lat: number | null;
  description: string | null;
  license_number: string | null;
  is_active: boolean;
  accepts_inquiries: boolean;
  company_categories: { category: string }[];
  company_accounts: CompanyAccount | null;
};

async function getCompanies(): Promise<Company[]> {
  const { data, error } = await createAdminClient()
    .from('finance_companies')
    .select('id, name, area_code, lat, description, license_number, is_active, accepts_inquiries, company_categories(category), company_accounts(*)')
    .order('name');

  if (error) {
    console.error('companies fetch error:', error.message);
    return [];
  }
  return (data ?? []) as unknown as Company[];
}

const categoriesOf = (c: Company) => c.company_categories.map(x => x.category);
const needsLicense = (c: Company) => !c.license_number && categoriesOf(c).some(x => LENDING.includes(x));
const CARD = { none: 'カード未登録', ready: 'カード登録済み', failed: 'カード要確認' };

export default async function CompaniesPage() {
  await requireAdmin();

  const companies = await getCompanies();
  const waiting = companies.filter(c => c.company_accounts?.review_status === 'pending');

  return (
    <div>
      <h2 className="text-lg font-semibold text-gray-700 mb-4">確認待ちの会社({waiting.length}件)</h2>
      {waiting.length === 0 && <p className="text-sm text-gray-500 mb-8">確認待ちの会社はありません</p>}
      <div className="space-y-4 mb-8">
        {waiting.map(c => {
          const a = c.company_accounts!;
          return (
            <section key={c.id} className="bg-white rounded-lg shadow p-5">
              <h3 className="font-semibold text-gray-800 mb-2">{c.name}</h3>
              <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1 text-sm text-gray-700">
                <dt className="text-gray-500">住所</dt>
                <dd>{a.address}{c.lat == null && <span className="text-red-600"> (地図の位置が見つかっていません)</span>}</dd>
                <dt className="text-gray-500">取り扱い</dt><dd>{categoriesOf(c).join('、')}</dd>
                <dt className="text-gray-500">貸金業の番号</dt><dd>{c.license_number ?? 'なし'}</dd>
                <dt className="text-gray-500">紹介</dt><dd className="whitespace-pre-wrap">{c.description ?? '—'}</dd>
                <dt className="text-gray-500">担当者</dt><dd>{a.contact_name}</dd>
                <dt className="text-gray-500">連絡先</dt><dd>{a.contact_email} / {a.contact_phone}</dd>
                <dt className="text-gray-500">カード</dt><dd>{CARD[a.card_status]}</dd>
              </dl>
              {needsLicense(c) && (
                <p className="mt-3 rounded bg-yellow-50 border border-yellow-200 px-3 py-2 text-sm text-yellow-800">
                  融資を扱う会社ですが、貸金業の登録番号がありません。無登録の業者でないか、金融庁の検索で確かめてください。
                </p>
              )}
              <p className="mt-2 text-sm">
                <a href="https://www.fsa.go.jp/ordinary/kensaku/" target="_blank" rel="noopener noreferrer" className="text-blue-700 underline">金融庁の「登録貸金業者情報検索」を開く</a>
              </p>
              <ReviewButtons companyId={c.id} name={c.name} warning={needsLicense(c)} />
            </section>
          );
        })}
      </div>

      <h2 className="text-lg font-semibold text-gray-700 mb-4">金融会社管理</h2>
      <div className="bg-white rounded-lg shadow overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              {['会社名', 'エリア', 'カテゴリ', '貸金業の番号', '状態', '表示'].map((h) => (
                <th key={h} className="px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {companies.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-sm text-gray-400">データがありません</td>
              </tr>
            )}
            {companies.map((c) => {
              const a = c.company_accounts;
              const status = !a
                ? 'テストデータ'
                : a.review_status === 'pending'
                  ? '確認待ち'
                  : a.review_status === 'rejected'
                    ? '見送り'
                    : c.accepts_inquiries
                      ? '受付中'
                      : `受付停止(${CARD[a.card_status]})`;
              return (
                <tr key={c.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-5 py-3 text-sm font-medium text-gray-800">{c.name}</td>
                  <td className="px-5 py-3 text-sm text-gray-500">{c.area_code ?? '—'}</td>
                  <td className="px-5 py-3 text-sm text-gray-500">{categoriesOf(c).join('、') || '—'}</td>
                  <td className="px-5 py-3 text-sm text-gray-500">{c.license_number ?? 'なし'}</td>
                  <td className="px-5 py-3 text-sm text-gray-500">{status}</td>
                  <td className="px-5 py-3">
                    {!a || a.review_status === 'approved' ? <CompanyVisibilityToggle companyId={c.id} isActive={c.is_active} /> : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
