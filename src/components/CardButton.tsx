'use client';

import { useState } from 'react';
import { startCardSetup } from '@/app/actions/company-registration';

export default function CardButton({ label }: { label: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function open() {
    setBusy(true);
    setError('');
    const res = await startCardSetup().catch(() => ({ url: undefined, error: '通信エラーが発生しました。再度お試しください' }));
    if (res.url) {
      window.location.href = res.url;
      return;
    }
    setError(res.error ?? 'エラーが発生しました');
    setBusy(false);
  }

  return (
    <div>
      <button
        type="button"
        onClick={open}
        disabled={busy}
        className="rounded-full px-6 py-2.5 text-sm font-bold disabled:opacity-50 cursor-pointer"
        style={{ background: 'var(--gold)', color: 'var(--navy)' }}
      >
        {busy ? '開いています…' : label}
      </button>
      {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
    </div>
  );
}
