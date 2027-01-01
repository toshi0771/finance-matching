#!/bin/bash
# Stripeの鍵(STRIPE_SECRET_KEY)だけを新しいものに入れ替えて、公開する。値は画面に出さない
set -euo pipefail
cd "$(dirname "$0")/.."
OLD="$(grep '^STRIPE_SECRET_KEY=' .env.local | cut -d= -f2- | tr -d '"')"
umask 077
while true; do
  printf '\nStripeで新しい鍵をコピーしてから、Enterだけを押してください: '
  read -rs _ </dev/tty; echo
  V="$(pbpaste | tr -d '[:space:]"')"
  if ! [[ "$V" =~ ^sk_(test|live)_[A-Za-z0-9]{20,}$ ]]; then echo "  → 形が違います。sk_ で始まる値をコピーし直してください"; continue; fi
  if [ "$V" = "$OLD" ]; then echo "  → 前と同じ鍵です。新しい鍵をコピーしてください"; continue; fi
  if [ "${V:0:8}" != "${OLD:0:8}" ]; then echo "  → テスト用と本番用の種類が違います。コピーし直してください"; continue; fi
  C="$(curl -s -o /dev/null -w '%{http_code}' -K - https://api.stripe.com/v1/prices?limit=1 <<< "user = \"${V}:\"")"
  if [ "$C" != 200 ]; then echo "  → Stripeに断られました(${C})。コピーし直してください"; continue; fi
  break
done
echo "  → OK。Stripeでも使えました"
TMP="$(mktemp)"
grep -v '^STRIPE_SECRET_KEY=' .env.local > "$TMP"
printf 'STRIPE_SECRET_KEY=%s\n' "$V" >> "$TMP"
mv "$TMP" .env.local
printf '' | pbcopy
npx cf deploy --prebuilt --secrets-file .env.local 2>&1 | tail -6
C="$(curl -s -o /dev/null -w '%{http_code}' -K - https://api.stripe.com/v1/prices?limit=1 <<< "user = \"${OLD}:\"")"
echo; if [ "$C" = 401 ]; then echo "○ 古い鍵はもう使えません"; else echo "△ 古い鍵がまだ使えます(${C})。Stripeで期限を確かめてください"; fi
