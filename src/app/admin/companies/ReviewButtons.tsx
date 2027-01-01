'use client';

import { useState, useTransition } from 'react';
import { approveCompany, rejectCompany } from '../actions';

export default function ReviewButtons({ companyId, name, warning }: { companyId: string; name: string; warning: boolean }) {
  const [pending, start] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const run = (job: () => Promise<void>) =>
    start(async () => {
      setError('');
      await job().catch(() => setError('保存できませんでした。画面を読み込み直してお試しください'));
    });

  function approve() {
    const extra = warning ? '\n\n融資を扱う会社ですが、貸金業の登録番号がありません。金融庁の検索で確認しましたか?' : '';
    if (window.confirm(`「${name}」を承認して、地図に掲載しますか?${extra}`)) run(() => approveCompany(companyId));
  }

  return (
    <div className="mt-3">
      {rejecting ? (
        <div className="space-y-2 max-w-md">
          <textarea
            value={note}
            onChange={e => setNote(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder="見送る理由(会社にメールで届きます)"
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm text-gray-800"
          />
          <div className="flex gap-2">
            <button disabled={pending || !note.trim()} onClick={() => run(() => rejectCompany(companyId, note))} className="rounded bg-red-600 px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50">
              見送って、理由を送る
            </button>
            <button disabled={pending} onClick={() => setRejecting(false)} className="rounded border border-gray-300 px-4 py-1.5 text-sm text-gray-700">やめる</button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <button disabled={pending} onClick={approve} className="rounded bg-green-600 px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50">
            {pending ? '処理中…' : '承認して掲載する'}
          </button>
          <button disabled={pending} onClick={() => setRejecting(true)} className="rounded border border-gray-300 px-4 py-1.5 text-sm text-gray-700">見送る</button>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
