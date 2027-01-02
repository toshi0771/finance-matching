import { OPERATOR } from '@/lib/operator';

const LINKS = [
  { href: '/legal#terms', label: '利用規約' },
  { href: '/legal#privacy', label: 'プライバシーポリシー' },
  { href: '/legal#tokushoho', label: '特定商取引法に基づく表記' },
  { href: '/legal#contact', label: 'お問い合わせ' },
];

// フッター用。すべて /legal の中の各項目へ。入力中の内容が消えないよう、別のタブで開く
export function SiteLinks({ className = '' }: { className?: string }) {
  return (
    <nav aria-label="規約と運営について" className={`flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs ${className}`} style={{ color: 'var(--text-muted)' }}>
      {LINKS.map(l => (
        <a key={l.href} href={l.href} target="_blank" rel="noopener" className="underline">{l.label}</a>
      ))}
    </nav>
  );
}

// 「利用規約とプライバシーポリシー」へのリンク(同意の文の中で使う)
export function TermsLinks() {
  return (
    <>
      <a href="/legal#terms" target="_blank" rel="noopener" className="underline">利用規約</a>と
      <a href="/legal#privacy" target="_blank" rel="noopener" className="underline">プライバシーポリシー</a>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="px-4 py-6" style={{ borderTop: '1px solid var(--border)', background: 'var(--bg-page)' }}>
      <SiteLinks />
      <p className="mt-2 text-center text-xs" style={{ color: 'var(--text-muted)' }}>MoneyFind(運営: alegria)</p>
    </footer>
  );
}

export function ContactSection({ title }: { title: string }) {
  return (
    <section className="py-16 px-6 max-w-xl mx-auto text-center">
      <h2 className="text-2xl font-bold mb-4" style={{ color: 'var(--navy)' }}>{title}</h2>
      <p className="text-sm leading-relaxed mb-6" style={{ color: 'var(--text-muted)' }}>
        運営元 alegria の問い合わせフォームが開きます。<br />本文に「MoneyFindについて」とお書きください。
      </p>
      <a href={OPERATOR.contactUrl} target="_blank" rel="noopener" className="inline-block px-8 py-3 rounded-full font-bold hover:opacity-90 transition" style={{ background: 'var(--navy)', color: 'white' }}>
        問い合わせフォームを開く
      </a>
    </section>
  );
}
