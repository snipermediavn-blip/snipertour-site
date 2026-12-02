// 網頁版刪除帳號（2026-11-28）。和 App「刪除帳號」做一樣的事：先列頭像 → delete_my_account() → 刪頭像 → 登出。
// 其他照片（認證照片、問題回報截圖）由伺服器在刪帳號時排進清除佇列，自己會刪。
'use strict';
const SUPABASE_URL = 'https://zcvtqzjgmhsstbyzvuyo.supabase.co';
const SUPABASE_KEY = 'sb_publishable_avakZ2zeH7B5qfeaGYctCQ_Hkps52Lm'; // 公開金鑰（publishable），不是密鑰
// 不存登入狀態（關掉分頁就沒了），也不和管理後台共用
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, storageKey: 'wqw-delete-account' },
});
const $ = (s) => document.querySelector(s);

const T = {
  vi: {
    title: 'Xóa tài khoản',
    inAppTitle: 'Cách nhanh nhất: trong ứng dụng',
    inApp: 'Mở ứng dụng WQW → Tôi → Cài đặt → Xóa tài khoản.',
    whatTitle: 'Những gì sẽ bị xóa',
    del1: 'Hồ sơ: tên hiển thị, ảnh đại diện, câu trạng thái, khu vực, năm sinh, cài đặt quyền riêng tư.',
    del2: 'Thông tin đăng nhập: số điện thoại, mật khẩu, liên kết Zalo và Apple. Bạn có thể đăng ký lại bằng số điện thoại này sau khi xóa.',
    del3: 'Ảnh: ảnh đại diện, ảnh xác minh tại câu lạc bộ, ảnh chụp màn hình trong báo lỗi. Xóa ngay; tệp ảnh được dọn khỏi máy chủ trong vòng khoảng 10 phút.',
    keepTitle: 'Những gì được giữ lại (không còn gắn với bạn):',
    keep1: 'Kết quả các trận đấu chính thức, để bảng xếp hạng và nhánh đấu của người khác vẫn đúng.',
    keep2: 'Thông tin thanh toán lệ phí giải, trong thời hạn pháp luật về kế toán, thuế yêu cầu.',
    webTitle: 'Xóa trên trang web',
    phone: 'Số điện thoại',
    password: 'Mật khẩu',
    signIn: 'Đăng nhập',
    useOtp: 'Chưa có mật khẩu / quên mật khẩu? Dùng mã xác nhận qua Zalo',
    usePw: 'Dùng mật khẩu',
    sendCode: 'Gửi mã xác nhận qua Zalo',
    code: 'Mã xác nhận (6 số)',
    warn: 'Không thể hoàn tác. Hạng, điểm trình độ, danh hiệu và lịch sử của bạn sẽ không thể khôi phục.',
    confirmLabel: 'Nhập XOA để xác nhận',
    confirmWord: 'XOA',
    deleteBtn: 'Xóa vĩnh viễn tài khoản',
    cancel: 'Hủy và đăng xuất',
    done: 'Tài khoản của bạn đã được xóa.',
    doneNote: 'Cảm ơn bạn đã dùng WQW. Nếu đã cài ứng dụng, hãy mở lại ứng dụng để đăng xuất trên điện thoại.',
    helpTitle: 'Không đăng nhập được?',
    help: 'Gửi yêu cầu xóa tài khoản kèm số điện thoại đã đăng ký đến',
    privacy: 'Chính sách quyền riêng tư',
    errLogin: 'Số điện thoại hoặc mật khẩu không đúng.',
    errCode: 'Mã xác nhận sai hoặc đã hết hạn.',
    errSend: 'Không gửi được mã. Vui lòng thử lại sau.',
    errNoZalo: 'Số điện thoại này không có Zalo.',
    errTooMany: 'Bạn đã yêu cầu quá nhiều mã. Vui lòng thử lại sau.',
    errCaptcha: 'Kiểm tra chống tự động không thành công. Hãy tải lại trang hoặc đổi mạng rồi thử lại.',
    errPhone: 'Vui lòng nhập số điện thoại Việt Nam.',
    errDelete: 'Xóa không thành công. Vui lòng thử lại hoặc liên hệ hỗ trợ.',
    noName: '(chưa đặt tên)',
  },
  zh: {
    title: '刪除帳號',
    inAppTitle: '最快的方式：在 App 裡刪除',
    inApp: '打開 WQW App → 我的 → 設定 → 刪除帳號。',
    whatTitle: '會刪除的資料',
    del1: '個人資料：暱稱、大頭照、狀態消息、所在地區、出生年份、隱私設定。',
    del2: '登入資料：手機號碼、密碼、Zalo 和 Apple 綁定。刪除後可以用同一個手機號碼重新註冊。',
    del3: '照片：大頭照、球館認證照片、問題回報的截圖。立即刪除，檔案約 10 分鐘內從伺服器清除。',
    keepTitle: '會保留的資料（不再連到你）：',
    keep1: '正式比賽的結果，讓排行榜和其他人的對戰表保持正確。',
    keep2: '比賽報名費的付款紀錄，依會計、稅務法規要求的期間保存。',
    webTitle: '在網頁上刪除',
    phone: '手機號碼',
    password: '密碼',
    signIn: '登入',
    useOtp: '還沒設密碼／忘記密碼？改用 Zalo 驗證碼',
    usePw: '改用密碼',
    sendCode: '用 Zalo 傳送驗證碼',
    code: '驗證碼（6 位數）',
    warn: '刪除後無法復原。你的等級、實力分、稱號和紀錄都不能找回。',
    confirmLabel: '輸入 XOA 確認刪除',
    confirmWord: 'XOA',
    deleteBtn: '永久刪除帳號',
    cancel: '取消並登出',
    done: '你的帳號已經刪除。',
    doneNote: '謝謝你使用 WQW。如果手機有裝 App，再打開一次 App 就會登出。',
    helpTitle: '沒辦法登入？',
    help: '把要刪除的帳號和註冊的手機號碼寄到',
    privacy: '隱私權政策',
    errLogin: '手機號碼或密碼錯誤。',
    errCode: '驗證碼錯誤或已過期。',
    errSend: '驗證碼傳送失敗，請稍後再試。',
    errNoZalo: '這個號碼沒有 Zalo。',
    errTooMany: '驗證碼要求太多次，請稍後再試。',
    errCaptcha: '人機驗證沒有通過，請重新整理頁面或換個網路再試。',
    errPhone: '請輸入越南手機號碼。',
    errDelete: '刪除失敗，請再試一次或聯絡客服。',
    noName: '（還沒取名）',
  },
  en: {
    title: 'Delete account',
    inAppTitle: 'Fastest: in the app',
    inApp: 'Open the WQW app → Me → Settings → Delete account.',
    whatTitle: 'What is deleted',
    del1: 'Profile: display name, avatar, status line, region, birth year, privacy settings.',
    del2: 'Sign-in data: phone number, password, Zalo and Apple links. You can register again with the same phone number afterwards.',
    del3: 'Photos: avatar, club verification photo, screenshots in problem reports. Deleted immediately; the files are removed from our servers within about 10 minutes.',
    keepTitle: 'What is kept (no longer linked to you):',
    keep1: 'Results of official matches, so leaderboards and other players’ brackets stay correct.',
    keep2: 'Entry-fee payment records, for the period required by accounting and tax law.',
    webTitle: 'Delete on the web',
    phone: 'Phone number',
    password: 'Password',
    signIn: 'Sign in',
    useOtp: 'No password yet / forgot it? Use a code sent via Zalo',
    usePw: 'Use password',
    sendCode: 'Send code via Zalo',
    code: 'Verification code (6 digits)',
    warn: 'This cannot be undone. Your level, rating, titles and history cannot be recovered.',
    confirmLabel: 'Type XOA to confirm',
    confirmWord: 'XOA',
    deleteBtn: 'Permanently delete account',
    cancel: 'Cancel and sign out',
    done: 'Your account has been deleted.',
    doneNote: 'Thank you for using WQW. If the app is installed on your phone, open it once more to sign out there.',
    helpTitle: 'Can’t sign in?',
    help: 'Send your deletion request with the phone number you registered to',
    privacy: 'Privacy Policy',
    errLogin: 'Wrong phone number or password.',
    errCode: 'The code is wrong or has expired.',
    errSend: 'Could not send the code. Please try again later.',
    errNoZalo: 'This phone number has no Zalo account.',
    errTooMany: 'Too many code requests. Please try again later.',
    errCaptcha: 'Bot check failed. Reload the page or switch networks and try again.',
    errPhone: 'Please enter a Vietnamese phone number.',
    errDelete: 'Deletion failed. Please try again or contact support.',
    noName: '(no name yet)',
  },
};

// 和 App 一樣：第一次一律越南語，切換過就記住
let lang = 'vi';
try {
  const saved = localStorage.getItem('wqw-lang');
  if (T[saved]) lang = saved;
} catch (_) { /* 沒有 localStorage 就用越南語 */ }
const t = (k) => T[lang][k] ?? T.vi[k] ?? k;

function render() {
  document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : lang;
  document.title = t('title') + ' – WQW';
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll('nav [data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  $('#confirm-label').textContent = t('confirmLabel');
  $('#confirm-word').placeholder = t('confirmWord');
}
document.querySelectorAll('nav [data-lang]').forEach((b) => {
  b.onclick = () => {
    lang = b.dataset.lang;
    try { localStorage.setItem('wqw-lang', lang); } catch (_) { /* 不記也沒關係 */ }
    render();
  };
});
render();

// ---- 手機號碼：0901 234 567、+84 901…、84901… 都轉成 +84901234567；不是越南號碼回 null
function e164(raw) {
  let d = String(raw).replace(/\D/g, '');
  if (d.startsWith('0')) d = '84' + d.slice(1);
  if (!d.startsWith('84')) d = '84' + d;
  return /^84\d{9,10}$/.test(d) ? '+' + d : null;
}

// ---- 人機驗證（和 App、後台同一個 Turnstile 網站金鑰；完全隱形）
const captcha = { key: null, id: null, token: null, waiters: [] };
async function initCaptcha() {
  const { data } = await db.from('app_config').select('value').eq('key', 'captcha').maybeSingle();
  const key = String(data?.value?.site_key ?? '').trim();
  if (!key) return;
  captcha.key = key;
  window.onTurnstileReady = () => {
    captcha.id = window.turnstile.render('#captcha', {
      sitekey: key, appearance: 'interaction-only', 'refresh-expired': 'auto',
      callback: (tok) => { captcha.token = tok; captcha.waiters.splice(0).forEach((r) => r(tok)); },
      'expired-callback': () => { captcha.token = null; },
    });
  };
  const s = document.createElement('script');
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTurnstileReady&render=explicit';
  s.async = true;
  document.head.appendChild(s);
}
// 這次要用的 token（只能用一次）；沒設定 → undefined；25 秒拿不到 → null
async function captchaToken() {
  if (!captcha.key) return undefined;
  let tok = captcha.token;
  if (!tok) tok = await Promise.race([new Promise((r) => captcha.waiters.push(r)), new Promise((r) => setTimeout(() => r(null), 25000))]);
  captcha.token = null;
  if (captcha.id !== null) window.turnstile.reset(captcha.id);
  return tok;
}
initCaptcha().catch(() => {});
const isCaptchaError = (e) => e?.code === 'captcha_failed' || /captcha/i.test(e?.message ?? '');

function busy(btn, on) { btn.disabled = on; btn.style.opacity = on ? '.6' : ''; }
const loginMsg = (k) => { $('#msg-login').textContent = k ? t(k) : ''; };

// ---- 登入
$('#btn-use-otp').onclick = () => { $('#pw-box').classList.add('hidden'); $('#otp-box').classList.remove('hidden'); loginMsg(); };
$('#btn-use-pw').onclick = () => { $('#otp-box').classList.add('hidden'); $('#pw-box').classList.remove('hidden'); loginMsg(); };

$('#btn-pw').onclick = async () => {
  loginMsg();
  const phone = e164($('#phone').value);
  if (!phone) return loginMsg('errPhone');
  const btn = $('#btn-pw');
  busy(btn, true);
  try {
    const tok = await captchaToken();
    if (tok === null) return loginMsg('errCaptcha');
    const { error } = await db.auth.signInWithPassword({ phone, password: $('#password').value, options: { captchaToken: tok } });
    if (error) return loginMsg(isCaptchaError(error) ? 'errCaptcha' : 'errLogin');
    await showConfirm();
  } finally { busy(btn, false); }
};
$('#password').onkeydown = (e) => { if (e.key === 'Enter') $('#btn-pw').click(); };

let otpPhone = null;
$('#btn-send').onclick = async () => {
  loginMsg();
  const phone = e164($('#phone').value);
  if (!phone) return loginMsg('errPhone');
  const btn = $('#btn-send');
  busy(btn, true);
  let sent = false;
  try {
    const tok = await captchaToken();
    if (tok === null) { loginMsg('errCaptcha'); return; }
    // shouldCreateUser: false → 沒有帳號的號碼不會因此被建立帳號
    const { error } = await db.auth.signInWithOtp({ phone, options: { captchaToken: tok, shouldCreateUser: false } });
    if (error) {
      const m = error.message ?? '';
      loginMsg(isCaptchaError(error) ? 'errCaptcha'
        : /zalo_account_not_found/.test(m) ? 'errNoZalo'
        : /too_many|rate/i.test(m) ? 'errTooMany' : 'errSend');
      return;
    }
    sent = true;
    otpPhone = phone;
    $('#code-box').classList.remove('hidden');
    $('#code').focus();
  } catch (_) {
    loginMsg('errSend');
  } finally {
    // 寄出去了：60 秒後才能重寄（和 App 一樣）；失敗：馬上可以再按
    if (sent) setTimeout(() => busy(btn, false), 60000); else busy(btn, false);
  }
};
$('#btn-verify').onclick = async () => {
  loginMsg();
  const btn = $('#btn-verify');
  busy(btn, true);
  try {
    const { error } = await db.auth.verifyOtp({ phone: otpPhone, token: $('#code').value.trim(), type: 'sms' });
    if (error) return loginMsg('errCode');
    await showConfirm();
  } finally { busy(btn, false); }
};
$('#code').onkeydown = (e) => { if (e.key === 'Enter') $('#btn-verify').click(); };

// ---- 確認是本人
async function showConfirm() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) return loginMsg('errLogin');
  const { data: p } = await db.from('profiles').select('display_name, member_no, avatar_url').eq('id', user.id).maybeSingle();
  $('#who-name').textContent = p?.display_name || t('noName');
  $('#who-no').textContent = p?.member_no ? 'VN ' + p.member_no : '';
  const img = $('#who-avatar');
  // 只顯示我們自己 Storage 的圖（CSP 也只放行這個網域）
  if (p?.avatar_url && p.avatar_url.startsWith(SUPABASE_URL + '/')) img.src = p.avatar_url; else img.removeAttribute('src');
  $('#step-login').classList.add('hidden');
  $('#step-confirm').classList.remove('hidden');
  $('#confirm-word').value = '';
  $('#btn-delete').disabled = true;
  $('#confirm-word').focus();
}
$('#confirm-word').oninput = () => {
  $('#btn-delete').disabled = $('#confirm-word').value.trim().toUpperCase() !== t('confirmWord');
};
$('#btn-cancel').onclick = async () => {
  await db.auth.signOut().catch(() => {});
  location.reload();
};

// ---- 刪除
$('#btn-delete').onclick = async () => {
  if ($('#confirm-word').value.trim().toUpperCase() !== t('confirmWord')) return;
  const btn = $('#btn-delete');
  busy(btn, true);
  $('#msg-confirm').textContent = '';
  try {
    const { data: { user } } = await db.auth.getUser();
    if (!user) throw new Error('not_signed_in');
    const avatars = db.storage.from('avatars');
    const { data: files } = await avatars.list(user.id).catch(() => ({ data: [] }));
    const { error } = await db.rpc('delete_my_account');
    if (error) throw error;
    if (files?.length) await avatars.remove(files.map((f) => user.id + '/' + f.name)).catch(() => {});
    await db.auth.signOut({ scope: 'local' }).catch(() => {});
    $('#step-confirm').classList.add('hidden');
    $('#step-done').classList.remove('hidden');
  } catch (_) {
    $('#msg-confirm').textContent = t('errDelete');
    busy(btn, false);
  }
};
