// 後台語言切換：中文（原本）／越南文（負責人 2026-12-10：越南同事也要能用後台）
// 做法：畫面照原本用中文畫，這支程式在畫面上把中文換成越南文（字典在 admin-i18n-vi.js）。
//   - 不用改每一頁的程式，新頁面也自動套用；字典沒有的字就照原本中文顯示。
//   - 只換畫面上的字（文字、placeholder、title）和 alert／confirm／prompt 的訊息；
//     輸入框裡的內容、送到資料庫的值都不動。
//   - 選擇記在這台電腦（localStorage），切換時重新載入頁面。
// 新增或修改後台的中文字之後：跑 supabase/tests/admin_i18n.test.mjs 找出還沒翻的字，補進 admin-i18n-vi.js。
'use strict';
(() => {
  const KEY = 'wqw_admin_lang';
  const lang = localStorage.getItem(KEY) === 'vi' ? 'vi' : 'zh';
  window.ADMIN_LANG = lang;
  document.documentElement.lang = lang === 'vi' ? 'vi' : 'zh-Hant';

  function addSwitch() {
    const st = document.createElement('style');
    st.textContent = '.lang-switch{position:fixed;top:10px;right:12px;z-index:50;display:flex;gap:2px;padding:3px;border-radius:999px;'
      + 'background:rgba(20,22,26,.85);border:1px solid rgba(255,255,255,.14);backdrop-filter:blur(6px)}'
      + '.lang-switch button{border:0;background:transparent;color:#b9bec7;font:600 12px/1 system-ui,sans-serif;padding:6px 10px;border-radius:999px;cursor:pointer}'
      + '.lang-switch button.on{background:#C9A45C;color:#1a1408}';
    document.head.appendChild(st);
    const box = document.createElement('div');
    box.className = 'lang-switch';
    box.setAttribute('data-no-i18n', '');
    for (const [code, label] of [['zh', '中文'], ['vi', 'Tiếng Việt']]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      if (code === lang) b.className = 'on';
      b.onclick = () => {
        if (code === lang) return;
        localStorage.setItem(KEY, code);
        location.reload();
      };
      box.appendChild(b);
    }
    document.body.appendChild(box);
  }

  if (lang !== 'vi') {
    document.addEventListener('DOMContentLoaded', addSwitch);
    return;
  }

  const dict = window.ADMIN_VI || {};
  const HAN = /[㐀-鿿]/;
  const keys = Object.keys(dict).filter((k) => HAN.test(k)).sort((a, b) => b.length - a.length);
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = keys.length ? new RegExp(keys.map(escRe).join('|'), 'g') : null;

  function tr(text) {
    if (text == null) return text;
    const s = String(text);
    if (!re || !HAN.test(s)) return s;
    const t = s.trim();
    if (dict[t] != null) return s.replace(t, dict[t]);
    // 一段一段換；換完還有中文（多半是資料庫裡的內容、會員打的字），就整段照原本的中文，
    // 不要變成中越夾雜看不懂
    const out = s.replace(re, (m) => dict[m]);
    return HAN.test(out) ? s : out;
  }
  window.adminTr = tr;

  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT']);
  const ATTRS = ['placeholder', 'title', 'aria-label'];
  function skip(el) {
    return !el || SKIP.has(el.tagName) || el.isContentEditable || el.closest?.('[data-no-i18n]');
  }
  function doText(node) {
    if (skip(node.parentElement)) return;
    const v = node.nodeValue;
    if (!HAN.test(v)) return;
    const n = tr(v);
    if (n !== v) node.nodeValue = n;
  }
  function doAttrs(el) {
    if (skip(el)) return;
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (v && HAN.test(v)) { const n = tr(v); if (n !== v) el.setAttribute(a, n); }
    }
    if (el.tagName === 'INPUT' && /^(button|submit|reset)$/i.test(el.type) && HAN.test(el.value)) el.value = tr(el.value);
  }
  function walk(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) { if (skip(root)) return; doAttrs(root); }
    const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = it.nextNode())) {
      if (n.nodeType === 3) doText(n); else doAttrs(n);
    }
  }

  const _alert = window.alert.bind(window);
  const _confirm = window.confirm.bind(window);
  const _prompt = window.prompt.bind(window);
  window.alert = (m) => _alert(tr(m));
  window.confirm = (m) => _confirm(tr(m));
  window.prompt = (m, d) => _prompt(tr(m), d);

  document.addEventListener('DOMContentLoaded', () => {
    document.title = tr(document.title);
    walk(document.body);
    new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'characterData') doText(m.target);
        else if (m.type === 'attributes') doAttrs(m.target);
        else m.addedNodes.forEach(walk);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    addSwitch();
  });
})();
