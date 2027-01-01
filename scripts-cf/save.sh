#!/bin/bash
# 鍵が混ざっていないか調べてから、GitHubの cloudflare に保存する。使い方: bash scripts-cf/save.sh "変更の説明"
set -uo pipefail
cd "$(dirname "$0")/.."
git switch -q cloudflare || exit 1
git add -A
git status --short
if git diff --cached | grep -qE '(sk|rk)_(test|live)_[A-Za-z0-9]{16,}|whsec_[A-Za-z0-9]{16,}|re_[A-Za-z0-9]{6,}_[A-Za-z0-9]{16,}|sb_secret_[A-Za-z0-9]{8,}|eyJ[A-Za-z0-9_-]{20,}\.eyJ|AIza[A-Za-z0-9_-]{30,}' \
  || git diff --cached --name-only | grep -qE '(^|/)\.env|client_secret'; then
  git reset -q; echo "✗ 鍵らしい文字があるので止めました"; exit 1
fi
git diff --cached --quiet || git commit -qm "${1:-Update}"
git push -q https://github.com/toshi0771/finance-matching HEAD:refs/heads/cloudflare && echo "○ GitHubに保存しました"
