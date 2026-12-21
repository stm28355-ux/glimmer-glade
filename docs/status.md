# 今の状況（次の会話・予約の回は、ここから続ける）

- 今どこ（12/22 08:20）：企画・心臓部・試作・中身・絵と演出・UI の採点まで済み。GitHub（公開）と Pages を作った：https://github.com/stm28355-ux/glimmer-glade 、https://stm28355-ux.github.io/glimmer-glade/ 。下請けの確かめ1回目を走らせている（報告は scratchpad の review1/report.md）。
- 次にやること：
  1. 下請けの報告を1件ずつ再現して直す（直した物・残した物は decisions に）。
  2. 必要なら下請けの確かめ2回目（2回まで）。
  3. 1.0.0（version.js・package.json・README の版）→ タグ → push → Pages の確かめ。
  4. ふり返り（docs/retrospective.md）・成績表（表1・予想と答え）・記憶・game-build の手順書。
- 釣り合い（12/22 08:05）：人に近いボット 14回で 10回（71%）、強める一辺倒は3章・分ける一辺倒は2章で止まる。一番強い光は中ほど 720〜893・最大 1634。単調さ：ずっと続く作業 51%・新しさ 40%。
- 毎回の決まり：game-build の手順書に従う。試しの物は scratchpad に。
- 確かめ方：`npm test`（41本）、`npm run check`（押して通す 18項目）、`node tools/bot.mjs --seeds 6 --kind human`、`node tools/ascii.mjs <種> <手番> <章> <波>`、`node tools/shots.mjs <scratchpad>/shots`
- プレビュー：ClaudeCode/.claude/launch.json の glimmer-glade（ポート 5271）。
- 週の上限：始め 19%（12/22 07:14）。08:04 で 22%。5時間枠は 08:04 で 20%。
