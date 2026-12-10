// =====================================================================
// 左邊選單分組（負責人 2026-11-29：「要分辨 App 是哪些功能、網頁是哪些功能，切開比較好操作」）
// 只是把 index.html 裡原本的選單連結搬進分組，不改任何頁面；權限照舊（data-roles 由 admin.js 隱藏）。
// 新增頁面時：在 index.html 加連結，再把 data-page 名稱加進下面其中一組（沒列到的會放在「其他」）。
// =====================================================================
(() => {
  const GROUPS = [
    {
      key: 'shared', title: '🔗 App＋網頁共用',
      hint: '會員、比賽、等級、排名：同一份資料，App 和網頁都看得到',
      pages: ['overview', 'growth', 'members', 'players', 'venues', 'levels', 'flags', 'disputes', 'reports', 'rules'],
    },
    {
      key: 'app', title: '📱 App',
      hint: '只在手機 App 裡出現的功能',
      pages: ['release', 'push', 'ads', 'festivals', 'feedback', 'about', 'otp', 'zalobot', 'lucky', 'store', 'orders', 'revenue'],
    },
    {
      key: 'web', title: '🌐 網頁版',
      hint: '只在網站 snipertour.com 出現的功能',
      pages: ['webads', 'news', 'webfeature', 'partners'],
    },
    {
      key: 'system', title: '⚙️ 系統',
      hint: '後台本身的設定',
      pages: ['roles', 'configlog'],
    },
  ];

  const side = document.querySelector('.side');
  if (!side) return;
  const foot = side.querySelector('.side-foot');
  const links = new Map([...side.querySelectorAll('a[data-page]')].map((a) => [a.dataset.page, a]));
  const used = new Set();

  const make = (g) => {
    const box = document.createElement('div');
    box.className = 'side-group side-' + g.key;
    const h = document.createElement('div');
    h.className = 'side-title';
    h.textContent = g.title;
    h.title = g.hint;
    box.appendChild(h);
    return box;
  };
  for (const g of GROUPS) {
    const box = make(g);
    for (const p of g.pages) {
      const a = links.get(p);
      if (a) { box.appendChild(a); used.add(p); }
    }
    side.insertBefore(box, foot);
  }
  const rest = [...links.keys()].filter((p) => !used.has(p));
  if (rest.length) {
    const box = make({ key: 'other', title: '其他', hint: '' });
    rest.forEach((p) => box.appendChild(links.get(p)));
    side.insertBefore(box, foot);
  }

  const css = document.createElement('style');
  css.textContent = `
    .side { overflow-y: auto; }
    .side-group { display: flex; flex-direction: column; gap: 2px; padding: 6px 0 8px; border-top: 1px solid var(--line); }
    .side-group:first-of-type { border-top: 0; }
    .side-group a { padding: 6px 12px 6px 20px; font-size: 14px; }
    .side .brand { margin-bottom: 8px; }
    .side-title { font-size: 13px; font-weight: 800; letter-spacing: .5px; padding: 4px 12px 2px; color: var(--muted, #8fa39a); cursor: default; }
    .side-app .side-title { color: #7fc3ff; }
    .side-web .side-title { color: #ffb86b; }
    .side-shared .side-title { color: var(--gold); }
    .side-group:not(:has(a:not(.hidden))) { display: none; }
    @media (max-width: 800px) {
      .side-group { flex-direction: row; flex-wrap: wrap; width: 100%; }
      .side-title { width: 100%; }
    }`;
  document.head.appendChild(css);
})();
