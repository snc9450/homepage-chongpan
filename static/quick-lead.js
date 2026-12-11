/* 첫 화면 3칸 빠른 접수 (NIGHT_QUEUE D1, DESIGN.md 2장 '견적 폼 3칸 이내')
   지역 · 증상 · 연락처 → Supabase leads (payload.type 'quick', utm 유지, M4 긴급도 분류 함께 저장)
   설정(config.js)이 비어 있으면 /api/lead 로, 그것도 안 되면 전화 안내를 보여 줌.
   원본: sites/chongpan/static/quick-lead.js — tools/apply_quick.py 가 bonsa 로 그대로 복사함. 직접 bonsa 쪽을 고치지 마세요. */
(function () {
  // 신호 약한 곳에서 접수 서버가 대답을 안 하면 12초 뒤 끊고 전화 안내로(상시④ 4호기 12/11, tools/qa/lead_timeout_check.js)
  function tfetch(u,o,ms){if(!window.AbortController)return fetch(u,o);var a=new AbortController(),t=setTimeout(function(){a.abort()},ms||12000);o=o||{};o.signal=a.signal;return fetch(u,o).then(function(r){clearTimeout(t);return r},function(e){clearTimeout(t);throw e})}

  const form = document.querySelector("form.qk-form");
  if (!form) return;
  if (!window.ONLOOP && !document.querySelector('script[src*="static/config.js"]')) {
    const sc = document.createElement("script"); sc.src = "https://chn-heating.pages.dev/static/config.js"; document.head.appendChild(sc);
  }
  const DBSITE = location.hostname.indexOf("chn-boiler") > -1 ? "chongpan" : (form.dataset.dbsite || "bonsa");
  const msg = form.querySelector(".qk-msg");
  const send = form.querySelector(".qk-send");
  const phone = form.dataset.phone || "1577-9450";

  let URG = null;
  import("/static/urgency-lib.js").then(m => { URG = m; }).catch(() => {});

  const qs = new URLSearchParams(location.search);
  const utm = {};
  ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"].forEach(k => { if (qs.get(k)) utm[k] = qs.get(k).slice(0, 80); });
  const apt = (qs.get("apt") || "").slice(0, 40);
  if (apt) utm.apt = apt;

  async function save(body) {
    const c = window.ONLOOP || {};
    if (c.url && c.anon) {
      try {
        const r = await tfetch(c.url.replace(/\/$/, "") + "/rest/v1/leads", { method: "POST",
          headers: { apikey: c.anon, "Content-Type": "application/json", Prefer: "return=minimal" },
          body: JSON.stringify({ site: DBSITE, payload: body }) });
        if (r.ok) return "db";
      } catch (e) { /* 아래 /api/lead 로 */ }
    }
    const r2 = await tfetch("/api/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r2.ok) throw new Error(String(r2.status));
    return "api";
  }

  function say(t, bad) { msg.textContent = t; msg.classList.toggle("bad", !!bad); }

  form.addEventListener("change", () => say(""));
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (form.website && form.website.value) return; // 스팸 봇
    const region = form.region.value;
    const sym = (form.querySelector('input[name="symptom"]:checked') || {}).value || "";
    const tel = form.phone.value.trim();
    if (!region) { say("① 지역을 골라 주세요.", true); form.region.focus(); return; }
    if (!sym) { say("② 증상을 하나 눌러 주세요.", true); form.querySelector('input[name="symptom"]').focus(); return; }
    if (tel.replace(/\D/g, "").length < 9) { say("③ 연락처를 숫자로 정확히 넣어 주세요.", true); form.phone.focus(); return; }
    const agree = form.querySelector("[data-consent]");
    if (agree && !agree.checked) { say("연락처 수집·이용에 동의해 주세요(상담 연락에만 씁니다).", true); agree.focus(); return; }

    const data = { topic: "빠른 접수: " + sym, region, symptoms: [sym], phone: tel };
    if (apt) data.apartment = apt;
    const u = URG ? URG.classify(data) : null;
    send.disabled = true; say("접수 중…");
    try {
      await save({ type: "quick", form: "quick", site: form.dataset.site, page: location.pathname,
                   referrer: document.referrer, utm, track: (window.LeadTrack ? window.LeadTrack.get() : {}),
                   data, agree: true, urgency: u ? { level: u.level, reasons: u.reasons.map(r => r.key) } : undefined });
      done(u);
    } catch (err) {
      send.disabled = false;
      say("온라인 접수가 지금 연결되지 않습니다. 전화 " + phone + " 로 연락 주세요.", true);
      const a = form.querySelector(".qk-call"); if (a) a.hidden = false;
    }
  });

  function done(u) {
    const red = u && u.level === "red";
    if (!red && form.dataset.thanks) { location.href = form.dataset.thanks + "?f=quick"; return; }
    const box = document.createElement("div");
    box.className = "qk-done"; box.setAttribute("role", "status");
    box.innerHTML = "<strong>접수되었습니다.</strong><p>영업시간 기준 빠르게 전화드립니다. 급하시면 <a href=\"tel:" + phone + "\">" + phone + "</a></p>"
      + (red ? URG.safetyNotice(u.reasons).map(t => "<p class=\"qk-warn\">" + t + "</p>").join("") : "");
    form.replaceWith(box);
  }
})();
