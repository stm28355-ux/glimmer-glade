// 決まりの表。数はここに1回だけ書き、画面・用語集・テスト・ボットは表から作る。
export const W = 7; // 列
export const H = 8; // 段（0 が上）

// 向き：0 上・1 右・2 下・3 左
export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];

// 色は3つの光の重ね（赤1・緑2・青4）。白＝7
export const COLORS = {
  7: { name: '白', css: '#fff6d8' },
  1: { name: '赤', css: '#ff5a6e' },
  2: { name: '緑', css: '#5ee07a' },
  4: { name: '青', css: '#5aa8ff' },
  3: { name: '黄', css: '#ffd84a' },
  5: { name: '紫', css: '#c77dff' },
  6: { name: '水色', css: '#4ee6e0' },
};

// 光の数
export const LIGHT = {
  power: 10, // 灯りの強さ（始め）
  length: 12, // 届く長さ（始め）
  oil: 4, // 油1つで強さ＋
  wick: 3, // 芯1つで長さ＋
  gold: 1.5, // 金の鏡で曲がるたび×
  lens: 2, // レンズを通るたび×
  rainbow: 2, // 合わせ石で赤緑青がそろうと×
  seedBase: 3, // 光の種：置いた時の＋
  seedGrow: 2, // 照らした手番ごとに＋
  seedMax: 24, // 光の種の上限
  half: 0.6, // ハーフミラー：2本それぞれの強さ×
  maxBeams: 300, // 1回の照らしで作る光の上限（安全のため）
};

export const START = { hearts: 5, maxHearts: 8, hands: 2, maxHands: 4, lanterns: [3], hand: { mirror: 2, seed: 1 } };

// 道具。rots＝向きの数。open＝開く章。where＝置ける所（board：盤のマス、edge：下の端）
export const PIECES = {
  mirror: { name: '鏡', rots: 2, open: 1, where: 'board', color: '#cfe8ff', desc: '光を直角に曲げる', note: '両面' },
  seed: { name: '光の種', rots: 1, open: 1, where: 'board', color: '#9be15d', desc: `通る光の強さ＋${LIGHT.seedBase}`, note: `照らすたびに育つ。最大＋${LIGHT.seedMax}` },
  half: { name: 'ハーフミラー', rots: 2, open: 2, where: 'board', color: '#b8f0ff', desc: `光を2本に分ける。それぞれ強さ×${LIGHT.half}`, note: 'まっすぐと直角' },
  lens: { name: 'レンズ', rots: 1, open: 2, where: 'board', color: '#ffe08a', desc: `通る光の強さ×${LIGHT.lens}`, note: '同じ光でも、別の向きならもう一度効く' },
  puddle: { name: '水たまり', rots: 1, open: 2, where: 'board', color: '#6ec6ff', desc: '入った影は次の手番に動けない', note: '光は素通り' },
  lantern: { name: '灯り', rots: 1, open: 2, where: 'edge', color: '#ffb347', desc: 'もう1本の光', note: '下の端に置く' },
  prism: { name: 'プリズム', rots: 1, open: 3, where: 'board', color: '#e0b0ff', desc: '白い光を赤・緑・青の3本に', note: '強さは3分の1ずつ。赤はまっすぐ、緑は左、青は右' },
  gold: { name: '金の鏡', rots: 4, open: 4, where: 'board', color: '#ffcf4a', desc: `曲げるたびに強さ×${LIGHT.gold}`, note: '金の面だけ。裏に当たると止まる' },
  merge: { name: '合わせ石', rots: 4, open: 5, where: 'board', color: '#ff9ad5', desc: '来た光を1本に合わせる', note: `赤・緑・青がそろうと白に戻り×${LIGHT.rainbow}` },
};

// 強くする物（選ぶに出る）
export const UPGRADES = {
  oil: { name: '油', open: 1, desc: `灯りの強さ＋${LIGHT.oil}`, color: '#ffb347' },
  wick: { name: '芯', open: 3, desc: `届く長さ＋${LIGHT.wick}`, color: '#ffe9a8' },
  life: { name: '命', open: 1, desc: '庭の命＋2', color: '#ff7a9a' },
};

// 影。move：down1・down2・slow（2手番に1マス）・wobble（斜め）。shell：殻の色。armor：当たるたびに強さ−。cap：1本の光から受ける最大。mirror：光を曲げる（体力＝ひび）
export const SHADOWS = {
  fuwa: { name: 'ふわ', hp: 10, move: 'down1', weight: 1, open: 1, look: 'round' },
  hayate: { name: 'はやて', hp: 6, move: 'down2', weight: 1, open: 1, look: 'drop' },
  oofuwa: { name: 'おおふわ', hp: 30, move: 'slow', weight: 2, open: 1, look: 'big' },
  kotsubu: { name: 'こつぶ', hp: 4, move: 'down1', weight: 1, open: 2, look: 'small' },
  karamochi: { name: '殻もち', hp: 14, move: 'down1', weight: 1, open: 2, armor: 8, look: 'helm' },
  yuragi: { name: 'ゆらぎ', hp: 12, move: 'wobble', weight: 1, open: 3, look: 'jelly' },
  akagara: { name: '赤殻', hp: 12, move: 'down1', weight: 1, open: 3, shell: 1, look: 'shell' },
  midorigara: { name: '緑殻', hp: 12, move: 'down1', weight: 1, open: 3, shell: 2, look: 'shell' },
  aogara: { name: '青殻', hp: 12, move: 'down1', weight: 1, open: 3, shell: 4, look: 'shell' },
  kagami: { name: '鏡影', hp: 2, move: 'down1', weight: 1, open: 4, mirror: true, look: 'mirror' },
  fukurami: { name: 'ふくらみ', hp: 30, move: 'down1', weight: 2, open: 4, cap: 25, look: 'puff' },
  murasaki: { name: '紫殻', hp: 12, move: 'slow', weight: 1, open: 5, shell: 5, look: 'shell' },
  kigara: { name: '黄殻', hp: 12, move: 'slow', weight: 1, open: 5, shell: 3, look: 'shell' },
  // 主（章の4つ目の波）
  ookage: { name: 'おおかげ', hp: 110, move: 'slow', weight: 3, boss: 1, look: 'boss1' },
  karaou: { name: '殻の王', hp: 240, move: 'slow', weight: 3, boss: 2, armor: 12, look: 'boss2' },
  nijigame: { name: '虹がめ', hp: 300, move: 'slow', weight: 3, boss: 3, shellCycle: [1, 2, 4], look: 'boss3' },
  kagamijo: { name: '鏡の女王', hp: 12, move: 'slow', weight: 4, boss: 4, mirror: true, look: 'boss4' },
  yorunushi: { name: '夜の主', hp: 1600, move: 'slow', weight: 5, boss: 5, shellCycle: [7, 5, 7, 3], look: 'boss5' },
};

// 章。hp＝影の体力の倍率。roster＝出る影と重み。gift＝章の始めにもらう道具。night＝届く長さ−
export const CHAPTERS = [
  {
    id: 1, name: '夕暮れの庭', hp: 1, gift: {}, boss: 'ookage', night: 0,
    shape: [{ spawnTurns: 4, per: [1, 2] }, { spawnTurns: 4, per: [1, 2] }, { spawnTurns: 5, per: [1, 2] }, { spawnTurns: 3, per: [1, 2] }],
    roster: { fuwa: 6, hayate: 2, oofuwa: 1 },
    fresh: '鏡で曲げて、どの影に当てるかを選ぶ。光の種を育てる',
    sky: ['#ffb27a', '#ff8fa3', '#8c6fd1'],
  },
  {
    id: 2, name: '花の迷路', hp: 1.6,
    shape: [{ spawnTurns: 5, per: [1, 2] }, { spawnTurns: 6, per: [1, 3] }, { spawnTurns: 6, per: [2, 3] }, { spawnTurns: 5, per: [1, 2] }], gift: { half: 1, lens: 1 }, boss: 'karaou', night: 0,
    roster: { fuwa: 3, hayate: 2, oofuwa: 1, kotsubu: 4, karamochi: 3 },
    fresh: '分けるか強めるか。群れにはハーフミラー、殻もちにはレンズ',
    sky: ['#ffd08a', '#ff9fb8', '#a07ae0'],
  },
  {
    id: 3, name: '虹の泉', hp: 2.1, gift: { prism: 1, mirror: 1 }, hands: 1, boss: 'nijigame', night: 0,
    roster: { fuwa: 2, hayate: 1, kotsubu: 2, karamochi: 2, yuragi: 3, akagara: 2, midorigara: 2, aogara: 2 },
    fresh: 'プリズムで色を分け、同じ色の殻に当てる。揺れる影の道を読む',
    sky: ['#9fe6ff', '#c7a6ff', '#ff9fd0'],
  },
  {
    id: 4, name: '鏡の遺跡', hp: 3.3,
    shape: [{ spawnTurns: 5, per: [1, 3] }, { spawnTurns: 6, per: [2, 3] }, { spawnTurns: 7, per: [2, 3] }, { spawnTurns: 5, per: [1, 3] }], gift: { gold: 1, mirror: 1 }, boss: 'kagamijo', night: 0,
    roster: { fuwa: 1, hayate: 1, karamochi: 2, yuragi: 2, akagara: 1, aogara: 1, kagami: 6, fukurami: 3 },
    fresh: '金の鏡で遠回りして強める。敵の鏡影を自分の鏡に使う',
    sky: ['#ffc58a', '#d68ad8', '#5d6fd6'],
  },
  {
    id: 5, name: '星の丘', hp: 3.4, gift: { merge: 1, mirror: 2 }, hands: 1, boss: 'yorunushi', night: 3,
    roster: { fuwa: 1, hayate: 1, karamochi: 2, yuragi: 1, akagara: 1, midorigara: 1, aogara: 1, kagami: 2, fukurami: 2, murasaki: 3, kigara: 3 },
    shape: [{ spawnTurns: 5, per: [1, 2] }, { spawnTurns: 5, per: [1, 3] }, { spawnTurns: 6, per: [1, 3] }, { spawnTurns: 4, per: [1, 2] }],
    fresh: '分けた光を合わせ直して強める・混ざった色を作る。夜は届く長さが短い',
    sky: ['#3b3f9e', '#7a5fd0', '#ff9ac8'],
  },
];

export const WAVES_PER_CHAPTER = 4;

// 波の形：spawnTurns＝影が出てくる手番の数、per＝1手番に出る数の幅
export const WAVE_SHAPE = [
  { spawnTurns: 5, per: [1, 2] },
  { spawnTurns: 6, per: [1, 2] },
  { spawnTurns: 7, per: [1, 3] },
  { spawnTurns: 5, per: [1, 2] }, // 主の波（主のほかに出る影）
];
