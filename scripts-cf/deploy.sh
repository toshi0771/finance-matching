#!/bin/bash
# 組み立てて公開し、本番を確かめる。途中で失敗したら、今のサイトのまま止まる
set -uo pipefail
cd "$(dirname "$0")/.."
OUT=.cloudflare/output/v1/workers/default
stop() { echo; echo "✗ 止めました: $1"; exit 1; }
val() { grep "^$1=" .env.local | head -1 | cut -d= -f2- | tr -d '"'; }
[ -f .env.local ] || stop ".env.local がありません"
rm -rf src/app/api/contact  # 問い合わせは alegriajp.com に一本化

echo "【1】データベースの準備を確かめます"
K="$(val NEXT_PUBLIC_SUPABASE_ANON_KEY)"
C="$(curl -s -o /dev/null -w '%{http_code}' -K - "$(val NEXT_PUBLIC_SUPABASE_URL)/rest/v1/finance_companies?select=accepts_inquiries,license_number&limit=1" <<< "header = \"apikey: ${K}\"")"
[ "$C" = 200 ] || stop "データベースに新しい項目が見つかりません(${C})"
echo "  → OK"

echo "【2】組み立てます(1〜2分)"
npm run build:vinext > /tmp/moneyfind-build.log 2>&1 || { tail -20 /tmp/moneyfind-build.log; stop "組み立てに失敗しました"; }
grep -q '"www.moneyfind.online"' "$OUT/worker.config.json" || stop "本番のURLが設定に入っていません"
echo "  → OK"

echo "【3】公開します"
npx cf deploy --prebuilt --secrets-file .env.local > /tmp/moneyfind-deploy.log 2>&1
grep -q "Deploy complete" /tmp/moneyfind-deploy.log || { tail -20 /tmp/moneyfind-deploy.log; stop "公開に失敗しました"; }
tail -2 /tmp/moneyfind-deploy.log
sleep 8
echo; bash scripts-cf/check-prod.sh
