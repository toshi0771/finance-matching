'use client'
import Link from 'next/link'
import { useState } from 'react'
import { ContactSection, SiteFooter } from '@/components/SiteLinks'

const faqs = [
  { q: '掲載費用はかかりますか？', a: '無料プランは問い合わせ1件ごとに5,000円(税込)です。登録したカードから自動でお支払いいただきます。月額サブスクプランではダッシュボード機能が使えます。' },
  { q: '問い合わせはどのように届きますか？', a: 'ユーザーが問い合わせを送ると、お客様の連絡先と相談内容が登録メールアドレスに届きます。サブスクプランではダッシュボードでも管理できます。' },
  { q: 'どんな金融会社が登録できますか？', a: '個人融資・法人融資・不動産担保融資・手形割引・ファクタリングなど、幅広い金融サービスの会社様が対象です。' },
  { q: '成約しなかった場合も手数料はかかりますか？', a: '問い合わせ受信時のみ費用が発生します。成約・不成約は問いません。' },
  { q: '掲載情報は自分で管理できますか？', a: 'サブスクプランではダッシュボードから会社情報・カテゴリ・営業エリアを自由に編集できます。' },
]

export default function CompaniesPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null)
  return (
    <div className="min-h-screen bg-white">
      {/* Hero */}
      <section style={{ background: 'var(--navy)' }} className="py-20 px-6 text-center text-white">
        <h1 className="text-3xl font-bold mb-4">新規顧客を、地図から獲得する</h1>
        <p className="text-lg opacity-80 mb-8 max-w-xl mx-auto">
          資金を必要とするユーザーがあなたの会社を見つけます。掲載は無料。費用がかかるのは、問い合わせが届いたときだけです。
        </p>
        <Link href="/company/register"
          style={{ background: 'var(--gold)', color: 'var(--navy)' }}
          className="px-8 py-3 rounded-full font-bold text-lg hover:opacity-90 transition inline-block">
          会社を登録する
        </Link>
        <p className="mt-5 text-sm">
          <Link href="/company/pricing" className="underline opacity-80 hover:opacity-100">料金プランを見る</Link>
          <Link href="/company" className="underline opacity-80 hover:opacity-100 ml-6">登録済みの方はこちら</Link>
        </p>
      </section>

      {/* Benefits */}
      <section className="py-16 px-6 max-w-4xl mx-auto">
        <h2 className="text-2xl font-bold text-center mb-10" style={{ color: 'var(--navy)' }}>掲載するメリット</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            { title: '地図で地域集客', desc: 'エリアを絞って近隣ユーザーへアプローチ。営業エリアに合った見込み顧客が届きます。' },
            { title: '質の高いリード', desc: '氏名・年齢・職業・連絡先登録済みのユーザーから問い合わせが来るため、商談効率が高い。' },
            { title: '顧客データが蓄積', desc: '成約した顧客情報がダッシュボードに蓄積。リピート営業・分析に活用できます。' },
          ].map((b, i) => (
            <div key={i} className="text-center p-6 rounded-xl border border-gray-100 shadow-sm">
              
              <h3 className="font-bold text-lg mb-2" style={{ color: 'var(--navy)' }}>{b.title}</h3>
              <p className="text-gray-600 text-sm">{b.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Plans */}
      <section className="py-16 px-6 max-w-3xl mx-auto">
        <h2 className="text-2xl font-bold text-center mb-10" style={{ color: 'var(--navy)' }}>料金プラン</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="border-2 border-gray-200 rounded-xl p-6">
            <h3 className="font-bold text-xl mb-2" style={{ color: 'var(--navy)' }}>無料プラン</h3>
            <p className="text-3xl font-bold mb-1">¥0<span className="text-base font-normal">/月</span></p>
            <p className="text-sm text-gray-500 mb-4">問い合わせ受信１件につき5,000円(税込)</p>
            <ul className="text-sm text-gray-700 space-y-2">
              <li>✅ 地図掲載</li>
              <li>✅ カテゴリ登録</li>
              <li>✅ 問い合わせ受信</li>
              <li>❌ ダッシュボード</li>
              <li>❌ レビュー管理</li>
            </ul>
          </div>
          <div className="border-2 rounded-xl p-6" style={{ borderColor: 'var(--gold)', background: 'var(--navy)' }}>
            <h3 className="font-bold text-xl mb-2" style={{ color: 'var(--gold)' }}>サブスクプラン</h3>
            <p className="text-3xl font-bold text-white mb-1">¥10,000<span className="text-base font-normal">/月(税込)</span></p>
            <p className="text-sm opacity-60 text-white mb-4">月額固定 ・全機能利用可能</p>
            <ul className="text-sm text-white space-y-2">
              <li>✅ 地図掲載</li>
              <li>✅ カテゴリ登録</li>
              <li>✅ 問い合わせ受信</li>
              <li>✅ ダッシュボード</li>
              <li>✅ レビュー管理</li>
            </ul>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 px-6 max-w-2xl mx-auto">
        <h2 className="text-2xl font-bold text-center mb-10" style={{ color: 'var(--navy)' }}>よくある質問</h2>
        <div className="space-y-3">
          {faqs.map((faq, i) => (
            <div key={i} className="border border-gray-200 rounded-lg overflow-hidden">
              <button className="w-full text-left px-5 py-4 font-medium flex justify-between items-center"
                style={{ color: 'var(--navy)' }}
                onClick={() => setOpenFaq(openFaq === i ? null : i)}>
                {faq.q}
                <span>{openFaq === i ? '▲' : '▼'}</span>
              </button>
              {openFaq === i && (
                <div className="px-5 py-4 bg-gray-50 text-gray-700 text-sm">{faq.a}</div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Contact */}
      <ContactSection title="掲載のお問い合わせ" />

      <SiteFooter />
    </div>
  )
}