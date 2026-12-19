// ESLint の設定 (js/ のゲームの処理を調べる)。使い方: npx eslint js
const js = require('@eslint/js');
const globals = require('globals');
module.exports = [
  {
    files: ['js/**/*.js'],
    languageOptions: {ecmaVersion: 2023, sourceType: 'module', globals: globals.browser},
    rules: {
      ...js.configs.recommended.rules,
      'no-unused-vars': ['error', {args: 'none', caughtErrors: 'none'}], // 使っていない変数・関数 (引数と catch の e は除く)
      'no-irregular-whitespace': ['error', {skipStrings: true, skipTemplates: true}], // 画面の文言の全角スペースは使ってよい
      'no-empty': ['error', {allowEmptyCatch: true}], // 失敗しても構わない処理 (保存できないブラウザなど) の空の catch は使ってよい
    },
  },
];
