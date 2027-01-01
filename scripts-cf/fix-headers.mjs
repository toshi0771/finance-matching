// ビルドのあとに動かす。部品(/_next/static)を「1年間覚えてよい」から「毎回確かめる」に変える。
// 公開直後に一瞬「見つからない」が返ったとき、その失敗をブラウザが1年間覚えてしまうのを防ぐ。
import { readFileSync, writeFileSync } from 'node:fs';

const file = '.cloudflare/output/v1/workers/default/assets/_headers';
const before = readFileSync(file, 'utf8');
const after = before.replace(/Cache-Control: .*immutable.*/g, 'Cache-Control: public, max-age=0, must-revalidate');
if (after === before || after.includes('immutable')) {
  console.error('部品の保存期間を書き換えられませんでした:', file);
  process.exit(1);
}
writeFileSync(file, after);
console.log('  部品の保存期間: 毎回確かめる設定にしました');
