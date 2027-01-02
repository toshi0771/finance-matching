'use client';

import { startTransition, useActionState, useEffect, useState } from 'react';
import { registerCompany, type RegisterState } from '@/app/actions/company-registration';
import { CATEGORIES } from '@/lib/company-options';
import { TermsLinks } from '@/components/SiteLinks';

export type RegisterValues = {
  name?: string | null;
  address?: string | null;
  categories?: string[];
  description?: string | null;
  license_number?: string | null;
  contact_name?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
};

const initial: RegisterState = {};
const box = 'w-full rounded-lg border px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2';
const look = { borderColor: 'var(--border)', background: 'var(--bg-page)', color: 'var(--text-body)' };

export default function RegisterForm({ values, editing }: { values: RegisterValues; editing: boolean }) {
  const [state, action, pending] = useActionState(registerCompany, initial);
  // エラーのときに入力が消えないよう、値は画面側で持つ
  const [form, setForm] = useState({
    name: values.name ?? '',
    address: values.address ?? '',
    description: values.description ?? '',
    license_number: values.license_number ?? '',
    contact_name: values.contact_name ?? '',
    contact_email: values.contact_email ?? '',
    contact_phone: values.contact_phone ?? '',
  });
  const [categories, setCategories] = useState<string[]>(values.categories ?? []);
  const [agree, setAgree] = useState(editing);

  useEffect(() => {
    if (state.success) window.location.href = '/company';
  }, [state]);

  const field = (key: keyof typeof form) => ({
    name: key,
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm(f => ({ ...f, [key]: e.target.value })),
    className: box,
    style: look,
  });

  return (
    // action に直接渡すと、エラーのあとにチェックが外れてしまうので、自分で送る
    <form
      onSubmit={e => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="flex flex-col gap-5 mt-4"
    >
      <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
        登録後、お支払い用カードの登録と運営の確認が終わると、地図に掲載されます。
      </p>
      <Field label="会社名" required><input {...field('name')} required maxLength={100} /></Field>
      <Field label="住所" required note="地図と画面には市区町村までを表示します">
        <input {...field('address')} required maxLength={200} placeholder="大阪府大阪市北区梅田1-1-1" />
      </Field>
      <fieldset>
        <legend className="text-sm font-medium mb-1.5" style={{ color: 'var(--text-body)' }}>取り扱い<Required /></legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {CATEGORIES.map(c => (
            <label key={c} className="flex items-center gap-2 text-sm cursor-pointer" style={{ color: 'var(--text-body)' }}>
              <input
                type="checkbox"
                name="categories"
                value={c}
                checked={categories.includes(c)}
                onChange={e => setCategories(v => (e.target.checked ? [...v, c] : v.filter(x => x !== c)))}
                className="h-4 w-4"
              />
              {c}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="貸金業の登録番号" note="任意。お持ちの場合は掲載ページに表示します">
        <input {...field('license_number')} maxLength={60} placeholder="大阪府知事(1)第00000号" />
      </Field>
      <Field label="会社の紹介" note="任意">
        <textarea {...field('description')} rows={4} maxLength={1000} />
      </Field>
      <hr style={{ borderColor: 'var(--border)' }} />
      <p className="text-sm font-semibold" style={{ color: 'var(--navy)' }}>ご連絡先(公開されません)</p>
      <Field label="ご担当者名" required><input {...field('contact_name')} required maxLength={100} /></Field>
      <Field label="メール" required note="問い合わせをこのアドレスにお届けします">
        <input {...field('contact_email')} type="email" required maxLength={200} />
      </Field>
      <Field label="電話番号" required><input {...field('contact_phone')} type="tel" required maxLength={30} /></Field>

      <label
        className="flex gap-3 items-start rounded-lg px-4 py-3 text-sm leading-relaxed cursor-pointer"
        style={{ background: 'var(--bg-page)', border: '1px solid var(--border)', color: 'var(--text-body)' }}
      >
        <input type="checkbox" name="agree" value="yes" checked={agree} onChange={e => setAgree(e.target.checked)} required className="h-4 w-4 mt-1 shrink-0" />
        <span>
          <TermsLinks />に同意します。無料プランでは、問い合わせを1件受けるごとに<strong>手数料5,000円</strong>が、登録したカードから自動で引き落とされることにも同意します。成約しなかった場合も手数料がかかります。
        </span>
      </label>

      {state.error && (
        <p className="text-sm rounded-lg px-4 py-3" role="alert" style={{ background: '#FEE2E2', color: '#991B1B' }}>{state.error}</p>
      )}
      <button
        type="submit"
        disabled={pending || state.success}
        className="w-full rounded-full py-3 text-sm font-bold disabled:opacity-50 cursor-pointer"
        style={{ background: 'var(--gold)', color: 'var(--navy)' }}
      >
        {pending || state.success ? '保存しています…' : editing ? '変更を保存する' : '登録して次へ進む'}
      </button>
    </form>
  );
}

function Required() {
  return <span className="ml-1.5 text-xs rounded px-1 py-0.5" style={{ background: '#FEE2E2', color: '#991B1B' }}>必須</span>;
}

function Field({ label, required, note, children }: { label: string; required?: boolean; note?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-body)' }}>{label}{required && <Required />}</span>
      {children}
      {note && <span className="block text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{note}</span>}
    </label>
  );
}
