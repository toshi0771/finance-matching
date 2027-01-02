'use client';

import { startTransition, useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SiteFooter, TermsLinks } from '@/components/SiteLinks';
import { saveProfile, ProfileState } from '@/app/actions/profile';

const PREFECTURES = [
  '北海道','青森県','岩手県','宮城県','秋田県','山形県','福島県',
  '茨城県','栃木県','群馬県','埼玉県','千葉県','東京都','神奈川県',
  '新潟県','富山県','石川県','福井県','山梨県','長野県','岐阜県',
  '静岡県','愛知県','三重県','滋賀県','京都府','大阪府','兵庫県',
  '奈良県','和歌山県','鳥取県','島根県','岡山県','広島県','山口県',
  '徳島県','香川県','愛媛県','高知県','福岡県','佐賀県','長崎県',
  '熊本県','大分県','宮崎県','鹿児島県','沖縄県',
];

const initial: ProfileState = {};

export type ProfileValues = {
  name?: string | null;
  phone?: string | null;
  age?: number | null;
  gender?: string | null;
  prefecture?: string | null;
  city?: string | null;
  occupation?: string | null;
  user_type?: string | null;
};

export default function ProfileSetupForm({ values }: { values: ProfileValues }) {
  const [state, action, isPending] = useActionState(saveProfile, initial);
  const router = useRouter();
  const [userType, setUserType] = useState(values.user_type ?? '');
  const corporate = userType === 'corporate';

  useEffect(() => {
    if (state.success) {
      router.push('/');
    }
  }, [state.success, router]);

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: 'var(--bg-page)' }}
    >
      {/* Top bar */}
      <header
        className="h-16 flex items-center px-6"
        style={{ background: 'var(--navy)' }}
      >
        <span
          className="text-xl font-bold tracking-tight"
          style={{
            fontFamily: 'var(--font-playfair-display), serif',
            color: 'var(--gold)',
          }}
        >
          MoneyFind
        </span>
      </header>

      <main className="flex-1 flex items-start justify-center py-12 px-4">
        <div
          className="w-full max-w-lg rounded-2xl shadow-md p-8"
          style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}
        >
          <h1
            className="text-xl font-bold mb-1"
            style={{ color: 'var(--text-body)' }}
          >
            プロフィール設定
          </h1>
          <p className="text-sm mb-3 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            問い合わせた会社がお客様にご連絡するための情報です。問い合わせを送った会社だけに伝わります。
          </p>
          <p className="text-sm mb-8" style={{ color: 'var(--text-muted)' }}>
            会社を掲載したい業者の方は、<a href="/company/register" className="underline" style={{ color: 'var(--navy)' }}>会社の登録へ</a>
          </p>

          <form
            onSubmit={e => {
              // action に直接渡すと、エラーのあとに入力が消えてしまう
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              startTransition(() => action(data));
            }}
            className="flex flex-col gap-5"
          >
            {/* User type */}
            <Field label="利用区分" required>
              <div className="flex gap-3">
                {[
                  { value: 'individual', label: '個人' },
                  { value: 'individual_business', label: '個人事業主' },
                  { value: 'corporate', label: '法人' },
                ].map(opt => (
                  <label
                    key={opt.value}
                    className="flex items-center gap-2 cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="user_type"
                      value={opt.value}
                      checked={userType === opt.value}
                      onChange={() => setUserType(opt.value)}
                      required
                      className="accent-gold"
                    />
                    <span className="text-sm" style={{ color: 'var(--text-body)' }}>
                      {opt.label}
                    </span>
                  </label>
                ))}
              </div>
            </Field>

            <Field label={corporate ? '会社名とご担当者名' : 'お名前'} required>
              <input
                type="text"
                name="name"
                defaultValue={values.name ?? ''}
                placeholder={corporate ? '株式会社〇〇 山田 太郎' : '山田 太郎'}
                autoComplete="name"
                maxLength={100}
                required
                className="input-base"
              />
            </Field>

            {/* Phone */}
            <Field label="電話番号" required>
              <input
                type="tel"
                name="phone"
                defaultValue={values.phone ?? ''}
                placeholder="090-0000-0000"
                required
                className="input-base"
              />
            </Field>

            {/* Age, gender: 法人には聞かない */}
            {!corporate && <Field label="年齢" required>
              <input
                type="number"
                name="age"
                defaultValue={values.age ?? ''}
                placeholder="30"
                min={18}
                max={120}
                required
                className="input-base"
              />
            </Field>}

            {/* Gender (optional) */}
            {!corporate && <Field label="性別" note="任意">
              <select name="gender" defaultValue={values.gender ?? ''} className="input-base">
                <option value="">選択しない</option>
                <option value="male">男性</option>
                <option value="female">女性</option>
                <option value="other">その他</option>
              </select>
            </Field>}

            {/* Prefecture */}
            <Field label={corporate ? '会社の所在地(都道府県)' : '都道府県'} required>
              <select name="prefecture" defaultValue={values.prefecture ?? ''} required className="input-base">
                <option value="">選択してください</option>
                {PREFECTURES.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </Field>

            {/* City */}
            <Field label="市区町村" required>
              <input
                type="text"
                name="city"
                defaultValue={values.city ?? ''}
                placeholder="大阪市北区"
                required
                className="input-base"
              />
            </Field>

            {/* Occupation */}
            <Field label={corporate ? '業種' : '職業'} required>
              <input
                type="text"
                name="occupation"
                defaultValue={values.occupation ?? ''}
                placeholder={corporate ? '建設業' : '会社員'}
                required
                className="input-base"
              />
            </Field>

            {/* Error */}
            {state.error && (
              <p
                className="text-sm rounded-lg px-4 py-3"
                style={{
                  background: '#FEE2E2',
                  color: '#991B1B',
                  border: '1px solid #FCA5A5',
                }}
              >
                {state.error}
              </p>
            )}

            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              <TermsLinks />に同意のうえ、登録してください。
            </p>

            <button
              type="submit"
              disabled={isPending}
              className="w-full rounded-full py-3 text-sm font-semibold transition-colors mt-2"
              style={{
                background: isPending ? 'var(--border)' : 'var(--gold)',
                color: isPending ? 'var(--text-muted)' : 'var(--navy)',
                cursor: isPending ? 'not-allowed' : 'pointer',
              }}
            >
              {isPending ? '保存中…' : '設定を完了して始める'}
            </button>
          </form>
        </div>
      </main>
      <SiteFooter />

      <style>{`
        .input-base {
          width: 100%;
          border-radius: 0.5rem;
          border: 1px solid var(--border);
          background: var(--bg-page);
          color: var(--text-body);
          padding: 0.5rem 0.75rem;
          font-size: 1rem;
          outline: none;
          transition: border-color 0.15s;
        }
        .input-base:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 2px color-mix(in srgb, var(--gold) 20%, transparent);
        }
        .accent-gold { accent-color: var(--gold); }
      `}</style>
    </div>
  );
}

function Field({
  label,
  required,
  note,
  children,
}: {
  label: string;
  required?: boolean;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex items-center gap-1.5 text-sm font-medium" style={{ color: 'var(--text-body)' }}>
        {label}
        {required && (
          <span className="text-xs rounded px-1 py-0.5" style={{ background: '#FEE2E2', color: '#991B1B' }}>
            必須
          </span>
        )}
        {note && (
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>（{note}）</span>
        )}
      </label>
      {children}
    </div>
  );
}
