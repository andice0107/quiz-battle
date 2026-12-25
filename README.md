# 勇者解題大冒險

答對就出招的解題戰鬥遊戲。預設題目是九九乘法，也可以匯入 Excel 題本換成任何科目。

遊戲網址：https://andice0107.github.io/quiz-battle/

- `index.html`：遊戲本體（九九乘法、戰鬥動畫）；圖片與聲音在 `assets/`
- `book.js`：題本模式（選擇、是非、數字題）。沒有選題本時，遊戲就是原本的九九乘法
- `library.js`：換題本頁（匯入 Excel、核對注音、分享）
- `speak.js`：題目唸讀；`zhuyin.js`：替匯入的題目標台灣課本讀音
- `teacher.html`：老師手機頁（看答案、遙控）；`remote.js` 是大螢幕這一端，`link.js` 是兩邊的連線（免費公開 MQTT 中繼）
- `coop.js`：多人合作（大螢幕，所有判定都在這裡）；`join.html`、`join.js`：學生平板頁；`text.js`：兩邊共用的文字顯示
- `assets/hero4～6`：補師、忍者、格鬥家（0 站立、1 出招、2 受傷），換圖時檔名不變
- `books/`：Excel 範本與示範題本；`docs/prompt.md`：給 AI 的出題提示詞

更新程式後，要把 `index.html` 裡的 `?v=` 版本號加一，學生的裝置才會拿到新版。

注音排版零件 `vendor/zhuyin-renderer.*` 來自方方老師公開分享的 [render-zhuyin-web](https://github.com/chunsheng612/render-zhuyin-web)。讀音依教育部辭典。
