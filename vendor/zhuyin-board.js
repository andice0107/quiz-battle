/* 直式注音黑板＋注音開關（本技能自寫，搭配 zhuyin-renderer.js 使用）
   tokens 格式：[[字, 注音], ...]，標點與非漢字的注音是 ""（由 scripts/annotate.js 產生）。
   API：
     ZhuyinBoard.vertical(el, tokens, {fs, height, gap})   直式排版，由右往左自動換行
     ZhuyinBoard.inline(tokens)                             回傳橫式注音 HTML 字串
     ZhuyinBoard.big(char, zhuyin, fs)                      回傳單一大字（生字卡）HTML 字串
     ZhuyinBoard.toggle(button)                             把按鈕變成「注音 開／關」開關（記住上次選擇）
*/
(function (root) {
  "use strict";
  var BZ = root.BlackboardZhuyin;
  var PUNC = { "「": "﹁", "」": "﹂", "『": "﹃", "』": "﹄", "：": "︰", "…": "︙", "—": "︱", "（": "︵", "）": "︶", "(": "︵", ")": "︶", "-": "︱", "～": "︱", "~": "︱" };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function cell(t, fs) {
    var h = Math.round(fs * 1.55);
    if (!t[1]) {
      var p = PUNC[t[0]] || t[0];
      return '<div class="zb-cell" style="height:' + h + 'px"><span class="zb-punc" style="font-size:' + fs + 'px;width:' + fs + 'px;height:' + fs + 'px">' + esc(p) + "</span></div>";
    }
    return '<div class="zb-cell" style="height:' + h + 'px">' + BZ.buildCharHTML(t[0], t[1], { fs: fs, strict: false }) + "</div>";
  }

  function vertical(el, tokens, opt) {
    opt = opt || {};
    var fs = Math.round(opt.fs || 48);
    var H = opt.height || el.clientHeight || 600;
    var per = Math.max(3, Math.floor(H / Math.round(fs * 1.55)));
    var gap = opt.gap == null ? Math.round(fs * 0.35) : opt.gap;
    var cols = [];
    for (var i = 0; i < tokens.length; i += per) cols.push(tokens.slice(i, i + per));
    el.classList.add("zb-board");
    el.innerHTML = cols.map(function (c) {
      return '<div class="zb-col" style="margin-left:' + gap + 'px">' + c.map(function (t) { return cell(t, fs); }).join("") + "</div>";
    }).join("");
    return { columns: cols.length, perColumn: per };
  }

  function inline(tokens) {
    return '<span class="bb-zhuyin-inline">' + tokens.map(function (t) {
      return t[1] ? BZ.buildCharHTML(t[0], t[1], { layout: "inline", strict: false }) : esc(t[0]);
    }).join("") + "</span>";
  }

  function big(ch, zy, fs) { return BZ.buildCharHTML(ch, zy, { fs: fs || 200, strict: false }); }

  function toggle(btn) {
    var KEY = "zhuyin-on";
    var on = true;
    try { if (localStorage.getItem(KEY) === "0") on = false; } catch (e) {}
    function apply() {
      document.documentElement.classList.toggle("zy-off", !on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.textContent = on ? "注音：開" : "注音：關";
      try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (e) {}
    }
    btn.addEventListener("click", function () { on = !on; apply(); });
    apply();
  }

  root.ZhuyinBoard = { vertical: vertical, inline: inline, big: big, toggle: toggle };
})(typeof globalThis !== "undefined" ? globalThis : window);
