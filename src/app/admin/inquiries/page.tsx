import { createAdminClient } from '@/lib/supabase';
import { requireAdmin } from '@/lib/require-admin';
import InquiryStatusSelect from './InquiryStatusSelect';
import ResendButton from './ResendButton';

export const metadata = { title: '問い合わせ管理 | Admin' };

type Inquiry = {
  id: string;
  status: 'pending' | 'contacted' | 'closed';
  created_at: string;
  notified_at: string | null;
  company_id: string;
  users: { name: string | null } | null;
  finance_companies: { name: string; company_accounts: { company_id: string } | null } | null;
  inquiry_fees: { status: 'pending' | 'paid' }[];
};

async function getInquiries(): Promise<Inquiry[]> {
  const client = createAdminClient();
  const { data, error } = await client
    .from('inquiries')
    .select('id, status, created_at, notified_at, company_id, users(name), finance_companies(name, company_accounts(company_id)), inquiry_fees(status)')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('inquiries fetch error:', error.message);
    return [];
  }
  return (data ?? []) as unknown as Inquiry[];
}

function FeeStatusBadge({ fees }: { fees: { status: 'pending' | 'paid' }[] }) {
  const fee = fees[0];
  if (!fee) return <span className="text-xs text-gray-400">—</span>;
  return fee.status === 'paid' ? (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-700">
      支払済
    </span>
  ) : (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-yellow-100 text-yellow-700">
      未払い
    </span>
  );
}

export default async function InquiriesPage() {
  await requireAdmin();

  const inquiries = await getInquiries();

  return (
    <div>
      <h2 className="text-lg font-semibold text-gray-700 mb-4">問い合わせ管理</h2>
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              {['会社名', 'ユーザー名', '送信日時', 'ステータス', '手数料', '会社へのメール'].map((h) => (
                <th
                  key={h}
                  className="px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {inquiries.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-sm text-gray-400">
                  データがありません
                </td>
              </tr>
            )}
            {inquiries.map((inq) => (
              <tr key={inq.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-5 py-3 text-sm text-gray-800">
                  {inq.finance_companies?.name ?? '—'}
                </td>
                <td className="px-5 py-3 text-sm text-gray-800">
                  {inq.users?.name ?? '—'}
                </td>
                <td className="px-5 py-3 text-sm text-gray-500">
                  {new Date(inq.created_at).toLocaleString('ja-JP')}
                </td>
                <td className="px-5 py-3">
                  <InquiryStatusSelect inquiryId={inq.id} currentStatus={inq.status} />
                </td>
                <td className="px-5 py-3">
                  <FeeStatusBadge fees={inq.inquiry_fees} />
                </td>
                <td className="px-5 py-3 text-sm text-gray-500">
                  {inq.notified_at ? (
                    '送信済み'
                  ) : inq.finance_companies?.company_accounts && inq.inquiry_fees[0]?.status !== 'pending' ? (
                    <ResendButton inquiryId={inq.id} />
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
