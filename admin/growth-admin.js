// 後台「成長分析」（負責人 2026-12-05）：多少人註冊、多少人報名、第二週還有多少人回來
// 資料全部來自我們自己的資料庫（admin_growth），沒有用 Google／Meta 追蹤
// 共用 admin.js 的 db、run、page、esc（後台腳本全部同一個全域範圍，名稱不能重複）
async function growth() {
  const weeks = Number(new URLSearchParams(location.hash.split('?')[1] ?? '').get('weeks')) || 12;
  page().innerHTML = '<h1>成長分析</h1><p class="muted">載入中…</p>';
  const g = await run(db.rpc('admin_growth', { p_weeks: weeks }));
  const t = g.total;
  const pct = (a, b) => (Number(b) > 0 ? Math.round((Number(a) / Number(b)) * 100) + '%' : '—');
  const card = (big, label, sub) => `<div class="card"><div class="num">${big}</div><div class="label">${label}</div>
    <div class="muted" style="font-size:12px;margin-top:2px">${sub}</div></div>`;
  const step = (label, n, hint) => {
    const w = Number(t.joined) > 0 ? Math.round((Number(n) / Number(t.joined)) * 100) : 0;
    return `<div class="gstep"><div class="gstep-label">${label}<span class="muted">${hint}</span></div>
      <div class="gstep-bar"><div style="width:${w}%"></div></div>
      <div class="gstep-num">${Number(n)}<span class="muted">${Number(t.joined) > 0 ? w + '%' : '—'}</span></div></div>`;
  };
  const day = (d) => String(d).slice(5).replace('-', '/');
  // 觀察期還沒過完：顯示「還沒到」，不要寫 0% 讓人誤會
  const back = (a, b, joined) => (Number(b) > 0 ? `${pct(a, b)} <span class="muted">（${Number(a)}／${Number(b)}）</span>`
    : `<span class="muted">${Number(joined) > 0 ? '還沒到' : '—'}</span>`);
  page().innerHTML = `<h1>成長分析</h1>
    <p class="muted">看近 ${g.weeks} 週註冊的會員（${esc(day(g.from))} 到今天，越南時間）。
      ${[4, 12, 26].map((w) => (w === g.weeks ? `<b>${w} 週</b>` : `<a href="#/growth?weeks=${w}">${w} 週</a>`)).join('　')}</p>
    <div class="cards">
      ${card(Number(t.joined), '註冊人數', `近 ${g.weeks} 週`)}
      ${card(pct(t.d1, t.d1_of), '隔天還有回來', `${Number(t.d1)}／${Number(t.d1_of)} 人`)}
      ${card(pct(t.w2, t.w2_of), '第 2 週還有回來', `${Number(t.w2)}／${Number(t.w2_of)} 人（最重要）`)}
      ${card(pct(t.w4, t.w4_of), '第 4 週還有回來', `${Number(t.w4)}／${Number(t.w4_of)} 人`)}
    </div>
    <h2>這些人走到哪一步</h2>
    <div class="card gsteps">
      ${step('註冊', t.joined, '')}
      ${step('通過等級認證', t.verified, '')}
      ${step('報名過比賽', t.registered, '（取消的不算）')}
      ${step('真的打過比賽', t.played, '（不含輪空、棄權）')}
      ${step('打過第 2 場比賽', t.played_again, '（願意再來）')}
    </div>
    <p class="muted" style="font-size:13px">哪一段掉最多人，就先改哪一段。例如註冊很多、認證很少 → 等級審核要更快。</p>
    <h2>每一週註冊的人</h2>
    <div style="overflow-x:auto"><table>
      <tr><th>註冊那一週</th><th>註冊</th><th>認證</th><th>報名過</th><th>打過比賽</th><th>隔天回來</th><th>第 2 週回來</th><th>第 4 週回來</th><th>那週全站報名</th></tr>
      ${g.cohorts.map((c) => `<tr><td>${esc(day(c.week))} 起</td><td>${Number(c.joined)}</td><td>${Number(c.verified)}</td>
        <td>${Number(c.registered)}</td><td>${Number(c.played)}</td>
        <td>${back(c.d1, c.d1_of, c.joined)}</td><td>${back(c.w2, c.w2_of, c.joined)}</td><td>${back(c.w4, c.w4_of, c.joined)}</td>
        <td>${Number(c.entries)} <span class="muted">（${Number(c.entrants)} 人）</span></td></tr>`).join('')}
    </table></div>
    <p class="muted" style="font-size:13px">「回來」= 那幾天打開過 App：隔天是註冊後第 1 天，第 2 週是第 7–13 天，第 4 週是第 21–27 天。
      時間還沒到的人不列入計算。人數少的時候百分比跳動很大，先看人數。</p>`;
}
