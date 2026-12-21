# 今の状況（次の会話・予約の回は、ここから続ける）

- 今どこ（12/22 07:45）：企画・心臓部・試作の画面まで済み。0.1.0 相当。遊べる（題名 → 1章の案内 → 置く・回す・照らす → 選ぶ → 次の波）。
- 次にやること：
  1. 釣り合い：4種のボット（human・clever・power・split）で、最後まで届く割合と止まる所を測る。ねらいは plan.md の「人の代わりの物差し」。
  2. 単調さ：`npm run bot -- --mono <scratchpad>/mono.json` → `node ~/.claude/skills/game-build/道具/単調さ.mjs`。
  3. 絵と演出の仕上げ（章ごとの盤の飾り・主の登場・波の区切り）。
  4. game-ui の採点・写真（`node tools/shots.mjs <scratchpad>/shots`）・押して通す確かめ（tools/check.mjs を中身に合わせて書き直す）。
  5. 下請けの確かめ（xhigh、2回まで）→ 直す → 1.0.0 → GitHub 公開（許可済み）→ ふり返り・成績表。
- 毎回の決まり：game-build の手順書に従う。試しの物は scratchpad に。
- 確かめ方：`npm test`、`node tools/bot.mjs --seeds 6 --kind human`、`node tools/ascii.mjs <種> <手番> <章> <波>`（盤を文字で）、`node tools/shots.mjs <scratchpad>/shots`
- プレビュー：ClaudeCode/.claude/launch.json の glimmer-glade（ポート 5271）。
- 週の上限：始め 19%（12/22 07:14）。5時間枠は 07:44 で 14%。
