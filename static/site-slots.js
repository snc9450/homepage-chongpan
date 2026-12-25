/* D2 — 하단 바 카톡 자리 · 대리점 표기 자리 · 운영 한 줄 (chongpan·bonsa 공통, 원본은 chongpan/static, tools/apply_d2.py 가 bonsa 로 복사)
   값은 chn-heating 의 static/config.js (window.ONLOOP) 에서 읽는다. 대표님이 채우는 칸:
     kakaoChannelUrl : 카카오톡 채널 주소(https://pf.kakao.com/… 처럼 https 로 시작) → 하단 바 3칸(전화·카톡·견적)
     dealerLabel     : 쓰지 않음(W9, 12/9 대표님 — 대리점은 별도 사업자, 중앙난방 사이트엔 대리점 표기 안 함). 채워도 화면에 안 나온다.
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
      a.setAttribute("aria-label", "카톡 — 카카오톡 상담(새 창)"); // 보이는 글자 '카톡'을 이름 앞에(음성 조작 '카톡 누르기' — WCAG 2.5.3)
      var tel = d.querySelector('a[href^="tel:"]');
      if (tel && tel.nextSibling) d.insertBefore(a, tel.nextSibling); else if (tel) d.appendChild(a); else d.insertBefore(a, d.firstChild);
      d.classList.add("dock-3");
    }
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

  // BIZ — 바닥글 '상호 · 대표' 줄 바로 아래 사업자 정보 한 줄(전자상거래 화면 표시용). 값은 config.js 의 bizNo·mailOrderNo(대표님이 채움).
  //   bizNo: 사업자등록번호 '000-00-00000' 꼴만 / mailOrderNo: 통신판매업 신고번호(예 '제2026-서울금천-0000호' 꼴, 숫자 포함 4~40자)
  //   꼴이 틀리면 표시하지 않고 콘솔에 안내만. 둘 다 비면 아무것도 안 바꿈(지금 화면 그대로).
  var BIZ_RX = /^\d{3}-\d{2}-\d{5}$/;
  var ORDER_RX = /^(?=.*\d)[0-9가-힣A-Za-z\-\s]{4,40}$/;
  function bizInfo(no, order) {
    if (no && !BIZ_RX.test(no)) { console.warn("[BIZ] bizNo 는 000-00-00000 꼴이어야 합니다 — 표시 안 함"); no = ""; }
    if (order && (!ORDER_RX.test(order) || BANNED.test(order))) { console.warn("[BIZ] mailOrderNo 꼴이 맞지 않아 표시 안 함"); order = ""; }
    if (!no && !order) return;
    var w = document.querySelector("footer.foot .wrap, footer .wrap");
    if (!w || w.querySelector(".biz-line")) return;
    var parts = [];
    if (no) parts.push("사업자등록번호 " + no);
    if (order) parts.push("통신판매업 신고 " + order);
    var s = document.createElement("span");
    s.className = "biz-line";
    s.textContent = parts.join(" · ");
    var spans = w.querySelectorAll("span"), anchor = null;
    for (var i = 0; i < spans.length; i++) if (/^\s*상호\s/.test(spans[i].textContent)) { anchor = spans[i]; break; }
    if (anchor) anchor.insertAdjacentElement("afterend", s);
    else { var grp = w.querySelector(".grp"); if (grp) w.insertBefore(s, grp); else w.appendChild(s); }
  }

  function run() {
    var c = window.ONLOOP || {};
    var k = txt(c.kakaoChannelUrl), dl = txt(c.dealerLabel), op = txt(c.operatorLine);
    if (dl) console.warn("[W9] dealerLabel 은 쓰지 않습니다 — 중앙난방 사이트에는 대리점 표기를 내지 않습니다(대리점은 별도 사업자)");
    bizInfo(txt(c.bizNo), txt(c.mailOrderNo));
    if (!k && !op) return; // 비어 있으면 지금 화면 그대로
    css();
    if (k) kakao(k);
    if (op) operator(op);
  }

  // U1 — 하단 바 '견적' 옆에 '예약'(/booking/). 설정값과 상관없이 늘 붙임, 예약 쪽 자신에는 안 붙임.
  function booking() {
    if (/\/booking\/?(index\.html)?$/.test(location.pathname)) return;
    var docks = document.querySelectorAll(".dock");
    for (var i = 0; i < docks.length; i++) {
      var d = docks[i];
      if (d.querySelector("a.book")) continue;
      var a = document.createElement("a");
      a.className = "sub book";
      a.href = "/booking/";
      a.textContent = "예약";
      a.setAttribute("aria-label", "방문 예약");
      var main = d.querySelector('a.main:not([href^="tel:"])');  // 블로그 글은 전화가 맨 앞 큰 단추(12/25) — 그때는 예약을 맨 뒤에
      if (main) d.insertBefore(a, main); else d.appendChild(a);
      d.classList.add("dock-book");
    }
    if (!document.getElementById("u1-book-css")) {
      var s = document.createElement("style");
      s.id = "u1-book-css";
      s.textContent = ".dock.dock-book a{padding-inline:.3rem;white-space:nowrap}.dock.dock-book a.book{flex:.8}";
      document.head.appendChild(s);
    }
  }

  // U1a — 지역 칸에서 '그 밖의 지역'(서울·경기·인천 밖)을 고르면 접수 전에 안내 한 줄.
  // 막지 않는다(신청은 그대로 받음). 가스 냄새는 지역과 상관없이 먼저 할 일. 설정값과 상관없이 늘 붙임.
  var OUT_AREA = "기타 지역";
  function areaNote() {
    var sels = document.querySelectorAll("select");
    for (var i = 0; i < sels.length; i++) (function (sel) {
      if (sel.getAttribute("data-area-note") || !sel.querySelector('option[value="' + OUT_AREA + '"]')) return;
      sel.setAttribute("data-area-note", "1");
      var form = sel.form || sel.closest("form");
      var ph = (form && form.getAttribute("data-phone")) || "1577-9450";
      var box = document.createElement("p");
      box.className = "area-note";
      box.id = (sel.id || "area" + i) + "-note";
      box.setAttribute("role", "status");
      box.hidden = true;
      sel.insertAdjacentElement("afterend", box);
      function show() {
        var out = sel.value === OUT_AREA;
        if (out === !box.hidden) return;
        box.hidden = !out;
        box.textContent = "";
        if (!out) { sel.removeAttribute("aria-describedby"); return; }
        var b = document.createElement("b");
        b.textContent = "서울·경기·인천 밖이신가요?";
        box.appendChild(b);
        box.appendChild(document.createTextNode(" 출장 가능 여부를 먼저 확인해 전화드려요. 신청은 그대로 보내셔도 됩니다. 바로 묻고 싶으면 "));
        var a = document.createElement("a");
        a.href = "tel:" + ph; a.textContent = "전화 " + ph;
        box.appendChild(a);
        var g = document.createElement("span");
        g.className = "area-note-gas";
        g.textContent = "가스 냄새가 나면 지역과 상관없이 밸브를 잠그고 창문을 연 뒤 119·도시가스 회사에 먼저 연락하세요.";
        box.appendChild(g);
        sel.setAttribute("aria-describedby", box.id);
      }
      sel.addEventListener("change", show);
      sel.addEventListener("input", show);
      // 뒤로 가기·새로 고침 때 브라우저가 고른 값을 되살려도 change 가 오지 않음 → 몇 번 다시 확인
      window.addEventListener("pageshow", function () { show(); setTimeout(show, 300); });
      window.addEventListener("load", function () { setTimeout(show, 300); });
      if (form) form.addEventListener("reset", function () { setTimeout(show, 0); });
      show();
      setTimeout(show, 300);
    })(sels[i]);
    if (!document.getElementById("u1a-area-css")) {
      var s = document.createElement("style");
      s.id = "u1a-area-css";
      s.textContent = ".area-note{margin:.5rem 0 0;padding:.65rem .8rem;border:1px solid var(--line,#d9d9d9);border-left:4px solid var(--accent,#c2410c);border-radius:10px;background:var(--surface,#fff);color:var(--ink,#1a1a1a);font-size:15px;line-height:1.55}" +
        ".area-note a{font-weight:700;color:inherit;text-decoration:underline}.area-note-gas{display:block;margin-top:.35rem;color:var(--muted,#555)}";
      document.head.appendChild(s);
    }
  }

  function start() {
    booking();
    areaNote();
    if (window.ONLOOP) { run(); return; }
    var have = document.querySelector('script[src*="static/config.js"]');
    if (have) { have.addEventListener("load", run); setTimeout(run, 1500); return; }
    var sc = document.createElement("script");
    sc.src = CFG_URL; sc.onload = run;
    document.head.appendChild(sc);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
