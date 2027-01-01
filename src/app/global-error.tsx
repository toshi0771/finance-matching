'use client';

import { useEffect, useState } from 'react';

const KEY = 'moneyfind-reloaded-at';

// サイトを更新した直後は、開いたままの画面が古い部品を取りに行って失敗することがある。
// 1回だけ自動で読み込み直し、それでもだめなら案内を出す。
// ふつうの読み込み直しでは、ブラウザが覚えた「部品が見つからない」という失敗が残る。
// 部品だけを取り直して、覚えている内容を上書きしてから読み込み直す。
async function refetchParts(message: string) {
  const urls = new Set<string>(message.match(/https?:\/\/[^\s"')]+\.js/g) ?? []);
  performance.getEntriesByType('resource').forEach(e => urls.add(e.name));
  document.querySelectorAll<HTMLScriptElement>('script[src]').forEach(s => urls.add(s.src));
  const parts = [...urls].filter(u => u.startsWith(`${location.origin}/_next/static/`));
  await Promise.race([
    Promise.allSettled(parts.map(u => fetch(u, { cache: 'reload' }))),
    new Promise(resolve => setTimeout(resolve, 8000)),
  ]);
}

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  const [gaveUp, setGaveUp] = useState(false);

  useEffect(() => {
    console.error(error);
    let last = Date.now();
    try {
      last = Number(sessionStorage.getItem(KEY) ?? 0);
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch {
      // 保存できない環境では、くり返しを防ぐため自動では読み込み直さない
    }
    if (Date.now() - last > 60_000) refetchParts(String(error?.message ?? '')).finally(() => window.location.reload());
    else setGaveUp(true);
  }, [error]);

  return (
    <html lang="ja">
      <body style={{ margin: 0, fontFamily: 'sans-serif', background: '#F4F6F9', color: '#0F1C2E' }}>
        <main style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, textAlign: 'center' }}>
          {gaveUp ? (
            <>
              <h1 style={{ fontSize: 20, margin: 0 }}>ページを表示できませんでした</h1>
              <p style={{ margin: 0, lineHeight: 1.8 }}>お手数ですが、少し待ってから、もう一度お試しください。</p>
              <button type="button" onClick={() => refetchParts(String(error?.message ?? '')).finally(() => window.location.reload())} style={{ padding: '12px 24px', borderRadius: 999, border: 0, background: '#0F1C2E', color: '#fff', fontSize: 16 }}>
                読み込み直す
              </button>
              <a href="/" style={{ color: '#0F1C2E' }}>トップページへ</a>
            </>
          ) : (
            <p>読み込み直しています…</p>
          )}
        </main>
      </body>
    </html>
  );
}
