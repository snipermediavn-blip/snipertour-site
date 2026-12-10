// =====================================================================
// 節慶（Festival Management Center，CLAUDE.md 第 4.E 節）
// 營運、超級管理員：新增／編輯（存草稿）→ 發布（存一版快照，App 才看得到）→ 停用／回滾
// 緊急關閉：app_config.festival.enabled = false（所有人馬上回到原本的樣子）
// 這個檔案在 admin.js 前面載入，用到的 $、db、run、toast、esc、page 都在 admin.js（執行時才用）
// =====================================================================

// 每個時機的預設音效（和 App lib/core/festival/festival.dart sfxSource 一樣；檔案在 festival-sfx/）
const FEST_SFX = [
  ['tap', '點活動卡'],
  ['reveal', '活動卡出現（開 App 一次）'],
  ['cameo', '角色飛過畫面'],
];
const festSfxDefault = (kind, scene) => ({
  tap: 'tap',
  reveal: { christmas: 'xmas_bells', new_year: 'firework', tet: 'firecracker' }[scene] || 'shimmer',
  cameo: scene === 'christmas' ? 'sleigh' : null,
}[kind]);
const FEST_SFX_NAMES = { tap: '金色「叮」', shimmer: '金色閃光聲', xmas_bells: '聖誕手搖鈴', sleigh: '雪橇鈴', firework: '煙火', firecracker: '鞭炮' };

const FEST_SCENES = {
  christmas: '聖誕冰雪', tet: '越南新年 Tết', new_year: '跨年', mid_autumn: '中秋',
  halloween: '萬聖節', national_day: '國慶', anniversary: 'WQW 週年', flowers: '花（情人節、婦女節、教師節）', generic: '一般（只換顏色＋金色光點）',
};
const FEST_DEFAULT_COLORS = {
  christmas: ['#E8EEF7', '#D9B77A', '#9CC7FF', '#0E2140'], tet: ['#FFD36B', '#C8102E', '#FFB547', '#3A0A0C'],
  new_year: ['#F1D58A', '#C9D3E0', '#FFE3A3', '#0A1230'], mid_autumn: ['#FFD98A', '#C9A45C', '#FFE7B0', '#241238'],
  halloween: ['#FF8A2B', '#8E5BD8', '#FFA24D', '#160C24'], national_day: ['#FFD34D', '#DA251D', '#FFC24A', '#3A0807'],
  anniversary: ['#E9C77B', '#F5E6C4', '#FFE2A0', '#0B0B0B'], flowers: ['#FF8FB1', '#F3C77A', '#FFC2D4', '#3A0F24'], generic: ['#F3D892', '#C9A45C', '#FFE2A0', '#143625'],
};
const FEST_STATUS = { draft: ['草稿', ''], published: ['上線中', 'ok'], disabled: ['已停用', 'warn'] };
const FEST_ZODIAC = { rat: '鼠 Tý', buffalo: '牛 Sửu', tiger: '虎 Dần', cat: '貓 Mão', dragon: '龍 Thìn', snake: '蛇 Tỵ',
  horse: '馬 Ngọ', goat: '羊 Mùi', monkey: '猴 Thân', rooster: '雞 Dậu', dog: '狗 Tuất', pig: '豬 Hợi' };

// 越南時間（GMT+7）的 datetime-local 字串 ↔ ISO
const festVnLocal = (iso) => (iso ? new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString().slice(0, 16) : '');
const festFromVnLocal = (v) => (v ? new Date(v + ':00+07:00').toISOString() : null);
const vnText = (iso) => (iso ? festVnLocal(iso).replace('T', ' ') : '');
// 期間用「開始日期」和「最後一天」選（越南時間）：開始 = 當天 0:00、結束 = 最後一天的 24:00（存成隔天 0:00）
const festDay = (iso) => (iso ? festVnLocal(iso).slice(0, 10) : '');
const festLastDay = (iso) => (iso ? festDay(new Date(new Date(iso).getTime() - 1).toISOString()) : '');
const festStartIso = (d) => (d ? new Date(d + 'T00:00:00+07:00').toISOString() : null);
const festEndIso = (d) => (d ? new Date(new Date(d + 'T00:00:00+07:00').getTime() + 86400e3).toISOString() : null);
const festDays = (a, b) => (a && b ? Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400e3) + 1 : 0);
const festRange = (startIso, endIso) => {
  const a = festDay(startIso), b = festLastDay(endIso);
  return `${a.slice(5).replace('-', '/')} – ${b.slice(5).replace('-', '/')}（${festDays(a, b)} 天）`;
};

async function festivals() {
  const [list, cfg] = await Promise.all([
    run(db.from('festivals').select('*').order('starts_at', { ascending: false })),
    run(db.from('app_config').select('value').eq('key', 'festival').maybeSingle()),
  ]);
  const enabled = cfg?.value?.enabled !== false;
  const now = Date.now();
  const year = new Date(now + 7 * 3600e3).getUTCFullYear();
  const cal = [...VnLunar.calendar(year), ...VnLunar.calendar(year + 1)]
    .filter((e) => new Date(e.end + 'T23:59:59+07:00').getTime() > now).slice(0, 14);
  page().innerHTML = `<h1>節慶</h1>
    <p class="hint">節慶場景畫在 App 的背景和首頁入口卡，<b>不影響</b>等級、積分、排名。存檔只是草稿，按「發布」App 才看得到；之後再改也要重新發布。時間一律越南時間（GMT+7）。</p>
    <div class="card ${enabled ? '' : 'alert'}" style="margin:12px 0">
      <b>緊急開關：</b>${enabled ? '<span class="pill ok">節慶正常顯示</span>' : '<span class="pill warn">已關閉全部節慶</span>'}
      <button class="btn small ${enabled ? 'danger' : 'gold'}" id="f-kill">${enabled ? '緊急關閉全部節慶' : '恢復節慶'}</button>
      <div class="hint">關閉後所有人的 App 回到原本的樣子（下次打開或回到 App 時生效）；節慶設定都保留。</div>
    </div>
    <h2>已建立的節慶</h2>
    <table><tr><th>節慶</th><th>場景</th><th>期間（越南時間）</th><th>狀態</th><th></th></tr>
      ${list.map((f) => {
        const live = f.status === 'published' && new Date(f.starts_at).getTime() <= now && new Date(f.ends_at).getTime() > now;
        const dirty = f.published_at && new Date(f.updated_at).getTime() > new Date(f.published_at).getTime() + 1000;
        return `<tr><td><b>${esc(f.name?.zh || f.name?.vi)}</b><div class="hint">${esc(f.code)} · 優先 ${f.priority}</div></td>
          <td>${esc(FEST_SCENES[f.scene] ?? f.scene)}</td>
          <td>${festRange(f.starts_at, f.ends_at)}<div class="hint">${festDay(f.starts_at).slice(0, 4)}</div></td>
          <td><span class="pill ${FEST_STATUS[f.status][1]}">${FEST_STATUS[f.status][0]}${f.published_version ? ' v' + f.published_version : ''}</span>
            ${live ? '<span class="pill ok">現在顯示中</span>' : ''}${dirty ? '<div class="hint">有還沒發布的修改</div>' : ''}</td>
          <td><div class="actions"><button class="btn small" data-edit="${f.id}">編輯</button>
            <button class="btn small gold" data-pub="${f.id}">發布</button>
            ${f.status === 'published' ? `<button class="btn small" data-off="${f.id}">停用</button>` : ''}
            ${f.status === 'disabled' ? `<button class="btn small" data-on="${f.id}">重新啟用</button>` : ''}
            <button class="btn small" data-stats="${f.id}">數據</button>
            ${f.status !== 'published' ? `<button class="btn small danger" data-del="${f.id}">刪除</button>` : ''}</div></td></tr>`;
      }).join('') || '<tr><td colspan="5" class="muted">還沒有節慶</td></tr>'}
    </table>
    <h2>越南節慶行事曆（從這裡建立）</h2>
    <p class="hint">農曆節日（Tết、雄王祭祖、中秋）每年用越南農曆（GMT+7）算出國曆日期。開始、結束日期先帶建議值，<b>直接點日期就可以改</b>，再按「建立」；建立後在編輯畫面也可以改。</p>
    <table><tr><th>節日</th><th>日期</th><th>開始</th><th>最後一天</th><th>場景</th><th></th></tr>
      ${cal.map((e, i) => `<tr><td>${esc(e.name.zh)} <span class="hint">${esc(e.name.vi)}</span>${e.lunar ? ' <span class="pill">農曆</span>' : ''}</td>
        <td>${e.date}</td><td><input type="date" data-cal-start="${i}" value="${e.start}"></td><td><input type="date" data-cal-end="${i}" value="${e.end}"></td><td>${esc(FEST_SCENES[e.scene])}</td>
        <td><button class="btn small" data-cal="${i}">建立</button></td></tr>`).join('')}
    </table>
    <p><button class="btn" id="f-new">自己新增（WQW 週年慶、大型賽事…）</button></p>
    <div id="f-editor"></div>`;

  $('#f-kill').onclick = async () => {
    if (enabled && !confirm('確定要關閉全部節慶？所有人的 App 會回到原本的樣子。')) return;
    await run(db.from('app_config').update({ value: { ...(cfg?.value ?? {}), enabled: !enabled } }).eq('key', 'festival'), enabled ? '已關閉全部節慶' : '已恢復');
    festivals();
  };
  const byId = Object.fromEntries(list.map((f) => [f.id, f]));
  page().querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => festivalEditor(byId[b.dataset.edit])));
  page().querySelectorAll('[data-pub]').forEach((b) => (b.onclick = async () => {
    if (!confirm('發布後 App 會看到現在的內容（在期間內就馬上出現）。確定發布？')) return;
    const v = await run(db.rpc('admin_publish_festival', { p_festival: b.dataset.pub }));
    toast('已發布 v' + v);
    festivals();
  }));
  page().querySelectorAll('[data-off]').forEach((b) => (b.onclick = async () => {
    await run(db.rpc('admin_set_festival_active', { p_festival: b.dataset.off, p_active: false }), '已停用');
    festivals();
  }));
  page().querySelectorAll('[data-on]').forEach((b) => (b.onclick = async () => {
    await run(db.rpc('admin_set_festival_active', { p_festival: b.dataset.on, p_active: true }), '已重新啟用');
    festivals();
  }));
  page().querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => {
    if (!confirm('確定刪除這個節慶？版本紀錄和數據也會一起刪除。')) return;
    await run(db.from('festivals').delete().eq('id', b.dataset.del), '已刪除');
    festivals();
  }));
  page().querySelectorAll('[data-stats]').forEach((b) => (b.onclick = () => festivalStats(byId[b.dataset.stats])));
  page().querySelectorAll('[data-cal]').forEach((b) => (b.onclick = () => {
    const e = cal[Number(b.dataset.cal)];
    const yr = e.date.slice(0, 4);
    const start = page().querySelector(`[data-cal-start="${b.dataset.cal}"]`).value || e.start;
    const end = page().querySelector(`[data-cal-end="${b.dataset.cal}"]`).value || e.end;
    if (end < start) return toast('最後一天不能比開始早', true);
    festivalEditor({
      code: `${e.code}_${yr}`, scene: e.scene, name: { vi: `${e.name.vi}${e.code === 'tet' ? '' : ' ' + yr}`, zh: `${yr} ${e.name.zh}`, en: `${e.name.en} ${yr}` },
      starts_at: festStartIso(start), ends_at: festEndIso(end),
      priority: e.scene === 'tet' ? 50 : 10,
      config: {
        density: 1, intensity: 0.8,
        ...(e.zodiac ? { zodiac: e.zodiac.code } : {}),
        ...(e.scene === 'new_year' ? { year_label: String(Number(yr) + (e.code === 'new_year_eve' ? 1 : 0)) } : {}),
        entry: { title: { vi: e.name.vi, zh: e.name.zh, en: e.name.en }, countdown_to: e.date + 'T00:00:00+07:00' },
      },
    });
  }));
  $('#f-new').onclick = () => festivalEditor({
    code: '', scene: 'anniversary', name: { vi: '', zh: '', en: '' }, priority: 20,
    starts_at: festStartIso(festDay(new Date().toISOString())), ends_at: festEndIso(festDay(new Date(Date.now() + 6 * 86400e3).toISOString())), config: { density: 1, intensity: 0.8 },
  });
}

function festivalEditor(f) {
  const c = f.config ?? {};
  const scene = f.scene;
  const col = c.colors ?? {};
  const def = FEST_DEFAULT_COLORS[scene];
  const e = c.entry ?? {};
  const el = $('#f-editor');
  el.innerHTML = `<h2>${f.id ? '編輯：' + esc(f.name?.zh || f.code) : '新增節慶'}</h2>
    <div class="form">
      <div class="row">
        <div><label>代碼（英文小寫、數字、底線）</label><input id="fe-code" value="${esc(f.code)}" placeholder="christmas_2026"></div>
        <div><label>場景</label><select id="fe-scene">${Object.entries(FEST_SCENES).map(([k, v]) => `<option value="${k}" ${k === scene ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div><label>優先（0–100，同時有兩個時高的顯示）</label><input id="fe-priority" type="number" min="0" max="100" value="${f.priority ?? 10}"></div>
      </div>
      <div class="row">
        <div><label>名稱（越南語，必填）</label><input id="fe-name-vi" value="${esc(f.name?.vi)}"></div>
        <div><label>名稱（中文）</label><input id="fe-name-zh" value="${esc(f.name?.zh)}"></div>
        <div><label>名稱（英文）</label><input id="fe-name-en" value="${esc(f.name?.en)}"></div>
      </div>
      <div class="row">
        <div><label>開始日期（當天 0:00 開始，越南時間）</label><input id="fe-start" type="date" value="${festDay(f.starts_at)}"></div>
        <div><label>最後一天（當天 24:00 結束，越南時間）</label><input id="fe-end" type="date" value="${festLastDay(f.ends_at)}"></div>
        <div><label>期間</label><div id="fe-days" class="hint" style="padding-top:10px"></div></div>
      </div>
      ${f.status === 'published' ? '<div class="hint" style="color:var(--gold)">⚠️ 這個節慶已經上線：改了日期或其他內容後要按「存檔並發布」才會生效（只按「存草稿」App 還是看到舊的）。</div>' : ''}
      <h3>顏色與特效</h3>
      <div class="row">
        ${['primary', 'secondary', 'glow', 'tint'].map((k, i) => `<div><label>${{ primary: '主色（粒子、標題）', secondary: '第二色', glow: '光暈', tint: '背景色調' }[k]}</label>
          <input id="fe-c-${k}" type="color" value="${col[k] ?? def[i]}"></div>`).join('')}
        <div><label>&nbsp;</label><button class="btn small" id="fe-reset-colors">用場景預設顏色</button></div>
      </div>
      <div class="row">
        <div><label>粒子密度 <span id="fe-d-v">${c.density ?? 1}</span>（0–2）</label><input id="fe-density" type="range" min="0" max="2" step="0.1" value="${c.density ?? 1}"></div>
        <div><label>光影強度 <span id="fe-i-v">${c.intensity ?? 0.8}</span>（0–1）</label><input id="fe-intensity" type="range" min="0" max="1" step="0.05" value="${c.intensity ?? 0.8}"></div>
      </div>
      <div><label class="switch"><input type="checkbox" id="fe-fg" ${c.foreground ? 'checked' : ''}> <span style="color:var(--text)">全版面（雪花、花瓣也飄在內容上面）</span></label>
        <div class="hint">很輕、半透明、數量是背景的六成，點擊會穿透、不擋按鈕；計分、付款頁不會出現。沒勾 = 只在內容後面。</div></div>
      <div><label class="switch"><input type="checkbox" id="fe-avatar" ${c.avatar_deco ? 'checked' : ''}> <span style="color:var(--text)">頭像戴節慶裝飾（聖誕：聖誕帽；Tết：梅花＋桃花）</span></label>
        <div class="hint">所有人的頭像（首頁、排行榜、選手頁、我的）都會戴上；節日結束自動拿掉。其他節慶目前沒有裝飾。</div></div>
      <div class="row">
        <div><label>生肖（Tết 用）</label><select id="fe-zodiac"><option value="">（不用）</option>${Object.entries(FEST_ZODIAC).map(([k, v]) => `<option value="${k}" ${c.zodiac === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div><label>年份標示（跨年用，例如 2027）</label><input id="fe-year" value="${esc(c.year_label)}" maxlength="4"></div>
      </div>
      <h3>首頁活動入口</h3>
      <div class="row">
        <div><label>標題（越南語）</label><input id="fe-t-vi" value="${esc(e.title?.vi)}"></div>
        <div><label>標題（中文）</label><input id="fe-t-zh" value="${esc(e.title?.zh)}"></div>
        <div><label>標題（英文）</label><input id="fe-t-en" value="${esc(e.title?.en)}"></div>
      </div>
      <div class="row">
        <div><label>副標（越南語）</label><input id="fe-s-vi" value="${esc(e.subtitle?.vi)}"></div>
        <div><label>副標（中文）</label><input id="fe-s-zh" value="${esc(e.subtitle?.zh)}"></div>
        <div><label>副標（英文）</label><input id="fe-s-en" value="${esc(e.subtitle?.en)}"></div>
      </div>
      <div class="row">
        <div><label>點了開（/tournaments、/tournament/比賽ID 或 https://…；空白 = 不能點）</label><input id="fe-link" value="${esc(e.link)}"></div>
        <div><label>倒數到（越南時間；空白 = 不倒數）</label><input id="fe-count" type="datetime-local" value="${festVnLocal(e.countdown_to)}"></div>
      </div>
      <h3>素材（選填）</h3>
      <div class="row">
        <div><label>登入頁大圖（這個節慶期間 App 登入／註冊頁上方換成這張；JPG／PNG／WebP，至少 1080 × 720、建議 1600 × 1067 橫式，3 MB 以內，重點放中間，上面會疊 WQW 標誌、下面疊「歡迎回來」）</label><input id="fe-login" type="file" accept="image/jpeg,image/png,image/webp">
          ${c.login_hero_url ? `<div class="hint">目前：<a href="${esc(c.login_hero_url)}" target="_blank" rel="noopener"><img src="${esc(c.login_hero_url)}" alt="" style="height:64px;vertical-align:middle;border-radius:6px"></a> <label class="switch"><input type="checkbox" id="fe-login-rm"> 拿掉</label></div>` : '<div class="hint">沒放 = 節慶期間照平常的登入頁大圖（「廣告」頁設定的那張）。</div>'}</div>
      </div>
      <div class="row">
        <div><label>入口卡背景圖（JPG／PNG／WebP，1600 × 820 以上，15 MB 以內）</label><input id="fe-bg" type="file" accept="image/jpeg,image/png,image/webp">
          ${c.background_url ? `<div class="hint">目前：<a href="${esc(c.background_url)}" target="_blank" rel="noopener">背景圖</a> <label class="switch"><input type="checkbox" id="fe-bg-rm"> 拿掉</label></div>` : ''}</div>
        <div><label>背景音樂（MP3／M4A，15 MB 以內，建議 60–120 秒可循環；iPhone 不能播 OGG）</label><input id="fe-music" type="file" accept="audio/mpeg,audio/mp4,.mp3,.m4a">
          ${c.music_url ? `<div class="hint">目前：<audio controls src="${esc(c.music_url)}" style="height:28px;vertical-align:middle"></audio> <label class="switch"><input type="checkbox" id="fe-music-rm"> 拿掉</label></div>` : ''}</div>
      </div>
      <div class="row">
        <div><label>入口卡主視覺動畫（Lottie JSON，建議用 LottieFiles 設計師的作品）</label><input id="fe-lottie" type="file" accept="application/json,.json">
          ${c.lottie_url ? `<div class="hint">目前：<a href="${esc(c.lottie_url)}" target="_blank" rel="noopener">主視覺動畫</a> <label class="switch"><input type="checkbox" id="fe-lottie-rm"> 拿掉</label></div>` : ''}
          <div class="hint">有主視覺時，App 不畫程式畫的樹、燈籠，只留色調和粒子；動畫放在卡片右邊，左邊留給文字。</div></div>
        <div><label>全版面動畫（Lottie JSON，例如專業的下雪動畫；透明背景）</label><input id="fe-overlay" type="file" accept="application/json,.json">
          ${c.overlay_lottie_url ? `<div class="hint">目前：<a href="${esc(c.overlay_lottie_url)}" target="_blank" rel="noopener">全版面動畫</a> <label class="switch"><input type="checkbox" id="fe-overlay-rm"> 拿掉</label></div>` : ''}
          <div class="hint">蓋在整個 App 上面、點擊穿透；只在 Ultra／標準畫質播，省電模式、計分、付款頁不播。</div></div>
      </div>
      <div class="row">
        <div><label>從畫面飛過的角色（Lottie JSON，例如聖誕老公公的雪橇）</label><input id="fe-cameo" type="file" accept="application/json,.json">
          ${c.cameo_lottie_url ? `<div class="hint">目前：<a href="${esc(c.cameo_lottie_url)}" target="_blank" rel="noopener">飛過的角色</a> <label class="switch"><input type="checkbox" id="fe-cameo-rm"> 拿掉</label></div>` : ''}
          <div class="hint">在首頁時從左飛到右（約 9 秒，後面拖一串金色光點），進首頁飛一次、之後每 4 分鐘一次；點擊穿透；省電模式、計分、付款頁不飛。</div></div>
      </div>
      <div><label>主視覺怎麼擺</label><select id="fe-layout">
        <option value="stage" ${c.lottie_layout !== 'corner' ? 'selected' : ''}>站在舞台上（聚光燈、光束、倒影；適合聖誕樹、獎盃、角色）</option>
        <option value="corner" ${c.lottie_layout === 'corner' ? 'selected' : ''}>從右上角垂下來（適合桃花枝、燈籠、彩帶）</option>
      </select></div>
      <div><label class="switch"><input type="checkbox" id="fe-once" ${c.lottie_loop === false ? 'checked' : ''}> <span style="color:var(--text)">主視覺動畫只播一次、停在最後一格（例如「花長出來」）</span></label></div>
      <div><label>主視覺動畫要隱藏的圖層（逗號分隔，例如設計師加的底圓、背景色塊）</label>
        <input id="fe-hide" value="${esc((c.lottie_hide ?? []).join(', '))}" placeholder="Isolation Mode 3/Group 1">
        <div id="fe-layers" class="hint">選了動畫檔後，這裡會列出它的圖層，點一下加進去（通常是很大的圓形、方形、單一顏色的那個）。</div></div>
      <div><label>動畫素材授權（有動畫一定要填：來源網址、作者、授權，例如「LottieFiles · 作者 ○○ · Lottie Simple License · 網址」）</label><input id="fe-art-license" value="${esc(c.art_license)}"></div>
      <div><label>音樂授權來源（有音樂一定要填：原創作者／授權平台、授權編號、可商用證明）</label><input id="fe-license" value="${esc(c.music_license)}" placeholder="例：原創 by ○○○，2026-11 買斷；或 Artlist license #…"></div>
      <div class="hint">只能用原創或有商業授權的音樂，不能用知名歌曲。App 預設音樂是關的，使用者在「設定 → 音樂與音效」打開才會播，而且只在首頁播。</div>
      <h3>音效</h3>
      <div class="hint">每個時機可以自己選：場景預設、任何一個 App 內建音效（WQW 原創，程式合成）、上傳自己的、或關閉；音量是這個音效自己的大小，App 再乘上使用者設定的音效音量。使用者音效音量 0、全部靜音、關掉節慶效果時不響；計分、付款頁不響。</div>
      <div class="row">
        ${FEST_SFX.map(([k, label]) => {
          const v = c.sfx?.[k];
          const mode = v === 'off' ? 'off' : v?.startsWith('builtin:') ? v : v ? 'upload' : 'default';
          const vol = c.sfx_volume?.[k] ?? 100;
          return `<div><label>${label}</label>
            <select id="fe-sfx-${k}" data-kind="${k}">
              <option value="default" ${mode === 'default' ? 'selected' : ''}>場景預設</option>
              <optgroup label="內建音效">
                ${Object.entries(FEST_SFX_NAMES).map(([n, t]) => `<option value="builtin:${n}" ${mode === 'builtin:' + n ? 'selected' : ''}>${t}</option>`).join('')}
              </optgroup>
              <option value="upload" ${mode === 'upload' ? 'selected' : ''}>上傳自己的</option>
              <option value="off" ${mode === 'off' ? 'selected' : ''}>關閉</option>
            </select>
            <div class="hint" id="fe-sfx-${k}-default"></div>
            <div id="fe-sfx-${k}-volbox"><label>音量 <span id="fe-sfx-${k}-vol-v">${vol}</span>%</label>
              <input id="fe-sfx-${k}-vol" type="range" min="0" max="100" step="5" value="${vol}">
              <button type="button" class="btn" id="fe-sfx-${k}-play">▶ 試聽</button></div>`
            + `<div id="fe-sfx-${k}-up" style="${mode === 'upload' ? '' : 'display:none'}">
              <input id="fe-sfx-${k}-file" type="file" accept="audio/mpeg,audio/mp4,.mp3,.m4a">
              ${mode === 'upload' ? `<div class="hint">目前：<audio controls src="${esc(v)}" style="height:28px;vertical-align:middle"></audio></div>` : ''}
              <div class="hint">MP3／M4A，1 MB 以內，建議 0.3–3 秒（飛過的可以到 8 秒）</div>
            </div></div>`;
        }).join('')}
      </div>
      <div><label>活動卡出現後幾秒響（0–5 秒）</label><input id="fe-sfx-delay" type="number" min="0" max="5" step="0.1" value="${(c.sfx_reveal_delay_ms ?? 700) / 1000}"></div>
      <div><label>音效授權來源（有上傳音效一定要填：原創作者／授權平台、授權編號）</label><input id="fe-sfx-license" value="${esc(c.sfx_license)}" placeholder="例：原創 by ○○○；或 Epidemic Sound license #…"></div>
      <h3>對象</h3>
      <div class="row">
        <div><label>只給這些地區（逗號分隔，例如 Thành phố Hồ Chí Minh；空白 = 全部）</label><input id="fe-regions" value="${esc((f.regions ?? []).join(', '))}"></div>
        <div><label>App 最低版本號（空白 = 不限）</label><input id="fe-min" type="number" value="${f.min_build ?? ''}"></div>
        <div><label>App 最高版本號（空白 = 不限）</label><input id="fe-max" type="number" value="${f.max_build ?? ''}"></div>
      </div>
      <h3>預覽（示意：顏色、粒子密度；完整場景以 App 為準）</h3>
      <div class="fest-preview">
        <div><div class="hint">手機</div><canvas id="fe-pv-phone" width="360" height="185"></canvas></div>
        <div><div class="hint">平板／電腦</div><canvas id="fe-pv-wide" width="720" height="207"></canvas></div>
      </div>
      <div class="actions"><button class="btn gold inline" id="fe-save">存草稿</button>
        ${f.id ? '<button class="btn inline" id="fe-save-pub">存檔並發布</button>' : ''}
        <button class="btn inline" id="fe-cancel">取消</button></div>
      ${f.id ? '<h3>版本紀錄</h3><div id="fe-versions" class="hint">載入中…</div>' : ''}
    </div>`;
  el.scrollIntoView({ behavior: 'smooth' });
  $('#fe-cancel').onclick = () => (el.innerHTML = '');
  $('#fe-lottie').onchange = async () => {
    const file = $('#fe-lottie').files[0];
    if (!file) return;
    try {
      const j = JSON.parse(await file.text());
      const paths = [];
      for (const l of j.layers ?? []) {
        for (const g of l.shapes ?? []) {
          if (g.ty !== 'gr') continue;
          const fill = (g.it ?? []).find((i) => i.ty === 'fl');
          const col = Array.isArray(fill?.c?.k) && typeof fill.c.k[0] === 'number'
            ? '#' + fill.c.k.slice(0, 3).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('') : null;
          paths.push({ path: l.nm + '/' + g.nm, col });
        }
      }
      $('#fe-layers').innerHTML = '點一下加進去：' + paths.slice(0, 60).map((x) =>
        `<button type="button" class="btn small" data-layer="${esc(x.path)}">${x.col ? `<span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${x.col};margin-right:4px"></span>` : ''}${esc(x.path)}</button>`).join(' ');
      $('#fe-layers').querySelectorAll('[data-layer]').forEach((b) => (b.onclick = () => {
        const cur = $('#fe-hide').value.split(',').map((x) => x.trim()).filter(Boolean);
        if (!cur.includes(b.dataset.layer)) cur.push(b.dataset.layer);
        $('#fe-hide').value = cur.join(', ');
      }));
    } catch { $('#fe-layers').textContent = '讀不到這個檔案的圖層'; }
  };
  $('#fe-reset-colors').onclick = () => {
    const d = FEST_DEFAULT_COLORS[$('#fe-scene').value];
    ['primary', 'secondary', 'glow', 'tint'].forEach((k, i) => ($('#fe-c-' + k).value = d[i]));
    preview();
  };
  $('#fe-density').oninput = () => { $('#fe-d-v').textContent = $('#fe-density').value; preview(); };
  $('#fe-intensity').oninput = () => { $('#fe-i-v').textContent = $('#fe-intensity').value; preview(); };
  el.querySelectorAll('input[type=color], #fe-scene, #fe-t-vi, #fe-name-vi').forEach((i) => i.addEventListener('input', preview));

  // 示意預覽：天空色調＋場景的粒子顏色（動起來）
  let raf;
  function preview() {
    cancelAnimationFrame(raf);
    const colors = ['primary', 'secondary', 'glow', 'tint'].map((k) => $('#fe-c-' + k)?.value);
    const dens = Number($('#fe-density').value), inten = Number($('#fe-intensity').value);
    const sc = $('#fe-scene').value;
    const title = $('#fe-t-vi').value || $('#fe-name-vi').value || '';
    const rise = ['tet', 'halloween', 'national_day', 'mid_autumn', 'generic'].includes(sc);
    const t0 = performance.now();
    const draw = () => {
      if (!document.body.contains($('#fe-pv-phone'))) return;
      const t = (performance.now() - t0) / 1000;
      for (const id of ['#fe-pv-phone', '#fe-pv-wide']) {
        const cv = $(id), g = cv.getContext('2d'), w = cv.width, h = cv.height;
        const sky = g.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, colors[3]); sky.addColorStop(1, '#000');
        g.fillStyle = sky; g.fillRect(0, 0, w, h);
        const glow = g.createRadialGradient(w * 0.76, h * 0.5, 0, w * 0.76, h * 0.5, w * 0.45);
        glow.addColorStop(0, colors[2] + Math.round(inten * 110).toString(16).padStart(2, '0')); glow.addColorStop(1, colors[2] + '00');
        g.fillStyle = glow; g.fillRect(0, 0, w, h);
        const n = Math.round(60 * dens * (w / 400));
        for (let i = 0; i < n; i++) {
          const r1 = (Math.sin(i * 12.9898) * 43758.5453) % 1, r2 = (Math.sin(i * 78.233) * 12345.678) % 1;
          const z = Math.abs(r1), x = Math.abs(r2) * w + Math.sin(t * 0.6 + i) * 8;
          const v = 10 + 30 * z, span = h + 20;
          let y = (Math.abs(r1 * 997) % 1 * span + t * v) % span - 10;
          if (rise) y = h - y;
          g.fillStyle = colors[i % 3 === 0 ? 1 : 0];
          g.globalAlpha = 0.35 + 0.6 * z;
          g.beginPath(); g.arc(x, y, 1 + 3 * z, 0, Math.PI * 2); g.fill();
        }
        g.globalAlpha = 1;
        const scrim = g.createLinearGradient(0, 0, w, 0);
        scrim.addColorStop(0, 'rgba(0,0,0,.6)'); scrim.addColorStop(0.7, 'rgba(0,0,0,0)');
        g.fillStyle = scrim; g.fillRect(0, 0, w, h);
        g.fillStyle = colors[0]; g.font = '700 11px sans-serif'; g.fillText(($('#fe-name-vi').value || '').toUpperCase(), 16, 26);
        g.fillStyle = '#fff'; g.font = '700 18px sans-serif'; g.fillText(title, 16, 52);
      }
      raf = requestAnimationFrame(draw);
    };
    draw();
  }
  preview();

  const festDaysHint = () => {
    const a = $('#fe-start').value, b = $('#fe-end').value, n = festDays(a, b);
    $('#fe-days').textContent = !a || !b ? '請選日期' : n < 1 ? '最後一天不能比開始早' : n > 62 ? `共 ${n} 天（最長 62 天）` : `共 ${n} 天`;
  };
  $('#fe-start').addEventListener('input', festDaysHint);
  $('#fe-end').addEventListener('input', festDaysHint);
  festDaysHint();

  const sfxHints = () => {
    const sc = $('#fe-scene').value;
    for (const [k] of FEST_SFX) {
      const mode = $('#fe-sfx-' + k).value;
      $('#fe-sfx-' + k + '-up').style.display = mode === 'upload' ? '' : 'none';
      const d = festSfxDefault(k, sc);
      $('#fe-sfx-' + k + '-default').textContent = mode !== 'default' ? ''
        : d ? '這個場景預設：' + FEST_SFX_NAMES[d] : '這個場景沒有預設音效（不響）';
      $('#fe-sfx-' + k + '-volbox').style.display = mode === 'off' || (mode === 'default' && !d) ? 'none' : '';
    }
  };
  // 試聽：照選的音效和音量播
  let sfxAudio = null;
  const sfxSrc = (k) => {
    const mode = $('#fe-sfx-' + k).value;
    if (mode === 'off') return null;
    if (mode.startsWith('builtin:')) return 'festival-sfx/' + mode.slice(8) + '.m4a';
    if (mode === 'upload') {
      const file = $('#fe-sfx-' + k + '-file').files[0];
      if (file) return URL.createObjectURL(file);
      const old = c.sfx?.[k];
      return old?.startsWith('https://') ? old : null;
    }
    const d = festSfxDefault(k, $('#fe-scene').value);
    return d ? 'festival-sfx/' + d + '.m4a' : null;
  };
  FEST_SFX.forEach(([k]) => {
    $('#fe-sfx-' + k).addEventListener('change', sfxHints);
    $('#fe-sfx-' + k + '-vol').addEventListener('input', (e) => { $('#fe-sfx-' + k + '-vol-v').textContent = e.target.value; });
    $('#fe-sfx-' + k + '-play').addEventListener('click', () => {
      const src = sfxSrc(k);
      if (!src) return toast('還沒有可以試聽的檔案');
      sfxAudio?.pause();
      sfxAudio = new Audio(src);
      sfxAudio.volume = Number($('#fe-sfx-' + k + '-vol').value) / 100;
      sfxAudio.play().catch(() => toast('播放失敗'));
    });
  });
  $('#fe-scene').addEventListener('change', sfxHints);
  sfxHints();

  const collect = async (existingConfig) => {
    const code = $('#fe-code').value.trim();
    if (!/^[a-z0-9_]{2,40}$/.test(code)) throw new Error('代碼只能用英文小寫、數字、底線（2–40 字）');
    if (!$('#fe-name-vi').value.trim()) throw new Error('請填越南語名稱');
    const starts = festStartIso($('#fe-start').value), ends = festEndIso($('#fe-end').value);
    if (!starts || !ends || ends <= starts) throw new Error('請選開始日期和最後一天（最後一天不能比開始早）');
    if (festDays($('#fe-start').value, $('#fe-end').value) > 62) throw new Error('節慶最長 62 天');
    const tri = (p) => Object.fromEntries(['vi', 'zh', 'en'].map((l) => [l, $(`#${p}-${l}`).value.trim()]).filter(([, v]) => v));
    const cfg = {
      colors: Object.fromEntries(['primary', 'secondary', 'glow', 'tint'].map((k) => [k, $('#fe-c-' + k).value.toUpperCase()])),
      density: Number($('#fe-density').value), intensity: Number($('#fe-intensity').value),
    };
    if ($('#fe-fg').checked) cfg.foreground = true;
    if ($('#fe-avatar').checked) cfg.avatar_deco = true;
    if ($('#fe-zodiac').value) cfg.zodiac = $('#fe-zodiac').value;
    if ($('#fe-year').value.trim()) cfg.year_label = $('#fe-year').value.trim();
    const entry = {};
    if (Object.keys(tri('fe-t')).length) entry.title = tri('fe-t');
    if (Object.keys(tri('fe-s')).length) entry.subtitle = tri('fe-s');
    if ($('#fe-link').value.trim()) entry.link = $('#fe-link').value.trim();
    if ($('#fe-count').value) entry.countdown_to = festFromVnLocal($('#fe-count').value);
    if (Object.keys(entry).length) cfg.entry = entry;
    // 素材：上傳到 festival/<uuid>/檔名
    const upload = async (file, name) => {
      if (file.size > 15 * 1024 * 1024) throw new Error('檔案超過 15 MB');
      const path = crypto.randomUUID() + '/' + name;
      await run(db.storage.from('festival').upload(path, file, { contentType: file.type || undefined }));
      return db.storage.from('festival').getPublicUrl(path).data.publicUrl;
    };
    // 節慶的登入頁大圖：太小會模糊，先檢查尺寸
    const loginImg = $('#fe-login').files[0];
    if (loginImg) {
      if (loginImg.size > 3 * 1024 * 1024) throw new Error('登入頁大圖超過 3 MB');
      const bmp = await createImageBitmap(loginImg).catch(() => null);
      if (!bmp) throw new Error('登入頁大圖讀不出來，請換 JPG／PNG／WebP');
      const [w, h] = [bmp.width, bmp.height];
      bmp.close();
      if (w < 1080 || h < 720) throw new Error(`登入頁大圖太小（${w} × ${h}），至少 1080 × 720，建議 1600 × 1067 以上`);
      cfg.login_hero_url = await upload(loginImg, 'login_hero.' + (loginImg.name.split('.').pop() || 'jpg').toLowerCase().replace('jpeg', 'jpg'));
    } else if (existingConfig?.login_hero_url && !$('#fe-login-rm')?.checked) cfg.login_hero_url = existingConfig.login_hero_url;
    const bg = $('#fe-bg').files[0];
    if (bg) cfg.background_url = await upload(bg, 'background.' + (bg.name.split('.').pop() || 'jpg').toLowerCase().replace('jpeg', 'jpg'));
    else if (existingConfig?.background_url && !$('#fe-bg-rm')?.checked) cfg.background_url = existingConfig.background_url;
    const music = $('#fe-music').files[0];
    if (music) {
      if (!$('#fe-license').value.trim()) throw new Error('有音樂一定要填授權來源');
      const ext = (music.name.split('.').pop() || 'mp3').toLowerCase();
      if (!['mp3', 'm4a'].includes(ext)) throw new Error('音樂要是 MP3 或 M4A（iPhone 不能播 OGG）');
      cfg.music_url = await upload(music, 'music.' + ext);
    } else if (existingConfig?.music_url && !$('#fe-music-rm')?.checked) cfg.music_url = existingConfig.music_url;
    if (cfg.music_url) cfg.music_license = $('#fe-license').value.trim();
    const sfx = {};
    for (const [k, label] of FEST_SFX) {
      const mode = $('#fe-sfx-' + k).value;
      if (mode === 'off') { sfx[k] = 'off'; continue; }
      if (mode.startsWith('builtin:')) { sfx[k] = mode; continue; }
      if (mode !== 'upload') continue;
      const file = $('#fe-sfx-' + k + '-file').files[0];
      const old = existingConfig?.sfx?.[k];
      if (file) {
        const ext = (file.name.split('.').pop() || '').toLowerCase();
        if (!['mp3', 'm4a'].includes(ext)) throw new Error(label + '：音效要是 MP3 或 M4A');
        if (file.size > 1024 * 1024) throw new Error(label + '：音效超過 1 MB');
        if (!$('#fe-sfx-license').value.trim()) throw new Error('有上傳音效一定要填音效授權來源');
        sfx[k] = await upload(file, 'sfx-' + k + '.' + ext);
      } else if (old?.startsWith('https://')) sfx[k] = old;
      else throw new Error(label + '：選了「上傳自己的」，請選檔案（或改回預設）');
    }
    if (Object.keys(sfx).length) cfg.sfx = sfx;
    const sfxVolume = {};
    for (const [k] of FEST_SFX) {
      const vol = Number($('#fe-sfx-' + k + '-vol').value);
      if (vol !== 100) sfxVolume[k] = vol;
    }
    if (Object.keys(sfxVolume).length) cfg.sfx_volume = sfxVolume;
    const delay = Number($('#fe-sfx-delay').value);
    if (!(delay >= 0 && delay <= 5)) throw new Error('活動卡出現後幾秒響：要在 0–5 秒');
    if (Math.round(delay * 1000) !== 700) cfg.sfx_reveal_delay_ms = Math.round(delay * 1000);
    if (Object.values(sfx).some((v) => v.startsWith('https://'))) {
      if (!$('#fe-sfx-license').value.trim()) throw new Error('有上傳音效一定要填音效授權來源');
      cfg.sfx_license = $('#fe-sfx-license').value.trim();
    }
    // Lottie：先確認真的是 Lottie JSON（有 v、layers）
    const lottie = async (input, name, keep, rm) => {
      const file = $(input).files[0];
      if (file) {
        let j;
        try { j = JSON.parse(await file.text()); } catch { throw new Error(name + ' 不是正確的 JSON'); }
        if (!j || !j.v || !Array.isArray(j.layers)) throw new Error(name + ' 不是 Lottie 動畫檔（下載時選 Lottie JSON）');
        if (j.assets?.some((a) => a.p && !String(a.p).startsWith('data:'))) throw new Error(name + ' 有外部圖片，請下載「圖片內嵌」的版本');
        return upload(file, { '#fe-lottie': 'scene.json', '#fe-overlay': 'overlay.json', '#fe-cameo': 'cameo.json' }[input]);
      }
      return keep && !$(rm)?.checked ? keep : undefined;
    };
    const lot = await lottie('#fe-lottie', '主視覺動畫', existingConfig?.lottie_url, '#fe-lottie-rm');
    const ovl = await lottie('#fe-overlay', '全版面動畫', existingConfig?.overlay_lottie_url, '#fe-overlay-rm');
    if (lot) cfg.lottie_url = lot;
    const cameo = await lottie('#fe-cameo', '飛過的角色', existingConfig?.cameo_lottie_url, '#fe-cameo-rm');
    if (cameo) cfg.cameo_lottie_url = cameo;
    const hide = $('#fe-hide').value.split(',').map((x) => x.trim()).filter(Boolean);
    if (lot && hide.length) cfg.lottie_hide = hide.slice(0, 20);
    if (lot && $('#fe-once').checked) cfg.lottie_loop = false;
    if ((lot || existingConfig?.lottie_url) && $('#fe-layout').value === 'corner') cfg.lottie_layout = 'corner';
    if (ovl) cfg.overlay_lottie_url = ovl;
    if (lot || ovl || cameo) {
      if ($('#fe-art-license').value.trim().length < 4) throw new Error('有動畫一定要填素材授權');
      cfg.art_license = $('#fe-art-license').value.trim();
    }
    const regions = $('#fe-regions').value.split(',').map((s) => s.trim()).filter(Boolean);
    return {
      code, scene: $('#fe-scene').value, name: tri('fe-name'), priority: Number($('#fe-priority').value || 0),
      starts_at: starts, ends_at: ends, regions: regions.length ? regions : null,
      min_build: $('#fe-min').value ? Number($('#fe-min').value) : null,
      max_build: $('#fe-max').value ? Number($('#fe-max').value) : null,
      config: cfg,
    };
  };
  const save = async (publish) => {
    let row;
    try { row = await collect(f.config); } catch (err) { return toast(err.message, true); }
    let id = f.id;
    if (id) await run(db.from('festivals').update(row).eq('id', id), publish ? null : '已存草稿');
    else id = (await run(db.from('festivals').insert(row).select('id').single(), '已建立草稿')).id;
    if (publish) toast('已發布 v' + (await run(db.rpc('admin_publish_festival', { p_festival: id }))));
    festivals();
  };
  $('#fe-save').onclick = () => save(false);
  if (f.id) {
    $('#fe-save-pub').onclick = () => confirm('存檔並發布？App 會看到現在的內容。') && save(true);
    db.from('festival_versions').select('version, created_at').eq('festival_id', f.id).order('version', { ascending: false }).then(({ data }) => {
      $('#fe-versions').innerHTML = (data ?? []).map((v) => `<div>v${v.version} · ${vnText(v.created_at)}
        ${v.version === f.published_version ? '<span class="pill ok">目前版本</span>' : `<button class="btn small" data-rb="${v.version}">回到這一版</button>`}</div>`).join('') || '還沒發布過';
      $('#fe-versions').querySelectorAll('[data-rb]').forEach((b) => (b.onclick = async () => {
        if (!confirm(`回到 v${b.dataset.rb} 的內容並馬上上線？（會存成新的一版，舊版本都保留）`)) return;
        await run(db.rpc('admin_rollback_festival', { p_festival: f.id, p_version: Number(b.dataset.rb) }), '已回滾');
        festivals();
      }));
    });
  }
}

async function festivalStats(f) {
  const s = await run(db.rpc('admin_festival_stats', { p_festival: f.id }));
  const el = $('#f-editor');
  const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 + '%' : '—');
  el.innerHTML = `<h2>數據：${esc(f.name?.zh || f.code)}</h2>
    <div class="cards">
      <div class="card"><div class="num">${s.viewers}</div><div class="label">看過的人（登入的）</div></div>
      <div class="card"><div class="num">${s.returning}</div><div class="label">回流（2 天以上都看到）${pct(s.returning, s.viewers)}</div></div>
      <div class="card"><div class="num">${s.entry_tappers}</div><div class="label">點活動入口的人 ${pct(s.entry_tappers, s.viewers)}（共 ${s.entry_taps} 次）</div></div>
      <div class="card"><div class="num">${s.effects_off}</div><div class="label">關掉特效的人 ${pct(s.effects_off, s.viewers)}</div></div>
      <div class="card"><div class="num">${s.music_on}／${s.music_off}</div><div class="label">打開／關掉音樂的人</div></div>
    </div>
    <table><tr><th>日期</th><th>看過的人</th><th>點入口</th></tr>
      ${s.daily.map((d) => `<tr><td>${d.day}</td><td>${d.viewers}</td><td>${d.taps}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">還沒有數據</td></tr>'}
    </table>
    <p class="hint">節慶商品的營收、轉換率要等商城開賣（store_products.festival_id 已預留）；App 效能和錯誤率看 Firebase Crashlytics。</p>`;
  el.scrollIntoView({ behavior: 'smooth' });
}
