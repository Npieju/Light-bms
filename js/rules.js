// ゲームの決まり (データだけ。ほかのファイルを使わない)。
export {GT};

// ゲージ (クリア条件) の種類: 名前、始めの量、クリアに要る量、増え方・減り方、クリアランプの段
const GT = {
  aeasy: {n: 'ASSIST EASY', init: 20, clear: 60, g: 1.2, d: 0.6, lamp: 2},
  easy: {n: 'EASY', init: 20, clear: 80, g: 1, d: 0.8, lamp: 3},
  normal: {n: 'NORMAL', init: 20, clear: 80, g: 1, d: 1, lamp: 4},
  hard: {n: 'HARD', init: 100, hard: 1, lamp: 5},
  exhard: {n: 'EX-HARD', init: 100, hard: 2, lamp: 6},
};
