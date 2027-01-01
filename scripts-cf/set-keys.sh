#!/bin/bash
# テスト用の .env.local を作る。値は画面に出さない
set -euo pipefail
cd "$(dirname "$0")/.."
SRC="${1:-$HOME/Desktop/finance-matching/.env.local}"
[ -f "$SRC" ] || { echo "見つかりません: $SRC"; exit 1; }
umask 077
TMP="$(mktemp)"; trap 'rm -f "$TMP"' EXIT
grep -E '^[A-Z_0-9]+=' "$SRC" | grep -vE '^(NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY|CLERK_SECRET_KEY|RESEND_API_KEY)=' > "$TMP"
ask() { # 名前 先頭の文字
  local v rest
  while true; do
    printf '\n%s をコピーしてから、Enterだけを押してください: ' "$1"
    read -rs _ </dev/tty; echo
    v="$(pbpaste | tr -d '[:space:]"')"
    rest="${v#"$2"}"
    if [ "$rest" = "$v" ]; then echo "  → $2 で始まっていません。コピーし直してください"
    elif [ "${#rest}" -lt 10 ] || [ "${rest#*"$2"}" != "$rest" ]; then echo "  → 長さがおかしいです。コピーし直してください"
    else printf '%s=%s\n' "$1" "$v" >> "$TMP"; echo "  → OK(${#v}文字)"; return; fi
  done
}
ask NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY pk_live_
ask CLERK_SECRET_KEY sk_live_
ask RESEND_API_KEY re_
mv "$TMP" .env.local; trap - EXIT
printf '' | pbcopy
echo; echo "できました。足りない設定:"
miss=0
for k in NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_ANON_KEY NEXT_PUBLIC_GOOGLE_MAPS_API_KEY SUPABASE_SERVICE_ROLE_KEY STRIPE_SECRET_KEY STRIPE_WEBHOOK_SECRET STRIPE_SUBSCRIPTION_WEBHOOK_SECRET STRIPE_PRICE_ID ADMIN_EMAIL; do
  grep -qE "^$k=.+" .env.local || { echo "  $k"; miss=1; }
done
[ $miss = 0 ] && echo "  なし"
grep -q '^STRIPE_SECRET_KEY="\{0,1\}sk_test_' .env.local && echo "決済: テスト用の鍵です" || echo "注意: 決済の鍵がテスト用ではありません"
