// =====================================================================
// 新聞（網頁版「新聞」區，負責人 2026-11-29）
// 內容由 Edge Function「social」每 15 分鐘從 Facebook 粉絲專頁 Sniper Media、YouTube 頻道 SNIPER MEDIA TV 自動同步，
// 這裡只能改：分類、置頂、隱藏（資料庫只開放這三個欄位給營運、超級管理員，內容改不了）。
// 這個檔案在 admin.js 前面載入，用到的 $、db、run、toast、esc、fmt、page 都在 admin.js（執行時才用）
// =====================================================================

const NEWS_CAT = { sniper: 'SNIPER NEWS', domestic: '國內撞球', international: '國際撞球' };
const NEWS_SRC = { facebook: 'Facebook', youtube: 'YouTube' };

async function news() {
  const qs = new URLSearchParams(location.hash.split('?')[1]);
  const src = qs.get('src') ?? 'all';
  const cat = qs.get('cat') ?? 'all';
  const vis = qs.get('vis') ?? 'all'; // all / shown / hidden / pinned

  let q = db.from('news_posts')
    .select('id,source,external_id,title,body,image_url,url,published_at,category,hidden,pinned,fetched_at')
    .order('pinned', { ascending: false }).order('published_at', { ascending: false }).limit(300);
  if (src !== 'all') q = q.eq('source', src);
  if (cat !== 'all') q = q.eq('category', cat);
  if (vis === 'shown') q = q.eq('hidden', false);
  if (vis === 'hidden') q = q.eq('hidden', true);
  if (vis === 'pinned') q = q.eq('pinned', true);
  const [list, cfgRow] = await Promise.all([
    run(q),
    run(db.from('app_config').select('value').eq('key', 'social').maybeSingle()),
  ]);
  const cfg = cfgRow?.value ?? {};
  const last = list.reduce((m, p) => (p.fetched_at > m ? p.fetched_at : m), '');

  const link = (k, v, label) => {
    const n = new URLSearchParams({ src, cat, vis });
    n.set(k, v);
    const on = { src, cat, vis }[k] === v;
    return `<a class="btn small ${on ? 'gold inline' : ''}" href="#/news?${n}">${label}</a>`;
  };
  const thumb = (p) => (p.image_url && /^https:\/\//.test(p.image_url)
    ? `<img src="${esc(p.image_url)}" alt="" loading="lazy" referrerpolicy="no-referrer" style="width:112px;height:63px;object-fit:cover;border-radius:6px;display:block;background:#222">`
    : '<span class="muted">（沒有圖）</span>');

  page().innerHTML = `<h1>新聞</h1>
    <p class="hint">網站「新聞」區的內容，每 15 分鐘自動從
      <a href="https://www.facebook.com/snipermedia.vn/" target="_blank" rel="noopener">Facebook 粉絲專頁 Sniper Media</a> 和
      <a href="https://www.youtube.com/@SniperPoolTV" target="_blank" rel="noopener">YouTube 頻道 SNIPER MEDIA TV</a> 抓新的。
      內容要改請到 Facebook／YouTube 改；每個分類<b>置頂的前 3 則</b>會出現在網站最上面的三格精選（TIN HOT／TIN NHIỀU NGƯỜI QUAN TÂM／TIN ĐƯỢC TÌM KIẾM NHIỀU）；這裡只能改分類、置頂、隱藏（隱藏的網站上看不到，之後同步也不會再跑出來）。
      ${last ? `<br>最近一次同步：${fmt(last)}` : ''}</p>

    <div class="actions">${link('src', 'all', '全部來源')}${link('src', 'facebook', 'Facebook')}${link('src', 'youtube', 'YouTube')}</div>
    <div class="actions">${link('cat', 'all', '全部分類')}${Object.entries(NEWS_CAT).map(([k, v]) => link('cat', k, v)).join('')}</div>
    <div class="actions">${link('vis', 'all', '全部')}${link('vis', 'shown', '顯示中')}${link('vis', 'pinned', '置頂')}${link('vis', 'hidden', '已隱藏')}</div>

    <table><tr><th>圖</th><th>來源／時間</th><th>標題</th><th>分類</th><th>置頂</th><th>網站上</th></tr>
      ${list.map((p) => `<tr style="${p.hidden ? 'opacity:.5' : ''}">
        <td>${thumb(p)}</td>
        <td>${NEWS_SRC[p.source] ?? esc(p.source)}<br><span class="muted">${fmt(p.published_at)}</span></td>
        <td style="max-width:420px">${p.pinned ? '📌 ' : ''}<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc((p.title || p.body || '（沒有標題）').slice(0, 140))}</a></td>
        <td><select style="min-width:9em" data-cat="${p.id}">${Object.entries(NEWS_CAT).map(([k, v]) =>
          `<option value="${k}" ${k === p.category ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
        <td><button class="btn small ${p.pinned ? 'gold inline' : ''}" style="white-space:nowrap" data-pin="${p.id}" data-v="${p.pinned ? 0 : 1}">${p.pinned ? '取消置頂' : '置頂'}</button></td>
        <td><button class="btn small" style="white-space:nowrap" data-hide="${p.id}" data-v="${p.hidden ? 0 : 1}">${p.hidden ? '恢復顯示' : '隱藏'}</button></td>
      </tr>`).join('') || '<tr><td colspan="6" class="muted">沒有新聞</td></tr>'}
    </table>

    <h2>新抓到的新聞預設分類</h2>
    <div class="actions">
      <select id="news-default">${Object.entries(NEWS_CAT).map(([k, v]) =>
        `<option value="${k}" ${k === (cfg.default_category ?? 'sniper') ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <button class="btn small" id="news-default-save">儲存</button>
    </div>
    <p class="hint">只影響之後新抓到的，已經有的不會改。</p>`;

  const upd = async (id, patch, ok) => {
    await run(db.from('news_posts').update(patch).eq('id', Number(id)).select('id').single(), ok);
    news();
  };
  page().querySelectorAll('[data-cat]').forEach((s) => (s.onchange = () => upd(s.dataset.cat, { category: s.value }, '分類已更新')));
  page().querySelectorAll('[data-pin]').forEach((b) => (b.onclick = () => upd(b.dataset.pin, { pinned: b.dataset.v === '1' }, b.dataset.v === '1' ? '已置頂' : '已取消置頂')));
  page().querySelectorAll('[data-hide]').forEach((b) => (b.onclick = () => {
    const hide = b.dataset.v === '1';
    if (hide && !confirm('隱藏這則新聞？網站上會看不到（可以再恢復）。')) return;
    upd(b.dataset.hide, { hidden: hide }, hide ? '已隱藏' : '已恢復顯示');
  }));
  $('#news-default-save').onclick = async () => {
    await run(db.from('app_config').update({ value: { ...cfg, default_category: $('#news-default').value } }).eq('key', 'social').select('key').single(), '已儲存');
    news();
  };
}
