// =====================================================================
// 關於 WQW（負責人 2026-12-10：App「設定 → 關於 WQW」改成 App 自己的畫面，文字在這裡改，不用更新 App）
// 存在 app_config.about：{vi:{…}, zh:{…}, en:{…}, company:{…}}；空白的欄位 App 用內建內容（lib/features/help/about_content.dart）。
// 這個檔案在 admin.js 前面載入，用到的 $、db、run、toast、esc、page 都在 admin.js（執行時才用）。
// 頂層名稱一律 about 開頭（後台所有腳本共用全域，同名會讓整個後台打不開）。
// =====================================================================

const ABOUT_LANGS = [['vi', '越南文（預設）'], ['zh', '繁體中文'], ['en', '英文']];
const ABOUT_ICONS = {
  trophy: '🏆 獎盃', chart: '📊 排行', shield: '🛡️ 盾牌', store: '🏪 球館',
  people: '👥 人群', star: '⭐ 星星', table: '🔲 球檯', bell: '🔔 通知',
};
const ABOUT_FIELDS = [
  ['tagline', '標語（黑色大卡片上的大字）', 1],
  ['intro', '介紹（標語下面一段）', 4],
  ['ladder_title', '等級卡片的標題', 1],
  ['ladder_body', '等級卡片的說明（下面會自動放 I → CN 十個等級徽章）', 3],
  ['contact_title', '聯絡卡片的標題', 1],
  ['contact_body', '聯絡卡片的說明（下面固定有「Zalo 傳訊息」按鈕和 Email）', 3],
];
const ABOUT_COMPANY = [
  ['name', '公司名稱'], ['tax_id', '稅號（MST；空白 = 不顯示）'], ['address', '地址（空白 = 不顯示）'],
  ['email', '客服 Email'], ['website', '網站'],
];

async function aboutAdmin() {
  const row = await run(db.from('app_config').select('value').eq('key', 'about').maybeSingle());
  const cfg = row?.value && typeof row.value === 'object' ? row.value : {};
  let lang = 'vi';

  const str = (v) => (typeof v === 'string' ? v : '');
  const secRow = (s, i) => `<div class="about-sec" data-i="${i}" style="border:1px solid var(--line,#333);border-radius:10px;padding:10px;margin:8px 0">
      <div class="row">
        <div style="flex:0 0 150px"><label>圖示</label><select class="ab-icon">${Object.entries(ABOUT_ICONS)
          .map(([k, v]) => `<option value="${k}" ${k === s.icon ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div><label>標題</label><input class="ab-title" maxlength="80" value="${esc(str(s.title))}"></div>
      </div>
      <div><label>內容</label><textarea class="ab-body" rows="3" maxlength="600">${esc(str(s.body))}</textarea></div>
      <div class="actions"><button class="btn small" data-ab-up="${i}">上移</button><button class="btn small" data-ab-down="${i}">下移</button>
        <button class="btn small danger" data-ab-del="${i}">刪除這段</button></div>
    </div>`;

  const render = () => {
    const L = cfg[lang] && typeof cfg[lang] === 'object' ? cfg[lang] : {};
    const secs = Array.isArray(L.sections) ? L.sections : [];
    const co = cfg.company && typeof cfg.company === 'object' ? cfg.company : {};
    page().innerHTML = `<h1>關於 WQW</h1>
      <p class="hint">App「設定 → 關於 WQW」那一頁的文字。改完按「儲存」，App 大約 1 分鐘內就會換上（不用更新 App）。
        <b>空白的欄位 App 會用內建的文字</b>；段落全部刪掉，App 也會改回內建的段落。三種語言要分開改：使用者的 App 是哪種語言就看哪一份。</p>
      <div class="actions" style="margin:12px 0">${ABOUT_LANGS.map(([k, v]) =>
        `<button class="btn small ${k === lang ? 'gold inline' : ''}" data-ab-lang="${k}">${v}</button>`).join('')}</div>
      <div class="form">
        ${ABOUT_FIELDS.map(([k, label, rows]) => `<div><label>${label}</label>${rows > 1
          ? `<textarea id="ab-${k}" rows="${rows}" maxlength="600">${esc(str(L[k]))}</textarea>`
          : `<input id="ab-${k}" maxlength="120" value="${esc(str(L[k]))}">`}</div>`).join('')}
        <h2>段落（等級卡片下面，一段一張卡片，最多 8 段）</h2>
        <div id="ab-secs">${secs.map(secRow).join('') || '<p class="muted">（目前用 App 內建的段落）</p>'}</div>
        <div><button class="btn small" id="ab-add">＋ 新增一段</button></div>
        <h2>公司資料（三種語言共用，顯示在最下面）</h2>
        ${ABOUT_COMPANY.map(([k, label]) => `<div><label>${label}</label><input id="abc-${k}" maxlength="200" value="${esc(str(co[k]))}"></div>`).join('')}
        <div class="actions" style="margin-top:16px"><button class="btn gold inline" id="ab-save">儲存</button></div>
      </div>`;
    bind();
  };

  // 把畫面上的值收回 cfg（換語言、新增／刪除段落前都要先收，不然打的字會不見）
  const collect = () => {
    const L = {};
    for (const [k] of ABOUT_FIELDS) {
      const v = $('#ab-' + k)?.value.trim() ?? '';
      if (v) L[k] = v;
    }
    const secs = [...document.querySelectorAll('.about-sec')].map((el) => ({
      icon: el.querySelector('.ab-icon').value,
      title: el.querySelector('.ab-title').value.trim(),
      body: el.querySelector('.ab-body').value.trim(),
    }));
    if (secs.length) L.sections = secs;
    cfg[lang] = L;
    const co = {};
    for (const [k] of ABOUT_COMPANY) {
      const v = $('#abc-' + k)?.value.trim() ?? '';
      if (v) co[k] = v;
    }
    cfg.company = co;
  };

  const secs = () => (Array.isArray(cfg[lang]?.sections) ? cfg[lang].sections : []);
  const setSecs = (list) => {
    cfg[lang] = { ...(cfg[lang] ?? {}), sections: list };
    if (!list.length) delete cfg[lang].sections;
  };

  const bind = () => {
    document.querySelectorAll('[data-ab-lang]').forEach((b) => (b.onclick = () => { collect(); lang = b.dataset.abLang; render(); }));
    $('#ab-add').onclick = () => {
      collect();
      const list = secs();
      if (list.length >= 8) { toast('最多 8 段', true); return; }
      setSecs([...list, { icon: 'star', title: '', body: '' }]);
      render();
    };
    document.querySelectorAll('[data-ab-del]').forEach((b) => (b.onclick = () => {
      collect();
      const list = secs();
      list.splice(Number(b.dataset.abDel), 1);
      setSecs(list);
      render();
    }));
    const move = (i, d) => {
      collect();
      const list = secs();
      const j = i + d;
      if (j < 0 || j >= list.length) return;
      [list[i], list[j]] = [list[j], list[i]];
      setSecs(list);
      render();
    };
    document.querySelectorAll('[data-ab-up]').forEach((b) => (b.onclick = () => move(Number(b.dataset.abUp), -1)));
    document.querySelectorAll('[data-ab-down]').forEach((b) => (b.onclick = () => move(Number(b.dataset.abDown), 1)));
    $('#ab-save').onclick = async () => {
      collect();
      // 段落裡標題和內容都空白的不存
      for (const [k] of ABOUT_LANGS) {
        const L = cfg[k];
        if (L && Array.isArray(L.sections)) {
          L.sections = L.sections.filter((s) => s.title || s.body);
          if (!L.sections.length) delete L.sections;
        }
      }
      const { error } = await db.from('app_config').update({ value: cfg }).eq('key', 'about');
      if (error) { toast('儲存失敗：' + (error.message || error), true); return; }
      toast('已儲存，App 大約 1 分鐘內會換上');
      render();
    };
  };

  render();
}
