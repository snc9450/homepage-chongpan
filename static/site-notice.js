/* F50 2단계 — 공지 띠 · 특가 한 줄 · 쉬는 날 안내 · 영업시간 칸 (네 사이트 공통)
   값은 /static/site-settings.json (원본 content/site-settings.json) 에서 읽는다. 값이 비어 있으면 아무것도 보이지 않는다.
   - notice_band.on 이 true 이고 text 가 있을 때만 공지 한 줄.
   - special.text 가 있으면 특가 한 줄.
   - closed_days.dates 에 오늘 또는 앞으로 7일 안의 날이 있으면 「M월 D일(요일)은 쉬는 날입니다.」 (사실만, 약속 문구 없음).
   - hours.text 는 data-site-text="hours" 칸이 있는 쪽에만 채운다.
   '공식' 이 든 글은 내지 않는다(규칙 4). 글은 textContent 로만 넣는다. 설정을 못 읽으면 아무것도 하지 않는다.
   긴급(가스·일산화탄소·누수) 띠와 전화 단추는 건드리지 않는다 — 이 띠는 그 아래에 붙는다.
   원본: sites/chongpan/static/site-notice.js — tools/apply_site_notice.py 가 다른 사이트로 그대로 복사함. 다른 곳을 직접 고치지 마세요. */
(function () {
  "use strict";
  var BANNED = /공식/;
  function t(v) { return typeof v === "string" ? v.trim() : ""; }
  function ok(v) { return v && !BANNED.test(v) ? v : ""; }
  var DAYS = ["일", "월", "화", "수", "목", "금", "토"];

  function closedLine(dates, now) {
    var seoul = new Date(now + 9 * 3600 * 1000), base = Date.UTC(seoul.getUTCFullYear(), seoul.getUTCMonth(), seoul.getUTCDate());
    var hit = [];
    for (var i = 0; i < (dates || []).length; i++) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dates[i] || ""); if (!m) continue;
      var d = Date.UTC(+m[1], +m[2] - 1, +m[3]), gap = Math.round((d - base) / 864e5);
      if (gap >= 0 && gap <= 7) hit.push({ gap: gap, d: new Date(d) });
    }
    hit.sort(function (a, b) { return a.gap - b.gap; });
    if (!hit.length) return "";
    var x = hit[0], md = (x.d.getUTCMonth() + 1) + "월 " + x.d.getUTCDate() + "일(" + DAYS[x.d.getUTCDay()] + ")";
    return (x.gap === 0 ? "오늘 " : "") + md + "은 쉬는 날입니다.";
  }

  function lines(s, now) {
    var out = [], nb = s.notice_band || {}, sp = s.special || {}, cd = s.closed_days || {};
    if (nb.on === true && ok(t(nb.text))) out.push(ok(t(nb.text)));
    if (ok(t(sp.text))) out.push(ok(t(sp.text)));
    var c = closedLine(cd.dates, now); if (c) out.push(c);
    return out;
  }

  function css() {
    if (document.getElementById("site-notice-css")) return;
    var s = document.createElement("style"); s.id = "site-notice-css";
    s.textContent = "#site-notice{margin:0;padding:.5rem 1rem;background:#fff4d6;color:#3a2b00;border-bottom:1px solid #e8d49a;font-size:.9375rem;line-height:1.5;text-align:center}#site-notice p{margin:0}";
    document.head.appendChild(s);
  }

  function show(s) {
    var L = lines(s, Date.now());
    var old = document.getElementById("site-notice"); if (old) old.remove();
    if (L.length && document.body) {
      css();
      var a = document.createElement("aside"); a.id = "site-notice"; a.setAttribute("aria-label", "안내");
      L.forEach(function (x) { var p = document.createElement("p"); p.textContent = x; a.appendChild(p); });
      var anchor = document.getElementById("fz-band") || document.getElementById("urgent-band") || document.getElementById("top-band");
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(a, anchor.nextSibling); else document.body.insertBefore(a, document.body.firstChild);
    }
    var h = ok(t((s.hours || {}).text)), slots = document.querySelectorAll('[data-site-text="hours"]');
    for (var i = 0; i < slots.length; i++) { if (h) { slots[i].textContent = h; slots[i].hidden = false; } else slots[i].hidden = true; }
  }

  try {
    fetch("/static/site-settings.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j) show(j); }).catch(function () { /* 못 읽으면 아무것도 안 함 */ });
  } catch (e) { /* fetch 없는 옛 브라우저 */ }
})();
