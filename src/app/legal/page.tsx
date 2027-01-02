import type { Metadata } from 'next';
import Navbar from '@/components/Navbar';
import { OPERATOR } from '@/lib/operator';
import { PRIVACY, TERMS, TOKUSHOHO, type Block } from './content';

export const metadata: Metadata = {
  title: '利用規約・プライバシーポリシー・特定商取引法に基づく表記 | MoneyFind',
  robots: { index: false, follow: false },
};

const TOC = [
  ['terms', '利用規約'],
  ['privacy', 'プライバシーポリシー'],
  ['tokushoho', '特定商取引法に基づく表記'],
  ['contact', 'お問い合わせ'],
] as const;

function ContactLink({ children }: { children: React.ReactNode }) {
  return (
    <a href={OPERATOR.contactUrl} target="_blank" rel="noopener" className="underline" style={{ color: '#1a5fa0' }}>{children}</a>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-14 pt-7 scroll-mt-16" style={{ borderTop: '3px solid var(--navy)' }}>
      <h2 className="text-xl font-bold mb-4" style={{ color: 'var(--navy)' }}>{title}</h2>
      {children}
    </section>
  );
}

function Blocks({ blocks }: { blocks: Block[] }) {
  return blocks.map(b => (
    <section key={b.title}>
      <h3 className="font-bold mt-7 mb-2" style={{ color: 'var(--navy)' }}>{b.title}</h3>
      {b.body?.map(p => <p key={p} className="mb-3">{p}</p>)}
      {b.list && <ul className="list-disc pl-6 mb-3 space-y-1">{b.list.map(l => <li key={l}>{l}</li>)}</ul>}
    </section>
  ));
}

export default function LegalPage() {
  return (
    <>
      <Navbar />
      <main className="pt-24 pb-16 px-5" style={{ background: 'white' }}>
        <div className="max-w-2xl mx-auto text-[15px] leading-loose" style={{ color: 'var(--text-body)' }}>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--navy)' }}>MoneyFindのご利用について</h1>
          <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>制定日: {OPERATOR.enacted}</p>
          <nav aria-label="このページの内容" className="flex flex-wrap gap-x-5 gap-y-1">
            {TOC.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="underline" style={{ color: '#1a5fa0' }}>{label}</a>
            ))}
          </nav>

          <Section id="terms" title="利用規約"><Blocks blocks={TERMS} /></Section>

          <Section id="privacy" title="プライバシーポリシー">
            <Blocks blocks={PRIVACY} />
            <h3 className="font-bold mt-7 mb-2" style={{ color: 'var(--navy)' }}>13. お問い合わせ窓口</h3>
            <p>{OPERATOR.shop}(代表 {OPERATOR.representative}) <ContactLink>お問い合わせフォームを開く</ContactLink></p>
          </Section>

          <Section id="tokushoho" title="特定商取引法に基づく表記">
            <dl>
              {TOKUSHOHO.map(([label, lines]) => (
                <div key={label} className="sm:flex gap-4 py-3" style={{ borderTop: '1px solid var(--border)' }}>
                  <dt className="font-bold sm:w-44 shrink-0">{label}</dt>
                  <dd className="space-y-1">
                    {lines.map(l =>
                      l === 'contact' ? (
                        <p key={l}><ContactLink>お問い合わせフォーム(alegria のサイト内「問い合わせ」)</ContactLink></p>
                      ) : (
                        <p key={l}>{l}</p>
                      ),
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section id="contact" title="お問い合わせ">
            <p className="mb-3">
              本サービスに関するお問い合わせは、運営者({OPERATOR.shop}、代表 {OPERATOR.representative})のサイトにある問い合わせフォームからご連絡ください。本文に「MoneyFindについて」とお書きください。
            </p>
            <p><ContactLink>お問い合わせフォームを開く</ContactLink></p>
          </Section>
        </div>
      </main>
    </>
  );
}
