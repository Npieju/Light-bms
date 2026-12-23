// 起動の手順。
// js/ の各ファイルは ES モジュールで、使うものは import、外に出すものは export に書いてある。
// 読み込んだときに何かを実行するファイルはなく (宣言だけ)、実行することは init…() にまとめてあり、ここで順番に呼ぶ。
import {initCore} from './core.js';
import {initWords} from './words.js';
import {initAudio} from './audio.js';
import {initMenu} from './menu.js';
import {initSettings} from './settings.js';
import {initScreens} from './screens.js';
import {initInput} from './input.js';
import {initLink} from './link.js';
import {initBoot} from './boot.js';

initCore(); // ページ全体の守り (拡張機能がかぶせる canvas)、調べもの用の表示 (?debug=1)
initWords(); // スキンと言葉づかいを当てる (遊び方の中身もここで描く)
initAudio(); // 最初の操作で音を出せるようにする
initMenu(); // 選曲画面のボタン、評価のボタン (?dev)
initSettings(); // 設定・画面を見ながら調整・遊び方のボタン、ファイルの読み込み
initScreens(); // プレイ・一時停止・結果のボタン
initInput(); // キーボードとタッチ、画面の大きさの変化
initLink(); // アドレスの # で譜面を選ぶ
initBoot(); // 収録曲の目録を読み、選曲画面を出す
