'use client';

import { useState, useTransition } from 'react';
import { resendInquiry } from '../actions';

export default function ResendButton({ inquiryId }: { inquiryId: string }) {
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    <span className="inline-flex items-center gap-2">
      <span className="text-red-600">未送信</span>
      <button
        disabled={pending}
        onClick={() => start(async () => { setFailed(false); await resendInquiry(inquiryId).catch(() => setFailed(true)); })}
        className="rounded border border-gray-300 px-2 py-0.5 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50"
      >
        {pending ? '送信中…' : '送り直す'}
      </button>
      {failed && <span className="text-xs text-red-600">送れませんでした</span>}
    </span>
  );
}
