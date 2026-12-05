// 邀請朋友 https://snipertour.com/i/?c=VN482915（負責人 2026-12-05）
// - 不用登入：用公開金鑰讀邀請人的暱稱（公開資料），讀不到就只顯示邀請碼
// - 按鈕：Android 有裝 App 就直接打開；沒裝去 Google Play，並帶上邀請碼（App 第一次打開會自動填）
// - 所有文字用 textContent 放進去，不用 innerHTML
'use strict';
(function () {
  var SUPABASE_URL = 'https://zcvtqzjgmhsstbyzvuyo.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_avakZ2zeH7B5qfeaGYctCQ_Hkps52Lm'; // 公開金鑰（publishable），不是密鑰
  var PACKAGE = 'com.sniperbilliards.sniper_billiards';
  var m = /^\s*(?:VN)?\s*([0-9]{6,7})\s*$/i.exec(new URLSearchParams(location.search).get('c') || '');
  if (!m) return;
  var no = m[1];
  var store = 'https://play.google.com/store/apps/details?id=' + PACKAGE + '&referrer=' + encodeURIComponent('invite=VN' + no);
  var $ = function (id) { return document.getElementById(id); };
  $('code').textContent = 'VN ' + no;
  $('code-box').hidden = false;
  $('note').hidden = false;
  $('open').href = /Android/i.test(navigator.userAgent)
    ? 'intent://snipertour.com/i/?c=VN' + no + '#Intent;scheme=https;package=' + PACKAGE + ';S.browser_fallback_url=' + encodeURIComponent(store) + ';end'
    : store;
  fetch(SUPABASE_URL + '/rest/v1/profiles?select=display_name&status=eq.active&member_no=eq.' + no, { headers: { apikey: SUPABASE_KEY } })
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (rows) {
      var name = rows[0] && rows[0].display_name;
      if (name) $('title').textContent = name + ' mời bạn tham gia WQW';
    })
    .catch(function () {});
})();
