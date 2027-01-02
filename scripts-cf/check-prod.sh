#!/bin/bash
# 本番が Cloudflare 版になったかを確かめる(見るだけ。何度動かしてもよい)
set -uo pipefail
cd "$(dirname "$0")/.."
S="https://moneyfind.online"
echo "【確認】本番が新しいほうになったか"
IP=""
for i in $(seq 1 40); do
  IP="$(dig +short A moneyfind.online @logan.ns.cloudflare.com | grep -E '^[0-9.]+$' | head -1)"
  if [ -n "$IP" ] && [ "$IP" != "216.24.57.1" ]; then
    H="$(curl -sI --max-time 10 --resolve "moneyfind.online:443:${IP}" $S/)"
    if grep -qE '^HTTP.* 200' <<< "$H" && ! grep -qi 'x-render' <<< "$H"; then break; fi
  fi
  printf '.'; sleep 5; IP=""
done
[ -n "$IP" ] || { echo; echo "  ✗ まだ新しいサイトが返ってきません。この文字を送ってください"; exit 1; }
get() { curl -s --max-time 15 --resolve "moneyfind.online:443:${IP}" --resolve "www.moneyfind.online:443:${IP}" "$@"; }
NG=0
ck() { if [ "$2" = "$3" ]; then echo "  ○ $1"; else echo "  ✗ $1 (${2})"; NG=1; fi; }
F="$(basename "$(grep -rl '読み込み直しています' .cloudflare/output/v1/workers/default/assets/_next/static/chunks | head -1)")"
ck "新しい部品がある"        "$(get -o /dev/null -w '%{http_code}' "$S/_next/static/chunks/$F")" 200
for p in / /users /companies /guide /legal; do ck "ページ $p" "$(get -o /dev/null -w '%{http_code}' "$S$p")" 200; done
ck "会社の登録画面"            "$(get -o /dev/null -w '%{http_code}' "$S/company/register")" 200
ck "ログイン前は会社のページに入れない" "$(get -o /dev/null -w '%{http_code}' "$S/company")" 307
ck "ログイン前は管理画面に入れない" "$(get -o /dev/null -w '%{http_code}' "$S/admin/companies")" 307
ck "wwwはwwwなしへ"          "$(get -o /dev/null -w '%{http_code} %{redirect_url}' https://www.moneyfind.online/guide)" "308 $S/guide"
ck "検索に出さない(noindexあり)"  "$(get -I $S/ | grep -ci noindex)" 1
ck "失敗を覚え込まない"      "$(get -I $S/_next/static/chunks/nothere.js | grep -ci immutable)" 0
ck "にせの支払い通知を断る"  "$(get -o /dev/null -w '%{http_code}' -X POST -H 'stripe-signature: t=1,v1=x' -d '{}' $S/api/stripe/webhook)" 400
ck "にせのプラン通知を断る"  "$(get -o /dev/null -w '%{http_code}' -X POST -H 'stripe-signature: t=1,v1=x' -d '{}' $S/api/stripe/subscription-webhook)" 400
echo
if [ $NG = 0 ]; then echo "○ すべてOK。切り替え完了です"; else echo "✗ の行があります。この文字を送ってください"; fi
