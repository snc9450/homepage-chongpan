/* 광고 전환 추적 (G3) — 네 사이트 공통 원본. tools/add_track.py 가 sites/<사이트>/static/track.js 로 복사.
   하는 일: 주소의 utm_source·utm_medium·utm_campaign(·utm_term·utm_content)과 '첫 방문 페이지'를
   이 브라우저에 기억해 두었다가, 상담·사전예약 폼에 숨은 칸으로 넣고 window.LeadTrack.get() 으로 돌려준다.
   개인정보는 다루지 않는다(주소·유입 경로만). 저장이 막힌 브라우저에서는 조용히 이번 방문 값만 쓴다. */
(function () {
  "use strict";
  var KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];
  var CLICK = ["gclid", "n_keyword", "n_media"]; // 구글·네이버 광고 클릭 표시(있을 때만)
  var FIRST = "chn_track_first", LAST = "chn_track_last", SESS = "chn_track_landing";
  var DAYS30 = 30 * 24 * 3600 * 1000;

  function cut(v, n) { return String(v == null ? "" : v).slice(0, n || 120); }
  function rd(store, k) { try { return JSON.parse(window[store].getItem(k) || "null"); } catch (e) { return null; } }
  function wr(store, k, v) { try { window[store].setItem(k, JSON.stringify(v)); } catch (e) {} }
  function refHost() {
    try {
      if (!document.referrer) return "";
      var u = new URL(document.referrer);
      return u.hostname === location.hostname ? "" : u.hostname; // 같은 사이트 안 이동은 빼고 바깥 출처만
    } catch (e) { return ""; }
  }

  var qs; try { qs = new URLSearchParams(location.search); } catch (e) { qs = { get: function () { return null; } }; }
  var now = {}, hasUtm = false;
  KEYS.concat(CLICK).forEach(function (k) {
    var v = qs.get(k);
    if (v) { now[k] = cut(v, 100); if (KEYS.indexOf(k) > -1) hasUtm = true; }
  });
  var page = cut(location.pathname, 200), ref = refHost(), at = new Date().toISOString();

  // 4) 알게 된 경로 표시(F57): 주소 뒤 ?from=withhome 처럼 짧은 영문 이름이 붙어 들어오면 30일 동안 기억 → 상담 접수 track.from 으로 감.
  //    영문 소문자·숫자·_- 1~30자만 받는다(그 밖의 글자는 버림). 광고(utm)와 별개이고, 개인정보는 다루지 않는다.
  var FROMK = "chn_track_from", fromNow = "";
  try { var fv = (qs.get("from") || "").toLowerCase(); if (/^[a-z0-9_-]{1,30}$/.test(fv)) fromNow = fv; } catch (e) {}
  var fromRec = rd("localStorage", FROMK);
  if (fromNow) { fromRec = { v: fromNow, at: at }; wr("localStorage", FROMK, fromRec); }
  if (fromRec && (!fromRec.at || Date.now() - Date.parse(fromRec.at) > DAYS30)) fromRec = null;

  // 1) 처음 들어온 기록(지우기 전까지 그대로)
  var first = rd("localStorage", FIRST);
  if (!first) { first = { page: page, ref: ref, at: at, utm: hasUtm ? now : {} }; wr("localStorage", FIRST, first); }
  // 2) 마지막 광고 클릭(utm 이 붙은 방문, 30일 유효)
  var last = rd("localStorage", LAST);
  if (hasUtm) { last = { page: page, ref: ref, at: at, utm: now }; wr("localStorage", LAST, last); }
  if (last && (!last.at || Date.now() - Date.parse(last.at) > DAYS30)) last = null;
  // 3) 이번 방문에서 처음 연 페이지
  var landing = rd("sessionStorage", SESS);
  if (!landing) { landing = { page: page, ref: ref }; wr("sessionStorage", SESS, landing); }

  function get() {
    var u = (last && last.utm) || (first && first.utm) || {};
    var o = {};
    KEYS.concat(CLICK).forEach(function (k) { if (u[k]) o[k] = u[k]; });
    o.first_page = (first && first.page) || page;
    o.first_ref = (first && first.ref) || "";
    o.first_at = (first && first.at) || at;
    o.landing_page = landing.page;
    o.landing_ref = landing.ref || "";
    o.form_page = page;
    if (fromRec && fromRec.v) o.from = fromRec.v;
    return o;
  }

  // 숨은 칸: 검색창·로그인 폼(data-notrack, role=search, 비밀번호 칸)은 빼고 모든 폼에
  var HIDDEN = KEYS.concat(["first_page", "landing_page"]);
  function skip(f) {
    return f.hasAttribute("data-notrack") || f.getAttribute("role") === "search" || f.querySelector("input[type=password]");
  }
  function fill(f) {
    if (skip(f)) return;
    var t = get();
    HIDDEN.forEach(function (k) {
      var el = f.querySelector('input[type=hidden][name="' + k + '"]');
      if (!el) { el = document.createElement("input"); el.type = "hidden"; el.name = k; el.setAttribute("data-track", ""); f.appendChild(el); }
      el.value = t[k] || "";
    });
  }
  function fillAll() { [].forEach.call(document.querySelectorAll("form"), fill); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fillAll); else fillAll();
  // 폼 스크립트보다 먼저(캡처 단계) 한 번 더 채움 — 나중에 생긴 폼·reset 된 폼도 포함
  document.addEventListener("submit", function (e) { if (e.target && e.target.tagName === "FORM") fill(e.target); }, true);

  // 전화·카톡 누름 = 광고 전환(B13 ③). 전화번호 칸·고객 정보는 읽지 않고 '무엇을 눌렀는지·어느 페이지인지'만 dataLayer 에 넣는다.
  // 구글 태그(GA4·구글 애즈)나 네이버 프리미엄 로그분석이 붙으면 이 이벤트를 그대로 전환으로 쓴다(지금은 태그가 없어도 오류 없음).
  function kindOf(a) {
    var h = (a.getAttribute("href") || "").toLowerCase();
    if (h.indexOf("tel:") === 0) return "phone_click";
    if (h.indexOf("pf.kakao.com") > -1 || h.indexOf("open.kakao.com") > -1 || h.indexOf("talk.kakao") > -1) return "kakao_click";
    if (h.indexOf("sms:") === 0) return "sms_click";
    return "";
  }
  document.addEventListener("click", function (e) {
    try {
      var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
      if (!a) return;
      var kind = kindOf(a);
      if (!kind) return;
      var t = get();
      var ev = { event: kind, page: location.pathname, utm_source: t.utm_source || "", utm_campaign: t.utm_campaign || "", utm_term: t.utm_term || "" };
      (window.dataLayer = window.dataLayer || []).push(ev);
      try { document.dispatchEvent(new CustomEvent("chn:conversion", { detail: ev })); } catch (x) {}
    } catch (err) {}
  }, true);

  window.LeadTrack = { get: get };
})();
