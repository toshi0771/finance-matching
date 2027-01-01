import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Supabase env vars missing: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set at build time.'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

/** Supabase client authenticated with a Clerk session token (Third-Party Auth). */
export function createAuthClient(token: string) {
  return createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

/** Service-role client — bypasses RLS. Server-side use only. */
export function createAdminClient() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
    global: {
      // 画面を作る間、同じ読み取りは使い回される。書き込んだ直後に古い値で判定しないよう、毎回読み直す
      // (signal を付けた fetch は使い回しの対象から外れる)
      fetch: (input, init) =>
        fetch(input, { ...init, cache: 'no-store', signal: init?.signal ?? new AbortController().signal }),
    },
  });
}

export type FinanceCompany = {
  id: string;
  name: string;
  area_code: string | null;
  lat: number | null;
  lng: number | null;
  description: string | null;
  show_reviews: boolean;
  is_active: boolean;
  accepts_inquiries: boolean;
  license_number: string | null;
  company_categories: { category: string }[];
};

export type Review = {
  id: string;
  comment: string | null;
  created_at: string;
};
