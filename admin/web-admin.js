// =====================================================================
// 網頁版（WQW 網站，同事的畫面）要的兩個後台頁（負責人 2026-11-30「全部接」）
//   webfeature：網頁精選賽事——賽事區上面兩排「精選推薦（最多 3 場）」「優質認證（最多 4 場）」，其他排在「一般」
//   partners：合作夥伴／贊助商——網頁「Đối tác」、贊助商名人堂（6 個等級）、各頁下方跑馬燈
// 這個檔案在 admin.js 前面載入，用到的 $、db、run、toast、esc、fmt、page 都在 admin.js（執行時才用）
// =====================================================================

const WEB_FEATURE_CAP = { promoted: 3, trusted: 4 };
const vnLocal = (iso) => (iso ? new Date(Date.parse(iso) + 7 * 3600e3).toISOString().slice(0, 16) : '');
const fromVnLocal = (v) => (v ? new Date(`${v}:00+07:00`).toISOString() : null);
const activeUntil = (iso) => !!iso && Date.parse(iso) > Date.now();

async function webfeature() {
  const list = await run(db.from('tournaments')
    .select('id,name,status,starts_at,promoted_until,trusted_until,venue:venues(name)')
    .in('status', ['registration', 'in_progress'])
    .order('starts_at', { ascending: true }).limit(200));
  const nPromoted = list.filter((t) => activeUntil(t.promoted_until)).length;
  const nTrusted = list.filter((t) => activeUntil(t.trusted_until)).length;
  const tierOf = (t) => (activeUntil(t.promoted_until) ? 'promoted' : activeUntil(t.trusted_until) ? 'trusted' : 'normal');
  const label = { promoted: '⭐ 精選推薦', trusted: '🏅 優質認證', normal: '一般' };
  const defaultUntil = (t) => vnLocal(t.starts_at ? new Date(Date.parse(t.starts_at) + 3 * 864e5).toISOString() : new Date(Date.now() + 14 * 864e5).toISOString());

  page().innerHTML = `<h1>網頁精選賽事</h1>
    <p class="hint">網站「Giải đấu」和首頁的賽事分三排：最上面「GIẢI ĐẤU NỔI BẬT（精選推薦）」最多 ${WEB_FEATURE_CAP.promoted} 場、
      第二排「GIẢI ĐẤU UY TÍN（優質認證）」最多 ${WEB_FEATURE_CAP.trusted} 場，其他都在「一般」。空位會顯示「SẮP RA MẮT」。
      到期後自動回到「一般」（預設到比賽開始後 3 天）。只列報名中、比賽中的賽事；每次修改都留紀錄。
      <br>目前：精選推薦 ${nPromoted} / ${WEB_FEATURE_CAP.promoted}、優質認證 ${nTrusted} / ${WEB_FEATURE_CAP.trusted}</p>
    <table><tr><th>賽事</th><th>開始（越南時間）</th><th>目前在哪一排</th><th>放到</th><th>到期（越南時間）</th><th></th></tr>
      ${list.map((t) => {
        const tier = tierOf(t);
        const until = tier === 'promoted' ? t.promoted_until : tier === 'trusted' ? t.trusted_until : null;
        return `<tr>
          <td>${esc(t.name)}<br><span class="muted">${esc(t.venue?.name ?? '')} · ${t.status === 'in_progress' ? '比賽中' : '報名中'}</span></td>
          <td>${esc(vnLocal(t.starts_at).replace('T', ' '))}</td>
          <td>${label[tier]}${until ? `<br><span class="muted">到 ${esc(vnLocal(until).replace('T', ' '))}</span>` : ''}</td>
          <td><select data-tier="${t.id}">${Object.entries(label).map(([k, v]) => `<option value="${k}" ${k === tier ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
          <td><input type="datetime-local" data-until="${t.id}" value="${esc(vnLocal(until) || defaultUntil(t))}"></td>
          <td><button class="btn small" data-save="${t.id}">儲存</button></td>
        </tr>`;
      }).join('') || '<tr><td colspan="6" class="muted">沒有報名中或比賽中的賽事</td></tr>'}
    </table>`;

  page().querySelectorAll('[data-save]').forEach((b) => (b.onclick = async () => {
    const id = b.dataset.save;
    const t = list.find((x) => x.id === id);
    const tier = page().querySelector(`[data-tier="${id}"]`).value;
    const until = fromVnLocal(page().querySelector(`[data-until="${id}"]`).value);
    if (tier !== 'normal' && (!until || Date.parse(until) <= Date.now())) { toast('到期時間要在現在之後', true); return; }
    if (tier !== 'normal' && tierOf(t) !== tier) {
      const n = tier === 'promoted' ? nPromoted : nTrusted;
      if (n >= WEB_FEATURE_CAP[tier] && !confirm(`${label[tier]} 已經有 ${n} 場（網頁只排得下 ${WEB_FEATURE_CAP[tier]} 場，多的會擠在同一排）。還是要放嗎？`)) return;
    }
    await run(db.rpc('admin_set_tournament_feature', {
      p_tournament: id,
      p_promoted_until: tier === 'promoted' ? until : null,
      p_trusted_until: tier === 'trusted' ? until : null,
    }), '已更新');
    webfeature();
  }));
}

// ---------------------------------------------------------------------
// 合作夥伴／贊助商
// ---------------------------------------------------------------------
const PARTNER_TIERS = ['冠名贊助商 Title', '鑽石贊助商 Diamond', '黃金贊助商 Gold', '白銀贊助商 Silver', '官方合作夥伴 Official Partner', '待確認品牌'];
const PARTNER_IMAGES = [['logo_url', 'Logo（建議正方形或橫式透明 PNG）'], ['cover_url', '卡片封面（Đối tác 頁的卡片）'], ['banner_url', '橫幅（點進去的大圖）'], ['portrait_url', '代表人照片（名人堂卡片）']];

async function partners() {
  const list = await run(db.from('partners').select('*').order('tier').order('sort_order').order('name'));
  const img = (u) => (u ? `<img src="${esc(u)}" alt="" style="width:64px;height:64px;object-fit:contain;background:#222;border-radius:6px">` : '<span class="muted">—</span>');
  page().innerHTML = `<h1>合作夥伴</h1>
    <p class="hint">網站「Đối tác」頁、贊助商名人堂（${PARTNER_TIERS.length} 個等級）、每一頁下方的跑馬燈都讀這裡。
      勾「公開」才會出現在網站；勾「跑馬燈」才會出現在下方的跑馬燈。圖片 3 MB 以內（PNG、JPG、WebP）。</p>
    <div class="actions"><button class="btn gold inline" id="pt-new">＋ 新增合作夥伴</button></div>
    <table><tr><th>Logo</th><th>名稱</th><th>等級</th><th>排序</th><th>公開</th><th>跑馬燈</th><th></th></tr>
      ${list.map((p) => `<tr style="${p.published ? '' : 'opacity:.55'}">
        <td>${img(p.logo_url)}</td>
        <td>${esc(p.name)}<br><span class="muted">${esc([p.industry, p.country].filter(Boolean).join(' · '))}</span></td>
        <td>${esc(PARTNER_TIERS[p.tier] ?? p.tier)}</td>
        <td>${p.sort_order}</td>
        <td>${p.published ? '✅' : '草稿'}</td>
        <td>${p.marquee ? '✅' : '—'}</td>
        <td><button class="btn small" data-edit="${p.id}">編輯</button></td>
      </tr>`).join('') || '<tr><td colspan="7" class="muted">還沒有合作夥伴</td></tr>'}
    </table>
    <div id="pt-form"></div>`;
  $('#pt-new').onclick = () => partnerForm({});
  page().querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => partnerForm(list.find((p) => p.id === b.dataset.edit))));
}

function partnerForm(p) {
  const box = $('#pt-form');
  const text = (k, label, type = 'text', extra = '') =>
    `<label>${label}<input id="pt-${k}" type="${type}" value="${esc(p[k] ?? '')}" ${extra}></label>`;
  box.innerHTML = `<h2>${p.id ? '編輯：' + esc(p.name) : '新增合作夥伴'}</h2>
    <div class="form">
      ${text('name', '名稱（必填）', 'text', 'maxlength="80" required')}
      <label>等級<select id="pt-tier">${PARTNER_TIERS.map((t, i) => `<option value="${i}" ${i === (p.tier ?? 5) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      ${text('sort_order', '排序（數字小的在前）', 'number')}
      ${text('industry', '領域（例如 球桿、球檯、媒體）', 'text', 'maxlength="120"')}
      ${text('country', '國家', 'text', 'maxlength="80"')}
      <label>介紹<textarea id="pt-description" rows="4" maxlength="3000">${esc(p.description ?? '')}</textarea></label>
      ${text('website', '官方網站（https://…）', 'url')}
      ${text('social_url', 'Facebook／社群（https://…）', 'url')}
      ${text('contact', '聯絡方式（公開顯示）', 'text', 'maxlength="300"')}
      ${text('person', '代表人姓名（名人堂卡片）', 'text', 'maxlength="80"')}
      ${text('role', '代表人職稱', 'text', 'maxlength="80"')}
      <label>卡片顏色（空白 = 等級的顏色）<input id="pt-color" type="text" placeholder="#efc568" value="${esc(p.color ?? '')}"></label>
      ${PARTNER_IMAGES.map(([k, label]) => `<label>${label}${p[k] ? `<br><img src="${esc(p[k])}" alt="" style="max-width:160px;max-height:90px;background:#222;border-radius:6px"> <label style="display:inline"><input type="checkbox" id="pt-${k}-clear"> 拿掉</label>` : ''}
        <input id="pt-${k}-file" type="file" accept="image/png,image/jpeg,image/webp"></label>`).join('')}
      <label><input type="checkbox" id="pt-published" ${p.published ? 'checked' : ''}> 公開（出現在網站）</label>
      <label><input type="checkbox" id="pt-marquee" ${p.marquee ?? true ? 'checked' : ''}> 出現在下方跑馬燈</label>
      <div class="actions">
        <button class="btn gold inline" id="pt-save">儲存</button>
        ${p.id ? '<button class="btn small" id="pt-del">刪除</button>' : ''}
        <button class="btn small" id="pt-cancel">取消</button>
      </div>
    </div>`;
  box.scrollIntoView({ behavior: 'smooth' });
  $('#pt-cancel').onclick = () => { box.innerHTML = ''; };
  if (p.id) {
    $('#pt-del').onclick = async () => {
      if (!confirm(`確定刪除「${p.name}」？網站上會馬上消失，不能復原。`)) return;
      await run(db.from('partners').delete().eq('id', p.id), '已刪除');
      partners();
    };
  }
  $('#pt-save').onclick = async () => {
    const v = (k) => $('#pt-' + k).value.trim();
    const row = {
      name: v('name'),
      tier: Number(v('tier')),
      sort_order: Number(v('sort_order') || 0),
      industry: v('industry') || null,
      country: v('country') || null,
      description: v('description') || null,
      website: v('website') || null,
      social_url: v('social_url') || null,
      contact: v('contact') || null,
      person: v('person') || null,
      role: v('role') || null,
      color: v('color') || null,
      published: $('#pt-published').checked,
      marquee: $('#pt-marquee').checked,
    };
    if (!row.name) { toast('請填名稱', true); return; }
    for (const k of ['website', 'social_url']) if (row[k] && !/^https:\/\//.test(row[k])) { toast('網址要用 https:// 開頭', true); return; }
    if (row.color && !/^#[0-9a-fA-F]{6}$/.test(row.color)) { toast('顏色格式：#efc568', true); return; }
    for (const [k] of PARTNER_IMAGES) {
      const file = $(`#pt-${k}-file`).files[0];
      if (file) {
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 3145728) { toast('圖片要 PNG／JPG／WebP、3 MB 以內', true); return; }
        const path = `${crypto.randomUUID()}.${file.type.split('/')[1].replace('jpeg', 'jpg')}`;
        await run(db.storage.from('partners').upload(path, file, { contentType: file.type }));
        row[k] = db.storage.from('partners').getPublicUrl(path).data.publicUrl;
      } else if ($(`#pt-${k}-clear`)?.checked) {
        row[k] = null;
      }
    }
    if (p.id) await run(db.from('partners').update(row).eq('id', p.id).select('id').single(), '已儲存');
    else await run(db.from('partners').insert(row).select('id').single(), '已新增');
    partners();
  };
}

// ---------------------------------------------------------------------
// 網頁廣告（負責人 2026-11-30：「這是網頁版的，後台要放在網頁版，不是放在 App」）
// 網站每一頁最上面的大橫幅（同事的共用影片橫幅）。存在同一張 ads 表（slot = web_banner），App 不會讀到。
// 檔案放 Storage web-media（不是 ads）：瀏覽器的擋廣告外掛會擋網址裡有 /ads/ 的圖片、影片
// 沒有上架的廣告時，網站照樣放原本的 WQW 影片。
// ---------------------------------------------------------------------
const WEB_AD_PAGES = { arena: 'Giải đấu 賽事（首頁也會出現）', ranking: 'Xếp hạng 排行榜', news: 'Tin tức 新聞', partners: 'Đối tác 合作夥伴', products: 'Sản phẩm 商品', builder: 'Tổ chức giải 建立比賽', popup: 'Mở đầu 開場彈出廣告（打開網站時跳出）' };
const WEB_AD_VIDEO_MB = 15, WEB_AD_VIDEO_SEC = 60, WEB_AD_IMG_MB = 2;

async function webads() {
  const [list, stats] = await Promise.all([
    // 一律走伺服器函式：擋廣告外掛會擋網址像 /rest/v1/ads?… 的請求
    run(db.rpc('admin_web_banners')),
    run(db.rpc('ad_stats')),
  ]);
  const st = Object.fromEntries(stats.map((s) => [s.ad_id, s]));
  const live = list.filter((a) => a.active && (!a.starts_at || Date.parse(a.starts_at) <= Date.now()) && (!a.ends_at || Date.parse(a.ends_at) > Date.now())).length;
  const pages = (a) => (a.web_pages?.length ? a.web_pages.map((p) => (p === 'popup' ? '<span class="pill warn">開場彈出</span>' : esc((WEB_AD_PAGES[p] ?? p).split(' ')[0]))).join('、') : '每一頁');
  page().innerHTML = `<h1>網頁廣告</h1>
    <div class="form" style="display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:16px;align-items:start">
      <div>
        <b>網站每一頁最上面的大橫幅</b> ${live ? `<span class="pill ok">上架中 ${live} 則</span>` : '<span class="pill">沒有廣告（網站放原本的 WQW 影片）</span>'}
        <div class="hint">尺寸：建議 1920×1080（16:9，和網站原本的影片一樣）；電腦上會裁掉上下一點，重點放中間，手機上整張縮小顯示。</div>
        <div class="hint">影片：MP4、${WEB_AD_VIDEO_MB} MB、${WEB_AD_VIDEO_SEC} 秒以內，自動靜音播放（右下角可以開聲音），圖片當封面。</div>
        <div class="hint">放好幾則：輪流播放，影片播完、圖片 8 秒換下一則；可以選放在哪幾頁，換頁時跟著換。</div>
        <div class="hint">點了在新分頁開你填的網址（只能 https://）。新上架、下架的廣告 10 分鐘內換上。</div>
        <div class="hint"><b>開場彈出廣告</b>：勾「開場彈出廣告」就不是橫幅，而是打開網站時在畫面中間跳出（每人每天最多一次，可以關掉；比賽中、付款頁不跳）。建議直式 1080×1350（4:5）或正方形 1080×1080，影片一樣可以放。只勾這一個就不會出現在各頁橫幅。</div>
        <div class="hint">這裡只管網站；App 裡的廣告在左邊「App → App 廣告」。</div>
      </div>
      <a href="ad-slots/web_banner.jpg" target="_blank" rel="noopener"><img src="ad-slots/web_banner.jpg" alt="網頁版橫幅的位置" style="width:100%;border-radius:8px;border:1px solid var(--line)"></a>
    </div>

    <h2>已上傳的網頁廣告</h2>
    <table><tr><th>圖片</th><th>放在</th><th>期間</th><th>曝光／點擊</th><th>狀態</th><th></th></tr>
      ${list.map((a) => `<tr><td><img class="thumb" src="${esc(a.image_url)}" alt=""></td>
        <td>${pages(a)}${a.video_url ? ` <span class="pill warn">影片 ${a.video_seconds ?? '?'} 秒</span>` : ''}
          ${a.link && /^https:\/\//.test(a.link) ? `<div class="hint"><a href="${esc(a.link)}" target="_blank" rel="noopener noreferrer">連結</a></div>` : ''}</td>
        <td class="hint">${fmt(a.starts_at)}<br>到 ${fmt(a.ends_at)}</td>
        <td>${st[a.id]?.impressions ?? 0} ／ ${st[a.id]?.clicks ?? 0}<div class="hint">只算有登入的人</div></td>
        <td>${a.active ? '<span class="pill ok">上架</span>' : '<span class="pill">下架</span>'}</td>
        <td><div class="actions"><button class="btn small" data-toggle="${a.id}" data-on="${a.active}">${a.active ? '下架' : '上架'}</button>
          <button class="btn small danger" data-del="${a.id}">刪除</button></div></td></tr>`).join('') ||
        '<tr><td colspan="6" class="muted">還沒有網頁廣告</td></tr>'}
    </table>

    <h2>新增網頁廣告</h2>
    <div class="form">
      <div><label>圖片（建議 1920×1080，${WEB_AD_IMG_MB} MB 以內；有影片時當封面）</label><input id="wa-img" type="file" accept="image/png,image/jpeg,image/webp"></div>
      <div><label>影片（選填；MP4，${WEB_AD_VIDEO_MB} MB、${WEB_AD_VIDEO_SEC} 秒以內）</label><input id="wa-video" type="file" accept="video/mp4"></div>
      <div><label>點了要開的網址（可以空白）</label><input id="wa-link" placeholder="https://…"></div>
      <div class="row">
        <div><label>開始時間（空白 = 馬上）</label><input id="wa-start" type="datetime-local"></div>
        <div><label>結束時間（空白 = 不結束）</label><input id="wa-end" type="datetime-local"></div>
      </div>
      <div><label>放在網站的哪幾頁（都不勾 = 每一頁的橫幅；開場彈出要勾才會有）</label>
        <div class="row">${Object.entries(WEB_AD_PAGES).map(([k, v]) => `<label class="switch"><input type="checkbox" class="wa-page" value="${k}"><span style="color:var(--text)">${esc(v)}</span></label>`).join('')}</div></div>
      <div><button class="btn gold inline" id="wa-save">上傳並上架</button></div>
    </div>`;

  page().querySelectorAll('[data-toggle]').forEach((b) => (b.onclick = async () => {
    await run(db.rpc('admin_web_banner_set', { p_id: b.dataset.toggle, p_active: b.dataset.on !== 'true' }), '已更新');
    webads();
  }));
  page().querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => {
    if (!confirm('確定刪除這則網頁廣告？曝光和點擊紀錄也會一起刪除。')) return;
    const files = await run(db.rpc('admin_web_banner_delete', { p_id: b.dataset.del }), '已刪除');
    // 檔案一起從 Storage 刪掉（只刪 web-media 裡的）
    const base = db.storage.from('web-media').getPublicUrl('').data.publicUrl;
    const paths = [files?.image_url, files?.video_url].filter((u) => u && u.startsWith(base)).map((u) => u.slice(base.length));
    if (paths.length) await db.storage.from('web-media').remove(paths);
    webads();
  }));
  $('#wa-save').onclick = async () => {
    const file = $('#wa-img').files[0];
    if (!file) return toast('請選擇圖片', true);
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return toast('圖片要 PNG／JPG／WebP', true);
    if (file.size > WEB_AD_IMG_MB * 1024 * 1024) return toast('圖片超過 ' + WEB_AD_IMG_MB + ' MB', true);
    const link = $('#wa-link').value.trim();
    if (link && !/^https:\/\/\S+$/.test(link)) return toast('網址要 https:// 開頭', true);
    const video = $('#wa-video').files[0];
    let seconds = null;
    if (video) {
      if (video.type !== 'video/mp4') return toast('影片要是 MP4', true);
      if (video.size > WEB_AD_VIDEO_MB * 1024 * 1024) return toast('影片超過 ' + WEB_AD_VIDEO_MB + ' MB', true);
      seconds = await videoSeconds(video);
      if (seconds === null) return toast('讀不到影片長度，請換一個 MP4（H.264）檔', true);
      if (seconds > WEB_AD_VIDEO_SEC) return toast('影片超過 ' + WEB_AD_VIDEO_SEC + ' 秒（現在 ' + seconds + ' 秒）', true);
      seconds = Math.max(1, seconds);
    }
    const btn = $('#wa-save'); btn.disabled = true;
    try {
      const ext = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1];
      const path = crypto.randomUUID() + '.' + ext;
      await run(db.storage.from('web-media').upload(path, file, { contentType: file.type }));
      const url = db.storage.from('web-media').getPublicUrl(path).data.publicUrl;
      let videoUrl = null;
      if (video) {
        const vpath = crypto.randomUUID() + '/video.mp4';
        await run(db.storage.from('web-media').upload(vpath, video, { contentType: 'video/mp4' }));
        videoUrl = db.storage.from('web-media').getPublicUrl(vpath).data.publicUrl;
      }
      const pagesChecked = [...document.querySelectorAll('.wa-page:checked')].map((c) => c.value);
      await run(db.rpc('admin_web_banner_add', {
        p_image: url,
        p_video: videoUrl,
        p_seconds: seconds,
        p_link: link || null,
        p_pages: pagesChecked.length ? pagesChecked : null,
        p_starts: $('#wa-start').value ? new Date($('#wa-start').value).toISOString() : null,
        p_ends: $('#wa-end').value ? new Date($('#wa-end').value).toISOString() : null,
      }), '已上架');
      webads();
    } finally { btn.disabled = false; }
  };
}
