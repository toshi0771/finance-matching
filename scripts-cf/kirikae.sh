#!/bin/bash
# moneyfind.online を Cloudflare に切り替える
# 準備 → 古いDNSの2行が消えるのを待つ → 消えたらすぐ公開 → 確認
set -uo pipefail
cd "$(dirname "$0")/.."
OUT=.cloudflare/output/v1/workers/default
NS=logan.ns.cloudflare.com
stop() { echo; echo "✗ 止めました: $1"; exit 1; }

echo "【1】準備(本番はまだ変わりません)"
[ -f .env.local ] || stop ".env.local がありません"
for k in CLERK_SECRET_KEY SUPABASE_SERVICE_ROLE_KEY STRIPE_SECRET_KEY STRIPE_WEBHOOK_SECRET STRIPE_SUBSCRIPTION_WEBHOOK_SECRET RESEND_API_KEY STRIPE_PRICE_ID ADMIN_EMAIL; do
  grep -qE "^${k}=.+" .env.local || stop "${k} が入っていません"
done
grep -qE '^CLERK_SECRET_KEY="?sk_live_' .env.local || stop "ログインの鍵が本番用ではありません"
H="$(curl -sI https://test.moneyfind.online/_next/static/chunks/nothere.js)"
grep -qE '^HTTP.* 404' <<< "$H" || stop "テスト用URLの返事が想定と違います"
if grep -qi immutable <<< "$H"; then stop "失敗を覚え込む設定が残っています"; fi
npm run build:vinext > /tmp/moneyfind-build.log 2>&1 || { tail -20 /tmp/moneyfind-build.log; stop "組み立てに失敗しました"; }
grep -q '"www.moneyfind.online"' "$OUT/worker.config.json" || stop "本番のURLが設定に入っていません"
echo "  → 準備OK"

echo
echo "【2】Cloudflareの画面で、DNSの2行を削除してください"
echo "     A      moneyfind.online"
echo "     CNAME  www"
echo "  消えるのを待っています(この画面はそのまま)"
T=0
while true; do
  R="$(dig +short +time=3 +tries=1 A moneyfind.online @$NS 2>&1)"; RA=$?
  W="$(dig +short +time=3 +tries=1 CNAME www.moneyfind.online @$NS 2>&1)"; RW=$?
  if [ $RA = 0 ] && [ $RW = 0 ] && [ -z "$R" ] && [ -z "$W" ]; then break; fi
  T=$((T+1)); [ $T -gt 400 ] && stop "20分待っても消えませんでした。公開はしていません"
  printf '.'; sleep 3
done

echo; echo; echo "【3】消えたので、公開します"
OK=0
for i in 1 2 3; do
  if npx cf deploy --prebuilt --secrets-file .env.local > /tmp/moneyfind-deploy.log 2>&1 && grep -q "Deploy complete" /tmp/moneyfind-deploy.log; then OK=1; break; fi
  echo "  → ${i}回目は失敗。10秒後にもう一度"; sleep 10
done
tail -9 /tmp/moneyfind-deploy.log
if [ $OK = 0 ]; then
  echo; echo "✗ 公開に失敗しました。DNSに次の2行を戻すと、元のサイトに戻ります(プロキシはオフ)"
  echo "    A      @    216.24.57.1"
  echo "    CNAME  www  finance-matching.onrender.com"
  exit 1
fi
echo; bash scripts-cf/check-prod.sh
