// スキンと言葉づかい (楽譜スキンの呼び方 / BMS の呼び方)。
// index.html から順番に読む (core → help → words → bms → audio → library → menu → settings → game → render → screens → input → boot)。
// どのファイルも同じグローバルの名前を使う (前のファイルの const・function をそのまま使える)。
/* ================= スキン =================
   HTML 部分の見た目は CSS 変数 (html[data-skin])、キャンバス (レーン・ノーツ・鍵盤・判定) はここの色で描く。
   新しいスキンは SKINS に 1 つ足し、CSS に html[data-skin=名前]{…} を足せば選べるようになる。 */
/* ================= 言葉づかい =================
   難易度・判定・ゲージなどの呼び方はスキンごとに変える。bms は BMS で一般的な呼び方、score は楽譜スキン用。 */
const VOCAB={
 bms:{diff:['UNKNOWN','BEGINNER','NORMAL','HYPER','ANOTHER','INSANE'],read:['UNKNOWN','BEGINNER','NORMAL','HYPER','ANOTHER','INSANE'],ds:['?','B','N','H','A','I'],
  lamp:['NO PLAY','FAILED','ASSIST CLEAR','EASY CLEAR','CLEAR','HARD CLEAR','EX HARD CLEAR','FULL COMBO'],
  lampS:['NO PLAY','FAILED','ASSIST','EASY','CLEAR','HARD','EX-HARD','F-COMBO'],
  judge:['PGREAT','GREAT','GOOD','BAD','POOR'],fast:'FAST',slow:'SLOW',
  rand:{off:'OFF',mirror:'MIRROR',random:'RANDOM',rran:'R-RANDOM',sran:'S-RANDOM'},
  gauge:{aeasy:'ASSIST EASY',easy:'EASY',normal:'NORMAL',hard:'HARD',exhard:'EX-HARD'},
  rank:['VERY HARD','HARD','NORMAL','EASY'],grade:true,k:'K',kName:'KEYS',scr:' + SCRATCH',
  tbl:['BPM','NOTES','TOTAL','JUDGE','LENGTH','AVG n/s','PEAK n/s','LN'],
  stamp:{fc:'FULL COMBO',ok:'CLEAR',ng:'FAILED',fail:'FAILED'},
  r:{},
  t:{bmsTab:'BMS',myFiles:'手持ちの BMS',fileKinds:'BMS / BME / BML / PMS ファイル',pickFiles:'手持ちの BMS / BME / BML / PMS',folder:'FOLDER',keys:'KEYS',all:'ALL',songs:n=>n+' SONGS',sortBy:d=>d+' LV',random:'RANDOM',gauge:'GAUGE',hs:'HI-SPEED',sud:'SUDDEN+',
   auto:'AUTO',autoJ:'オート',play:'PLAY',ex:'EX SCORE',dj:'DJ LEVEL',pb:'PERSONAL BEST',dens:'NOTES DENSITY',preview:'PREVIEW',lampT:'クリアランプ',rateT:'スコアレート',notes:'NOTES',gaugeTab:'ゲージ',step3:'ノーツが線に重なったら叩く',randN:'配置オプション',gaugeN:'ゲージ',hsN:'ハイスピード',sudN:'SUDDEN+（上を隠す）',exNote:'点の合計。8/9 以上で AAA'}},
 score:{diff:['?','pp','p','mf','f','ff'],read:['?','ピアニッシモ','ピアノ','メゾフォルテ','フォルテ','フォルティッシモ'],ds:['?','pp','p','mf','f','ff'],
  lamp:['未演奏','未クリア','クリア（甘々）','クリア（甘め）','クリア','クリア（辛口）','クリア（激辛）','ノーミス'],
  lampS:['未演奏','未クリア','クリア','クリア','クリア','クリア','クリア','ノーミス'],
  judge:['♢JUST','JUST','GOOD','NEAR','MISS'],judgeDraw:['JUST','JUST','GOOD','NEAR','MISS'],fast:'FAST',slow:'SLOW',
  rand:{off:'そのまま',mirror:'左右反転',random:'ランダム',rran:'ずらす',sran:'ばらばら'},
  gauge:{aeasy:'甘々',easy:'甘め',normal:'普通',hard:'辛口',exhard:'激辛'},
  rank:['とてもせまい','せまい','ふつう','ひろい'],grade:false,k:'鍵',kName:'鍵',scr:' ＋ スクラッチ',
  tbl:['テンポ','音の数','回復量','判定','長さ','平均 音/秒','最大 音/秒','長押し'],
  stamp:{fc:'NO MISS',ok:'CLEAR',ng:'FAILED',fail:'FAILED'},
  // 結果画面の見出しと数字の名前は判定名 (JUST など) に合わせて英語。クリア条件や並びの名前は決めた呼び方のまま
  r:{en:true},
  t:{bmsTab:'読み込み',myFiles:'手持ちの譜面',fileKinds:'譜面ファイル（.bms / .bme / .bml / .pms）',pickFiles:'手持ちの譜面ファイル（.bms / .bme / .bml / .pms）',folder:'フォルダ',keys:'鍵盤',all:'すべて',songs:n=>n+' 曲',sortBy:d=>d+' 順',random:'並び',gauge:'クリア条件',hs:'速さ',sud:'上を隠す',
   auto:'おてほん',autoJ:'おてほん',play:'プレイ',ex:'スコア',dj:'正確さ',pb:'自己ベスト',dens:'音の密度',preview:'プレビュー',lampT:'記録',rateT:'正確さ',notes:'音',gaugeTab:'クリア条件',step3:'落ちてくる音が線に重なったら弾く',randN:'並び（鍵盤の入れ替え）',gaugeN:'クリア条件',hsN:'速さ',sudN:'上を隠す',exNote:'点の合計。満点に対する割合が「正確さ」'}}
};
let V=VOCAB.bms,DC=[];
const SKINS={
 score:{n:'楽譜',v:'score',deco:'score',font:'"Zen Kaku Gothic New",sans-serif',jfont:'"Cormorant Garamond","Shippori Mincho B1",serif',stretch:'normal',
  bg:['#f3eee3','#ece5d6'],side:null,field:'255,253,247',lane:{b:'rgba(31,27,22,.045)',s:'rgba(178,58,42,.06)'},sep:'rgba(31,27,22,.12)',
  base:'#e6ddcc',gapc:'#ece5d6',gapl:'rgba(31,27,22,.16)',glow:null,
  note:{w:'#1f1b16',b:'#3e6a9c',s:'#b23a2a'},nr:0,beam:'62,106,156',jl:'#1f1b16',jg:'rgba(31,27,22,.07)',sud:'#e6ddcc',sudl:'#1f1b16',
  kw:['#fffcf3','#ece2ca'],kwd:['#ddd0b2','#cbbd9c'],kb:['#2d2722','#0e0b09'],kbd:['#4d443a','#2b2520'],kr:0,kl:['rgba(31,27,22,.07)','rgba(255,255,255,.08)'],
  sc:['#e6ddcc','#d8cdb9','#b23a2a','#1f1b16'],klab:['#857b6d','#b3a999'],
  jc:['#ffffff','#1f1b16','#3e6a9c','#94650f','#b23a2a'],pg:['#ffffff','#fff4dc'],pgStroke:'#1f1b16',jbar:['#1f1b16','#6b6256','#3e6a9c','#94650f','#b23a2a'],part:['#94650f','#3e6a9c'],fast:'#3e6a9c',slow:'#b23a2a',
  tx:'#1f1b16',tx2:'#6b6256',toast:'rgba(243,238,227,.96)'},
 lumen:{n:'LUMEN',v:'bms',font:'"Archivo","Zen Kaku Gothic New",sans-serif',jfont:'"Archivo",sans-serif',stretch:'condensed',
  bg:['#121110','#121110'],side:null,field:'0,0,0',lane:{b:'rgba(255,255,255,.025)',s:'rgba(226,96,74,.06)'},sep:'rgba(234,230,220,.07)',
  base:'#0b0a09',gapc:'#121110',gapl:'rgba(234,230,220,.12)',glow:null,
  note:{w:'#eae6dc',b:'#7fa7db',s:'#e2604a'},nr:0,beam:'234,230,220',jl:'#eae6dc',jg:'rgba(234,230,220,.10)',sud:'#1a1917',sudl:'#eae6dc',
  kw:['#e4dfd3','#cfc9bb'],kwd:['#a39d90','#8a857b'],kb:['#24221f','#1a1917'],kbd:['#4a4741','#3a3833'],kr:0,kl:['rgba(18,17,16,.12)','rgba(234,230,220,.08)'],
  sc:['#1a1917','#24221f','#e2604a','#eae6dc'],klab:['#8a857b','#8a857b'],
  jc:['#eae6dc','#eae6dc','#9c978c','#8a857b','#6f6b63'],pg:['#e8c547','#eae6dc'],part:['#e8c547','#eae6dc'],fast:'#7fa7db',slow:'#e2604a',
  tx:'#eae6dc',tx2:'#9c978c',toast:'rgba(18,17,16,.94)'},
 classic:{n:'CLASSIC',v:'bms',font:'"Zen Kaku Gothic New",sans-serif',jfont:'"Shippori Mincho B1",serif',stretch:'normal',
  bg:['#12030a','#43101f'],side:'curtain',field:'0,0,0',lane:{b:'rgba(0,0,0,.22)',s:'rgba(90,8,28,.37)'},sep:'rgba(246,238,219,.08)',
  base:'#120308',gapc:'#1a060c',gapl:'rgba(246,238,219,.1)',glow:'255,214,200',
  note:{w:'#f6eedb',b:'#ff5c7a',s:'#c9184a'},nr:4,beam:'255,92,122',jl:'#ff5c7a',jg:'rgba(255,92,122,.22)',sud:'#24070f',sudl:'#ff5c7a',
  kw:['#fbf6ea','#ddceb2'],kwd:['#ffdbe1','#f09aab'],kb:['#2a0c14','#0c0305'],kbd:['#7a1a30','#4d0f1f'],kr:7,kl:['rgba(90,20,40,.12)','rgba(255,240,240,.14)'],
  sc:['#1a060c','#3a0c1b','#ff5c7a','#f6eedb'],klab:['#9a6a72','#b89aa2'],
  jc:['#ff5c7a','#f6eedb','#d2bcb4','#b0909a','#8d7a80'],pg:['#ff5c7a','#ffd1da'],part:['#ff5c7a','#f6eedb'],fast:'#7fc8ff',slow:'#ff9db0',
  tx:'#f6eedb',tx2:'#d2bcb4',toast:'rgba(20,4,10,.85)'}
};
let SK=SKINS[S.skin]||SKINS.score;
// 楽譜スキンのプレイ画面で使う紙の画像。読めたら背景を描き直す
const IMG={};
function loadImgs(){for(const n of ['parch']){if(IMG[n])continue;const i=new Image();i.onload=()=>{if(SK.deco&&typeof W!='undefined'&&W&&G.ch)paintBg()};i.src='img/'+n+'.webp';IMG[n]=i}}
function applySkin(){
 const k=SKINS[S.skin]?S.skin:'score';SK=SKINS[k];document.documentElement.dataset.skin=k;
 if(SK.deco)loadImgs();
 V=VOCAB[SK.v];DC=V.diff.map((n,i)=>({n,s:V.ds[i],r:V.read[i]}));
 // 画面に書いてある言葉 (data-v="キー") を差し替える
 for(const e of document.querySelectorAll('[data-v]'))e.textContent=V.t[e.dataset.v];
 if(typeof renderHelp=='function')renderHelp();
}
applySkin();

