// 越南農曆（胡玉德 Hồ Ngọc Đức 的天文算法，時區 GMT+7）
// 節慶行事曆用：Tết（正月初一）、雄王祭祖（三月初十）、中秋（八月十五）每年的國曆日期。
// 越南農曆和中國農曆有少數年份不同（時區不一樣，例如 1985 年的 Tết），所以一定要用 GMT+7 算。
// 瀏覽器：window.VnLunar；Node（測試）：globalThis.VnLunar
(function (root) {
  const TZ = 7;
  const PI = Math.PI;
  const INT = Math.floor;

  function jdFromDate(dd, mm, yy) {
    const a = INT((14 - mm) / 12);
    const y = yy + 4800 - a;
    const m = mm + 12 * a - 3;
    let jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - INT(y / 100) + INT(y / 400) - 32045;
    if (jd < 2299161) jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - 32083;
    return jd;
  }

  function jdToDate(jd) {
    let a, b, c;
    if (jd > 2299160) {
      a = jd + 32044;
      b = INT((4 * a + 3) / 146097);
      c = a - INT((b * 146097) / 4);
    } else {
      b = 0;
      c = jd + 32082;
    }
    const d = INT((4 * c + 3) / 1461);
    const e = c - INT((1461 * d) / 4);
    const m = INT((5 * e + 2) / 153);
    const day = e - INT((153 * m + 2) / 5) + 1;
    const month = m + 3 - 12 * INT(m / 10);
    const year = b * 100 + d - 4800 + INT(m / 10);
    return [day, month, year];
  }

  // 第 k 個新月（從 1900-01-01 起算）的儒略日
  function newMoon(k) {
    const T = k / 1236.85;
    const T2 = T * T, T3 = T2 * T;
    const dr = PI / 180;
    let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
    Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
    const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
    const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
    const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
    let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
    C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
    C1 = C1 - 0.0004 * Math.sin(dr * 3 * Mpr);
    C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
    C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
    C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
    C1 = C1 + 0.0010 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
    let deltat;
    if (T < -11) deltat = 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3;
    else deltat = -0.000278 + 0.000265 * T + 0.000262 * T2;
    return Jd1 + C1 - deltat;
  }

  function sunLongitude(jdn) {
    const T = (jdn - 2451545.0) / 36525;
    const T2 = T * T;
    const dr = PI / 180;
    const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
    const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
    let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
    DL = DL + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
    let L = (L0 + DL) * dr;
    L = L - PI * 2 * INT(L / (PI * 2));
    return L;
  }

  const getNewMoonDay = (k) => INT(newMoon(k) + 0.5 + TZ / 24);
  const getSunLongitude = (dayNumber) => INT((sunLongitude(dayNumber - 0.5 - TZ / 24) / PI) * 6);

  function getLunarMonth11(yy) {
    const off = jdFromDate(31, 12, yy) - 2415021;
    const k = INT(off / 29.530588853);
    let nm = getNewMoonDay(k);
    if (getSunLongitude(nm) >= 9) nm = getNewMoonDay(k - 1);
    return nm;
  }

  function getLeapMonthOffset(a11) {
    const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5);
    let last = 0;
    let i = 1;
    let arc = getSunLongitude(getNewMoonDay(k + i));
    do {
      last = arc;
      i++;
      arc = getSunLongitude(getNewMoonDay(k + i));
    } while (arc !== last && i < 14);
    return i - 1;
  }

  // 農曆 → 國曆。回傳 [日, 月, 年]，不存在回 [0, 0, 0]
  function lunarToSolar(lunarDay, lunarMonth, lunarYear, lunarLeap = 0) {
    let a11, b11;
    if (lunarMonth < 11) {
      a11 = getLunarMonth11(lunarYear - 1);
      b11 = getLunarMonth11(lunarYear);
    } else {
      a11 = getLunarMonth11(lunarYear);
      b11 = getLunarMonth11(lunarYear + 1);
    }
    const k = INT(0.5 + (a11 - 2415021.076998695) / 29.530588853);
    let off = lunarMonth - 11;
    if (off < 0) off += 12;
    if (b11 - a11 > 365) {
      const leapOff = getLeapMonthOffset(a11);
      let leapMonth = leapOff - 2;
      if (leapMonth < 0) leapMonth += 12;
      if (lunarLeap !== 0 && lunarMonth !== leapMonth) return [0, 0, 0];
      if (lunarLeap !== 0 || off >= leapOff) off += 1;
    }
    const monthStart = getNewMoonDay(k + off);
    return jdToDate(monthStart + lunarDay - 1);
  }

  const pad = (n) => String(n).padStart(2, '0');
  // 'YYYY-MM-DD'（越南日期）
  function lunarDate(lunarDay, lunarMonth, lunarYear) {
    const [d, m, y] = lunarToSolar(lunarDay, lunarMonth, lunarYear);
    return `${y}-${pad(m)}-${pad(d)}`;
  }

  // 越南生肖（第 4 個是 Mèo 貓，不是兔；第 2 個 Sửu 是水牛）
  const CAN = ['Canh', 'Tân', 'Nhâm', 'Quý', 'Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ'];
  const CHI = ['Thân', 'Dậu', 'Tuất', 'Hợi', 'Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi'];
  const ANIMAL = {
    Tý: ['rat', 'Chuột', '鼠'], Sửu: ['buffalo', 'Trâu', '牛'], Dần: ['tiger', 'Hổ', '虎'], Mão: ['cat', 'Mèo', '貓'],
    Thìn: ['dragon', 'Rồng', '龍'], Tỵ: ['snake', 'Rắn', '蛇'], Ngọ: ['horse', 'Ngựa', '馬'], Mùi: ['goat', 'Dê', '羊'],
    Thân: ['monkey', 'Khỉ', '猴'], Dậu: ['rooster', 'Gà', '雞'], Tuất: ['dog', 'Chó', '狗'], Hợi: ['pig', 'Heo', '豬'],
  };
  function zodiac(lunarYear) {
    const can = CAN[lunarYear % 10];
    const chi = CHI[lunarYear % 12];
    const [code, vi, zh] = ANIMAL[chi];
    return { code, name_vi: `${can} ${chi}`, animal_vi: vi, animal_zh: zh };
  }

  const addDays = (iso, n) => {
    const t = new Date(iso + 'T00:00:00Z');
    t.setUTCDate(t.getUTCDate() + n);
    return t.toISOString().slice(0, 10);
  };

  // 一年的越南節慶行事曆（國曆 year 那一年裡會發生的）。start/end 是建議的場景期間（越南日期，含頭尾）
  function calendar(year) {
    const tet = lunarDate(1, 1, year);
    const z = zodiac(year);
    const fixed = (code, scene, m, d, before, after, vi, zh, en) => ({
      code, scene, date: `${year}-${pad(m)}-${pad(d)}`,
      start: addDays(`${year}-${pad(m)}-${pad(d)}`, -before), end: addDays(`${year}-${pad(m)}-${pad(d)}`, after),
      name: { vi, zh, en }, lunar: false,
    });
    const lunar = (code, scene, iso, before, after, vi, zh, en) => ({
      code, scene, date: iso, start: addDays(iso, -before), end: addDays(iso, after), name: { vi, zh, en }, lunar: true,
    });
    return [
      fixed('new_year_day', 'new_year', 1, 1, 0, 1, 'Tết Dương lịch', '元旦', "New Year's Day"),
      { ...lunar('tet', 'tet', tet, 10, 6, `Tết Nguyên Đán ${z.name_vi}`, `農曆新年（${z.animal_zh}年）`, `Lunar New Year (${z.code})`), zodiac: z },
      fixed('valentine', 'flowers', 2, 14, 1, 0, 'Lễ Tình nhân', '情人節', "Valentine's Day"),
      fixed('women_0308', 'flowers', 3, 8, 1, 0, 'Quốc tế Phụ nữ 8/3', '國際婦女節', "International Women's Day"),
      lunar('hung_kings', 'generic', lunarDate(10, 3, year), 1, 0, 'Giỗ Tổ Hùng Vương', '雄王祭祖日', 'Hung Kings Commemoration'),
      fixed('reunification', 'national_day', 4, 30, 1, 1, 'Ngày Thống nhất 30/4', '越南統一日', 'Reunification Day'),
      fixed('labour', 'generic', 5, 1, 0, 0, 'Quốc tế Lao động 1/5', '勞動節', 'Labour Day'),
      fixed('children', 'generic', 6, 1, 0, 0, 'Quốc tế Thiếu nhi 1/6', '國際兒童節', "Children's Day"),
      fixed('national_day', 'national_day', 9, 2, 1, 1, 'Quốc khánh 2/9', '越南國慶', 'National Day'),
      lunar('mid_autumn', 'mid_autumn', lunarDate(15, 8, year), 7, 1, 'Tết Trung Thu', '中秋節', 'Mid-Autumn Festival'),
      fixed('women_2010', 'flowers', 10, 20, 1, 0, 'Phụ nữ Việt Nam 20/10', '越南婦女節', "Vietnamese Women's Day"),
      fixed('halloween', 'halloween', 10, 31, 7, 0, 'Halloween', '萬聖節', 'Halloween'),
      fixed('teachers', 'flowers', 11, 20, 1, 0, 'Nhà giáo Việt Nam 20/11', '越南教師節', "Teachers' Day"),
      fixed('christmas', 'christmas', 12, 25, 24, 4, 'Giáng sinh', '聖誕節', 'Christmas'),
      fixed('new_year_eve', 'new_year', 12, 31, 1, 0, 'Đón Giao thừa', '跨年', "New Year's Eve"),
    ].sort((a, b) => a.start.localeCompare(b.start));
  }

  root.VnLunar = { lunarToSolar, lunarDate, zodiac, calendar };
})(typeof window !== 'undefined' ? window : globalThis);
