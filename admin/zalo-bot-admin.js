// =====================================================================
// Zalo 自動回覆（負責人 2026-11-30：官方帳號 Sniper tour 的機器人，固定問答＋AI）
// 會員傳訊息給官方帳號 → Edge Function「zalo-bot」：找真人 → 固定問答 → AI（照知識庫）→ 答不出來轉客服
// 營運、超級管理員：改設定、固定問答；客服：看對話、恢復機器人。
// 這個檔案在 admin.js 前面載入，用到的 $、db、run、toast、esc、fmt、page 都在 admin.js（執行時才用）
// =====================================================================

const ZB_SOURCE = {
  user: '會員', staff: '客服（Zalo 後台）', rule: '固定問答', ai: 'AI', welcome: '歡迎詞',
  fallback: '請改打字', handoff: '轉真人', limit: '超過 AI 上限',
};
const ZB_MODELS = [
  ['claude-opus-5-5', 'Claude Opus 5.5（最準，預設）'],
  ['claude-sonnet-5-5', 'Claude Sonnet 5.5（約一半價錢）'],
  ['claude-haiku-5-5', 'Claude Haiku 5.5（最便宜，較簡單）'],
];

async function zalobot() {
  const qs = new URLSearchParams(location.hash.split('?')[1]);
  const who = qs.get('u');
  if (who) return zalobotChat(who);

  const [cfgRow, stats, rules, users] = await Promise.all([
    run(db.from('app_config').select('value').eq('key', 'zalo_bot').maybeSingle()),
    run(db.rpc('admin_zalo_bot_stats')),
    run(db.from('zalo_bot_rules').select('*').order('priority').order('id')),
    run(db.from('zalo_bot_users').select('*').order('last_in_at', { ascending: false, nullsFirst: false }).limit(60)),
  ]);
  const c = cfgRow?.value ?? {};
  const n = (o, k) => Number(o?.[k] ?? 0);
  const replied = (o) => ['rule', 'ai', 'welcome', 'fallback', 'handoff', 'limit'].reduce((s, k) => s + n(o, k), 0);
  const card = (v, label, sub = '') => `<div class="card"><div class="num">${v}</div><div class="label">${label}</div>${sub ? `<div class="hint">${sub}</div>` : ''}</div>`;
  const paused = (u) => u.paused_until && new Date(u.paused_until) > new Date();
  const PAUSE = { handoff: '轉真人', staff: '客服回覆中', admin: '手動暫停' };

  page().innerHTML = `<h1>Zalo 自動回覆</h1>
    <p class="hint">會員傳訊息給 Zalo 官方帳號「Sniper tour」時自動回覆：
      ① 說要找真人（關鍵字）→ 回「已通知客服」、機器人暫停、Telegram 審核群組收到通知
      ② 符合「固定問答」的關鍵字 → 回固定答案
      ③ 都沒有 → AI 照「知識庫」回答，答不出來就轉真人。
      客服在 <a href="https://oa.zalo.me/chatv2" target="_blank" rel="noopener">Zalo 官方帳號後台</a> 親自回覆時，這個人的機器人會自動暫停。
      會員傳訊息後 48 小時內回覆是免費的（Zalo 規定），AI 另外按 Claude 用量計費。</p>
    ${c.enabled ? '<p><span class="pill ok">✅ 機器人開著</span></p>' : '<p class="msg">⏸ 機器人關著：只記錄訊息、不回覆（下面「設定」打開）</p>'}

    <div class="cards">
      ${card(stats.people_today ?? 0, '今天傳訊息的人')}
      ${card(n(stats.today, 'user'), '今天收到訊息')}
      ${card(replied(stats.today), '今天自動回覆', `固定 ${n(stats.today, 'rule')}・AI ${n(stats.today, 'ai')}・轉真人 ${n(stats.today, 'handoff')}`)}
      ${card(stats.paused ?? 0, '客服接手中（機器人暫停）')}
      ${card(n(stats.week, 'ai'), '7 天 AI 回覆', `約 ${Math.round(Number(stats.ai_tokens_week ?? 0) / 1000)}K tokens`)}
    </div>
    <p class="hint">最近收到訊息：${fmt(stats.last_in_at)}（一直沒有的話，檢查 Zalo App 後台的 Webhook 設定）</p>

    <h2>最近的對話</h2>
    <table><tr><th>Zalo 使用者</th><th>最近一則</th><th>訊息數</th><th>機器人</th><th></th></tr>
      ${users.map((u) => `<tr>
        <td><a href="#/zalobot?u=${esc(u.zalo_user_id)}">${esc(u.zalo_user_id)}</a></td>
        <td>${fmt(u.last_in_at)}</td><td>${u.messages_in}</td>
        <td>${paused(u) ? `⏸ ${PAUSE[u.paused_reason] ?? '暫停'}（到 ${fmt(u.paused_until)}）` : '▶ 自動回覆'}</td>
        <td>${paused(u)
          ? `<button class="btn small" data-resume="${esc(u.zalo_user_id)}">恢復機器人</button>`
          : `<button class="btn small" data-pause="${esc(u.zalo_user_id)}">暫停 24 小時</button>`}</td>
      </tr>`).join('') || '<tr><td colspan="5" class="muted">還沒有人傳訊息</td></tr>'}
    </table>

    <h2>固定問答</h2>
    <p class="hint">會員的訊息包含任何一個關鍵字（不用管聲調、大小寫）就回這個答案；「順序」小的先比。關鍵字用逗號分開，例如：lệ phí, phí đăng ký。
      答案最多 1800 字，只能純文字（Zalo 不支援粗體）。</p>
    <table><tr><th>順序</th><th>關鍵字</th><th>答案</th><th>用過</th><th>開關</th><th></th></tr>
      ${rules.map((r) => `<tr style="${r.active ? '' : 'opacity:.5'}">
        <td>${r.priority}</td>
        <td style="max-width:220px">${r.keywords.map(esc).join(', ')}</td>
        <td style="max-width:460px;white-space:pre-wrap">${esc(r.reply)}</td>
        <td>${r.hits}${r.last_hit_at ? `<br><span class="muted">${fmt(r.last_hit_at)}</span>` : ''}</td>
        <td><button class="btn small" data-toggle="${r.id}" data-v="${r.active ? 0 : 1}">${r.active ? '停用' : '啟用'}</button></td>
        <td style="white-space:nowrap"><button class="btn small" data-edit="${r.id}">修改</button>
          <button class="btn small" data-del="${r.id}">刪除</button></td>
      </tr>`).join('') || '<tr><td colspan="6" class="muted">還沒有固定問答</td></tr>'}
    </table>
    <div class="form" id="zb-rule-form">
      <h3 id="zb-rule-title">新增固定問答</h3>
      <input type="hidden" id="zb-rule-id">
      <label>關鍵字（逗號分開）<input id="zb-rule-kw" placeholder="lệ phí, phí đăng ký, bao nhiêu tiền"></label>
      <label>答案<textarea id="zb-rule-reply" maxlength="1800" style="font-family:inherit"></textarea></label>
      <label>順序（數字小的先比）<input id="zb-rule-pri" type="number" value="100" min="0" max="10000" style="max-width:10em"></label>
      <div class="actions"><button class="btn gold" id="zb-rule-save">儲存</button><button class="btn" id="zb-rule-cancel">清空</button></div>
    </div>

    <h2>設定</h2>
    <div class="form">
      <label class="switch"><input type="checkbox" id="zb-enabled" style="width:auto" ${c.enabled ? 'checked' : ''}> 打開自動回覆</label>
      <label class="switch"><input type="checkbox" id="zb-ai" style="width:auto" ${c.ai_enabled !== false ? 'checked' : ''}> 用 AI 回答（關掉：沒有符合固定問答的一律轉真人）</label>
      <label>AI 模型<select id="zb-model">${ZB_MODELS.map(([v, l]) => `<option value="${v}" ${v === (c.model ?? 'claude-opus-5-5') ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>AI 思考程度<select id="zb-effort">${['low', 'medium', 'high'].map((v) => `<option ${v === (c.effort ?? 'low') ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <p class="hint">low 最快最省，一般問答夠用。</p>
      <label>每人每天最多幾則 AI 回覆<input id="zb-per-user" type="number" min="1" value="${c.ai_per_user_day ?? 30}" style="max-width:10em"></label>
      <label>全平台每天最多幾則 AI 回覆<input id="zb-per-day" type="number" min="1" value="${c.ai_per_day ?? 3000}" style="max-width:10em"></label>
      <label>客服親自回覆後，機器人暫停幾分鐘<input id="zb-staff-pause" type="number" min="1" value="${c.staff_pause_minutes ?? 180}" style="max-width:10em"></label>
      <label>轉真人後，機器人暫停幾小時<input id="zb-handoff-pause" type="number" min="1" value="${c.handoff_pause_hours ?? 12}" style="max-width:10em"></label>
      <label>歡迎詞（有人關注官方帳號時）<textarea id="zb-welcome" style="font-family:inherit">${esc(c.welcome_text)}</textarea></label>
      <label>轉真人時回的話<textarea id="zb-handoff" style="font-family:inherit">${esc(c.handoff_text)}</textarea></label>
      <label>傳圖片、檔案時回的話<textarea id="zb-nontext" style="font-family:inherit">${esc(c.non_text_reply)}</textarea></label>
      <label>超過 AI 上限時回的話<textarea id="zb-limit" style="font-family:inherit">${esc(c.limit_text)}</textarea></label>
      <label>備用的話（上面空白時用）<textarea id="zb-fallback" style="font-family:inherit">${esc(c.fallback_text)}</textarea></label>
      <label>找真人的關鍵字（逗號分開）<textarea id="zb-handoff-kw" style="font-family:inherit;min-height:60px">${esc((c.handoff_keywords ?? []).join(', '))}</textarea></label>
      <label>AI 知識庫（AI 只照這裡回答；規則改了要更新）<textarea id="zb-knowledge" style="min-height:360px">${esc(c.knowledge)}</textarea></label>
      <p class="hint">一開始放的是 App「幫助中心」的越南文常見問題（29 題）。App 的幫助中心改了，可以用 <code>node tools/make-zalo-bot-knowledge.mjs</code> 重新產生再貼上。</p>
      <label>給 AI 的額外指示（選填，例如本週活動）<textarea id="zb-extra" style="font-family:inherit;min-height:80px">${esc(c.extra_instructions)}</textarea></label>
      <div class="actions"><button class="btn gold" id="zb-save">儲存設定</button></div>
    </div>`;

  // 對話：恢復／暫停
  const setPause = async (id, until, reason, ok) => {
    await run(db.from('zalo_bot_users').update({ paused_until: until, paused_reason: reason }).eq('zalo_user_id', id).select('zalo_user_id').single(), ok);
    zalobot();
  };
  page().querySelectorAll('[data-resume]').forEach((b) => (b.onclick = () => setPause(b.dataset.resume, null, null, '已恢復自動回覆')));
  page().querySelectorAll('[data-pause]').forEach((b) => (b.onclick = () =>
    setPause(b.dataset.pause, new Date(Date.now() + 24 * 3600 * 1000).toISOString(), 'admin', '已暫停 24 小時')));

  // 固定問答
  const kwList = (s) => s.split(/[,，\n]/).map((x) => x.trim()).filter(Boolean);
  const fill = (r) => {
    $('#zb-rule-id').value = r?.id ?? '';
    $('#zb-rule-kw').value = r ? r.keywords.join(', ') : '';
    $('#zb-rule-reply').value = r?.reply ?? '';
    $('#zb-rule-pri').value = r?.priority ?? 100;
    $('#zb-rule-title').textContent = r ? '修改固定問答' : '新增固定問答';
  };
  page().querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => {
    fill(rules.find((r) => r.id === Number(b.dataset.edit)));
    $('#zb-rule-form').scrollIntoView({ behavior: 'smooth' });
  }));
  $('#zb-rule-cancel').onclick = () => fill(null);
  $('#zb-rule-save').onclick = async () => {
    const row = { keywords: kwList($('#zb-rule-kw').value), reply: $('#zb-rule-reply').value.trim(), priority: Number($('#zb-rule-pri').value) || 100 };
    if (!row.keywords.length || !row.reply) return toast('關鍵字和答案都要填', true);
    const id = Number($('#zb-rule-id').value);
    await run(id
      ? db.from('zalo_bot_rules').update(row).eq('id', id).select('id').single()
      : db.from('zalo_bot_rules').insert(row).select('id').single(), '已儲存');
    zalobot();
  };
  page().querySelectorAll('[data-toggle]').forEach((b) => (b.onclick = async () => {
    await run(db.from('zalo_bot_rules').update({ active: b.dataset.v === '1' }).eq('id', Number(b.dataset.toggle)).select('id').single(), '已更新');
    zalobot();
  }));
  page().querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => {
    if (!confirm('刪除這則固定問答？')) return;
    await run(db.from('zalo_bot_rules').delete().eq('id', Number(b.dataset.del)).select('id').single(), '已刪除');
    zalobot();
  }));

  // 設定
  $('#zb-save').onclick = async () => {
    const enabled = $('#zb-enabled').checked;
    if (enabled && !c.enabled && !confirm('打開自動回覆？之後會員傳給官方帳號的訊息會由機器人回覆。')) return;
    const value = {
      ...c,
      enabled,
      ai_enabled: $('#zb-ai').checked,
      model: $('#zb-model').value,
      effort: $('#zb-effort').value,
      ai_per_user_day: Math.max(1, Number($('#zb-per-user').value) || 30),
      ai_per_day: Math.max(1, Number($('#zb-per-day').value) || 3000),
      staff_pause_minutes: Math.max(1, Number($('#zb-staff-pause').value) || 180),
      handoff_pause_hours: Math.max(1, Number($('#zb-handoff-pause').value) || 12),
      welcome_text: $('#zb-welcome').value.trim(),
      handoff_text: $('#zb-handoff').value.trim(),
      non_text_reply: $('#zb-nontext').value.trim(),
      limit_text: $('#zb-limit').value.trim(),
      fallback_text: $('#zb-fallback').value.trim(),
      handoff_keywords: kwList($('#zb-handoff-kw').value),
      knowledge: $('#zb-knowledge').value.trim(),
      extra_instructions: $('#zb-extra').value.trim(),
    };
    await run(db.from('app_config').update({ value }).eq('key', 'zalo_bot').select('key').single(), '設定已儲存');
    zalobot();
  };
}

// 一個人的對話紀錄
async function zalobotChat(id) {
  const [u, msgs] = await Promise.all([
    run(db.from('zalo_bot_users').select('*').eq('zalo_user_id', id).maybeSingle()),
    run(db.from('zalo_bot_messages').select('*').eq('zalo_user_id', id).order('created_at', { ascending: false }).limit(200)),
  ]);
  page().innerHTML = `<p><a href="#/zalobot">← Zalo 自動回覆</a></p>
    <h1>對話：${esc(id)}</h1>
    <p class="hint">第一次傳訊息：${fmt(u?.first_seen_at)}　今天 AI 回覆：${u?.ai_count ?? 0} 則
      ${u?.paused_until && new Date(u.paused_until) > new Date() ? `　⏸ 機器人暫停到 ${fmt(u.paused_until)}` : ''}<br>
      要親自回覆請到 <a href="https://oa.zalo.me/chatv2" target="_blank" rel="noopener">Zalo 官方帳號後台</a>（這裡只能看）。</p>
    <table><tr><th>時間</th><th>誰</th><th>內容</th></tr>
      ${msgs.reverse().map((m) => `<tr style="${m.direction === 'out' ? 'background:rgba(201,164,92,.08)' : ''}">
        <td style="white-space:nowrap">${fmt(m.created_at)}</td>
        <td style="white-space:nowrap">${m.direction === 'in' ? '⬅ ' : '➡ '}${ZB_SOURCE[m.source] ?? esc(m.source)}
          ${m.meta?.send_error ? '<br><span class="msg">送不出去</span>' : ''}</td>
        <td style="white-space:pre-wrap;max-width:640px">${esc(m.text ?? (m.event === 'follow' ? '（關注官方帳號）' : ''))}</td>
      </tr>`).join('') || '<tr><td colspan="3" class="muted">沒有紀錄</td></tr>'}
    </table>`;
}
