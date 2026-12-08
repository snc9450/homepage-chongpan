/* D2 — 하단 바 카톡 자리 · 대리점 표기 자리 · 운영 한 줄 (chongpan·bonsa 공통, 원본은 chongpan/static, tools/apply_d2.py 가 bonsa 로 복사)
   값은 chn-heating 의 static/config.js (window.ONLOOP) 에서 읽는다. 대표님이 채우는 칸:
     kakaoChannelUrl : 카카오톡 채널 주소(https://pf.kakao.com/… 처럼 https 로 시작) → 하단 바 3칸(전화·카톡·견적)
     dealerLabel     : 대리점 증빙에 적힌 정확한 이름 → 첫 화면 제목 위 작은 표기
     operatorLine    : 예) '운영: 중앙난방시설관리' → 바닥글·회사 소개에 한 줄
   비어 있으면 아무것도 바꾸지 않는다(지금 화면 그대로).
   '공식' 이 들어간 표기는 화면에 내지 않는다(규칙 4 — 증빙 확인 전 금지, audit.py 도 경고). */
(function () {
  "use strict";
  var CFG_URL = "https://chn-heating.pages.dev/static/config.js";
  var BANNED = /공식/;

  function txt(v) { return typeof v === "string" ? v.trim() : ""; }

  function css() {
    if (document.getElementById("d2-slots-css")) return;
    var s = document.createElement("style");
    s.id = "d2-slots-css";
    s.textContent =
      ".dock.dock-3 a.kakao.sub{background:#FEE500;color:#191919;border-color:#FEE500}" +
      ".dealer-tag{display:inline-block;margin:0 0 .5rem;padding:.25rem .7rem;border:1px solid currentColor;border-radius:999px;font-size:.9rem;font-weight:600;line-height:1.4;opacity:.92}" +
      ".foot .op-line{display:block}";
    document.head.appendChild(s);
  }

  function kakao(url) {
    if (!/^https:\/\/[^\s"'<>]+$/.test(url)) { console.warn("[D2] kakaoChannelUrl 은 https:// 로 시작해야 합니다"); return; }
    var docks = document.querySelectorAll(".dock");
    for (var i = 0; i < docks.length; i++) {
      var d = docks[i];
      if (d.querySelector("a.kakao")) continue;
      var a = document.createElement("a");
      a.className = "sub kakao";
      a.href = url; a.target = "_blank"; a.rel = "noopener";
      a.textContent = "카톡";
      a.setAttribute("aria-label", "카카오톡 상담(새 창)");
      var tel = d.querySelector('a[href^="tel:"]');
      if (tel && tel.nextSibling) d.insertBefore(a, tel.nextSibling); else if (tel) d.appendChild(a); else d.insertBefore(a, d.firstChild);
      d.classList.add("dock-3");
    }
  }

  function dealer(label) {
    if (BANNED.test(label)) { console.warn("[D2] dealerLabel 에 '공식' 이 있어 표시하지 않습니다(증빙 확인 전 금지)"); return; }
    if (document.querySelector(".dealer-tag")) return;
    var hero = document.querySelector('section[aria-label="첫 화면"], .v3-hero');
    if (!hero) return; // 첫 화면(히어로)이 있는 쪽에만
    var h1 = hero.querySelector("h1");
    if (!h1) return;
    var p = document.createElement("p");
    p.className = "dealer-tag";
    p.textContent = label;
    h1.parentNode.insertBefore(p, h1);
  }

  function operator(line) {
    if (BANNED.test(line)) { console.warn("[D2] operatorLine 에 '공식' 이 있어 표시하지 않습니다"); return; }
    var w = document.querySelector("footer.foot .wrap, footer .wrap");
    if (w && !w.querySelector(".op-line")) {
      var s = document.createElement("span");
      s.className = "op-line";
      s.textContent = line;
      var grp = w.querySelector(".grp");
      if (grp) w.insertBefore(s, grp); else w.appendChild(s);
    }
    // 회사 소개 쪽: 기본 정보(상호가 있는 dl) 바로 아래 한 줄
    if (/\/about\/?(index\.html)?$/.test(location.pathname) && !document.querySelector(".op-line-about")) {
      var dts = document.querySelectorAll("main dt");
      for (var i = 0; i < dts.length; i++) {
        if (dts[i].textContent.trim() === "상호") {
          // 상호 줄 바로 아래에 같은 모양 한 줄: '운영: 중앙난방시설관리' → dt 운영 / dd 중앙난방시설관리
          var row = dts[i].parentNode; // <div><dt>상호</dt><dd>…</dd></div>
          var m = line.match(/^\s*([^:：]{1,8})\s*[:：]\s*(.+)$/);
          var nr = document.createElement(row.tagName === "DL" ? "span" : row.tagName);
          nr.className = "op-line-about";
          var dt = document.createElement("dt"), dd = document.createElement("dd");
          dt.textContent = m ? m[1] : "운영"; dd.textContent = m ? m[2] : line;
          if (row.tagName === "DL") { row.insertBefore(dd, dts[i].nextElementSibling ? dts[i].nextElementSibling.nextSibling : null); row.insertBefore(dt, dd); dt.className = dd.className = "op-line-about"; }
          else { nr.appendChild(dt); nr.appendChild(dd); row.parentNode.insertBefore(nr, row.nextSibling); }
          break;
        }
      }
    }
  }

  function run() {
    var c = window.ONLOOP || {};
    var k = txt(c.kakaoChannelUrl), dl = txt(c.dealerLabel), op = txt(c.operatorLine);
    if (!k && !dl && !op) return; // 비어 있으면 지금 화면 그대로
    css();
    if (k) kakao(k);
    if (dl) dealer(dl);
    if (op) operator(op);
  }

  function start() {
    if (window.ONLOOP) { run(); return; }
    var have = document.querySelector('script[src*="static/config.js"]');
    if (have) { have.addEventListener("load", run); setTimeout(run, 1500); return; }
    var sc = document.createElement("script");
    sc.src = CFG_URL; sc.onload = run;
    document.head.appendChild(sc);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
