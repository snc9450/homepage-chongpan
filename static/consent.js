/* 쿠키 동의 띠 + 광고·분석 태그 자리 (B10 ①) — 네 사이트 공통 원본. tools/add_consent.py 가 sites/<사이트>/static/consent.js 로 복사.
   규칙: 동의 전에는 구글·네이버 태그를 아예 불러오지 않는다(필수만). 분석·광고는 따로 켜고 끈다.
   아이디(GA4·구글 애즈·네이버)는 static/ads-config.js 에만 — 공개값이며 대표님이 광고 계정에서 복사해 채운다. 비어 있으면 띠도 안 보이고 아무것도 안 불러온다.
   사람 정보는 읽지 않는다. 동의 기록은 이 브라우저(localStorage)에만 남고 서버로 보내지 않는다. */
(function () {
  "use strict";
  var C = window.CHN_ADS || {};
  var KEY = "chn_consent_v1";
  var has = !!(C.ga4 || C.gads || C.naver);
  function rd() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
  function wr(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  var st = rd();
  var loaded = {};

  function addScript(src) { var s = document.createElement("script"); s.async = true; s.src = src; document.head.appendChild(s); }
  function load(c) {
    if (!c) return;
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    if ((c.analytics || c.ads) && (C.ga4 || C.gads) && !loaded.g) {
      loaded.g = 1;
      var first = C.ga4 || C.gads;
      gtag("consent", "default", { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
      addScript("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(first));
      gtag("js", new Date());
      if (C.ga4 && c.analytics) gtag("config", C.ga4);
      if (C.gads && c.ads) gtag("config", C.gads);
      gtag("consent", "update", {
        analytics_storage: c.analytics ? "granted" : "denied",
        ad_storage: c.ads ? "granted" : "denied",
        ad_user_data: c.ads ? "granted" : "denied",
        ad_personalization: c.ads ? "granted" : "denied"
      });
    }
    if ((c.analytics || c.ads) && C.naver && !loaded.n) {
      loaded.n = 1;
      addScript("https://wcs.naver.net/wcslog.js");
      var tries = 0, t = setInterval(function () {
        if (window.wcs && window.wcs_do) {
          clearInterval(t);
          window.wcs_add = window.wcs_add || {}; window.wcs_add["wa"] = C.naver; window.wcs.inflow(); window.wcs_do();
        } else if (++tries > 40) clearInterval(t);
      }, 250);
    }
  }

  function css() {
    if (document.getElementById("chn-consent-css")) return;
    var s = document.createElement("style"); s.id = "chn-consent-css";
    s.textContent =
      "#chn-consent{position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483000;max-width:520px;margin:0 auto;background:var(--card,#fff);color:var(--ink,#111);border:1px solid var(--line-strong,#c8ccd4);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.25);padding:16px;font:15px/1.5 var(--font,system-ui,sans-serif)}" +
      "#chn-consent h2{font-size:16px;margin:0 0 6px}#chn-consent p{margin:0 0 10px;color:var(--muted,#555)}#chn-consent a{color:var(--accent-ink,#1a47c8)}" +
      "#chn-consent label{display:flex;gap:10px;align-items:center;min-height:44px}#chn-consent input{width:22px;height:22px;accent-color:var(--accent,#2f5ce8)}" +
      "#chn-consent .cc-b{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}" +
      "#chn-consent button{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid var(--line-strong,#c8ccd4);background:transparent;color:var(--ink,#111);font:inherit;font-weight:600;cursor:pointer}" +
      "#chn-consent button.cc-p{background:var(--accent-strong,#2f5ce8);border-color:var(--accent-strong,#2f5ce8);color:#fff}" +
      "#chn-consent button:focus-visible{outline:3px solid var(--focus,#2f5ce8);outline-offset:2px}" +
      "@media(max-width:760px){#chn-consent{bottom:calc(env(safe-area-inset-bottom,0px) + 76px)}}";
    document.head.appendChild(s);
  }

  function close() { var e = document.getElementById("chn-consent"); if (e) e.remove(); }
  function save(a, d) { var c = { analytics: !!a, ads: !!d, at: new Date().toISOString() }; wr(c); close(); load(c); }

  function open() {
    if (!has || document.getElementById("chn-consent")) return;
    css();
    var cur = rd() || {};
    var box = document.createElement("div");
    box.id = "chn-consent"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "쿠키 사용 선택");
    box.innerHTML =
      "<h2>쿠키 사용 선택</h2>" +
      "<p>사이트가 돌아가는 데 꼭 필요한 것만 기본으로 씁니다. 방문 통계와 광고 측정은 허락하신 경우에만 켜집니다. 전화번호·이름은 여기에 쓰이지 않습니다. <a href=\"/privacy/\">개인정보처리방침</a></p>" +
      "<label><input type=\"checkbox\" checked disabled> 필수 (항상 사용)</label>" +
      "<label><input type=\"checkbox\" id=\"cc-a\"" + (cur.analytics ? " checked" : "") + "> 방문 통계 (선택)</label>" +
      "<label><input type=\"checkbox\" id=\"cc-d\"" + (cur.ads ? " checked" : "") + "> 광고 측정 (선택)</label>" +
      "<div class=\"cc-b\"><button type=\"button\" class=\"cc-p\" id=\"cc-all\">모두 허용</button><button type=\"button\" id=\"cc-sel\">선택 저장</button><button type=\"button\" id=\"cc-no\">필수만</button></div>";
    document.body.appendChild(box);
    document.getElementById("cc-all").onclick = function () { save(1, 1); };
    document.getElementById("cc-no").onclick = function () { save(0, 0); };
    document.getElementById("cc-sel").onclick = function () { save(document.getElementById("cc-a").checked, document.getElementById("cc-d").checked); };
  }

  window.ChnConsent = { open: open, get: rd };
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest && e.target.closest("[data-consent-open]");
    if (t) { e.preventDefault(); open(); }
  });
  if (st) load(st);
  else if (has) { if (document.body) open(); else document.addEventListener("DOMContentLoaded", open); }
})();
