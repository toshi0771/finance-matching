#!/bin/bash
# 決済の4つの設定を、本番(Render)と同じものに入れ替える。値は画面に出さない
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env.local ] || { echo ".env.local がありません"; exit 1; }
umask 077
TMP="$(mktemp)"; trap 'rm -f "$TMP"' EXIT
grep -vE '^(STRIPE_SECRET_KEY|STRIPE_WEBHOOK_SECRET|STRIPE_SUBSCRIPTION_WEBHOOK_SECRET|STRIPE_PRICE_ID)=' .env.local > "$TMP"
ask() { # 名前 正しい形
  local v
  while true; do
    printf '\n%s をコピーしてから、Enterだけを押してください: ' "$1"
    read -rs _ </dev/tty; echo
    v="$(pbpaste | tr -d '[:space:]"')"
    if ! [[ "$v" =~ $2 ]]; then echo "  → 形が違います。$3 で始まる値をコピーし直してください"
    elif [ "$(grep -o "$3" <<< "$v" | wc -l | tr -d ' ')" != 1 ]; then echo "  → 二重に入っています。コピーし直してください"
    elif grep -qF "=$v" "$TMP"; then echo "  → 1つ前と同じ値です。コピーし直してください"
    else printf '%s=%s\n' "$1" "$v" >> "$TMP"; echo "  → OK(${#v}文字)"; return; fi
  done
}
ask STRIPE_SECRET_KEY '^(sk|rk)_(live|test)_[A-Za-z0-9]{10,}$' k_
ask STRIPE_WEBHOOK_SECRET '^whsec_[A-Za-z0-9+/=]{10,}$' whsec_
ask STRIPE_SUBSCRIPTION_WEBHOOK_SECRET '^whsec_[A-Za-z0-9+/=]{10,}$' whsec_
ask STRIPE_PRICE_ID '^price_[A-Za-z0-9]{6,}$' price_
mv "$TMP" .env.local; trap - EXIT
printf '' | pbcopy
echo; echo "できました。"
if grep -qE '^STRIPE_SECRET_KEY=(sk|rk)_live_' .env.local; then echo "決済: 本番用の鍵です"; else echo "決済: テスト用の鍵です"; fi
