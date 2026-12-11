/* 정기점검 구독 패키지 관심 신청 (NIGHT_QUEUE D4 — 초안·숨김 쪽 /care/)
   지역 · 집 형태 · 관심 항목 · 연락처 → Supabase leads (payload.type 'care_interest', utm 유지)
   설정(config.js)이 비어 있으면 /api/lead 로, 그것도 안 되면 전화 안내.
   원본: sites/chongpan/static/care-lead.js — tools/build_care.py 가 bonsa 로 그대로 복사함. bonsa 쪽을 직접 고치지 마세요.
   ONLOOP(윤에스엔씨 구독 서비스)와 이름·데이터를 섞지 않음: 여기는 중앙난방 고객용 '정기점검'만. */
(function () {
  // 신호 약한 곳에서 접수 서버가 대답을 안 하면 12초 뒤 끊고 전화 안내로(상시④ 4호기 12/11, tools/qa/lead_timeout_check.js)
  function tfetch(u,o,ms){if(!window.AbortController)return fetch(u,o);var a=new AbortController(),t=setTimeout(function(){a.abort()},ms||12000);o=o||{};o.signal=a.signal;return fetch(u,o).then(function(r){clearTimeout(t);return r},function(e){clearTimeout(t);throw e})}

  const form = document.querySelector("form.care-form");
  if (!form) return;
  if (!window.ONLOOP && !document.querySelector('script[src*="static/config.js"]')) {
    const sc = document.createElement("script"); sc.src = "https://chn-heating.pages.dev/static/config.js"; document.head.appendChild(sc);
  }
  const DBSITE = location.hostname.indexOf("chn-boiler") > -1 ? "chongpan" : (form.dataset.dbsite || "bonsa");
  const msg = form.querySelector(".care-msg");
  const send = form.querySelector(".care-send");
  const phone = form.dataset.phone || "1577-9450";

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
    const home = (form.querySelector('input[name="home"]:checked') || {}).value || "";
    const wants = [...form.querySelectorAll('input[name="want"]:checked')].map(i => i.value);
    const tel = form.phone.value.trim();
    if (!region) { say("① 지역을 골라 주세요.", true); form.region.focus(); return; }
    if (!home) { say("② 집 난방 형태를 하나 골라 주세요.", true); form.querySelector('input[name="home"]').focus(); return; }
    if (tel.replace(/\D/g, "").length < 9) { say("④ 연락처를 숫자로 정확히 넣어 주세요.", true); form.phone.focus(); return; }
    const agree = form.querySelector("[data-consent]");
    if (agree && !agree.checked) { say("연락처 수집·이용에 동의해 주세요(정기점검 안내 연락에만 씁니다).", true); agree.focus(); return; }

    const data = { topic: "정기점검 관심 신청", region, home, wants, phone: tel };
    if (apt) data.apartment = apt;
    send.disabled = true; say("신청 중…");
    try {
      await save({ type: "care_interest", form: "care", site: form.dataset.site, page: location.pathname,
                   referrer: document.referrer, utm, track: (window.LeadTrack ? window.LeadTrack.get() : {}),
                   data, agree: true });
      const box = document.createElement("div");
      box.className = "care-done"; box.setAttribute("role", "status");
      box.innerHTML = "<strong>관심 신청이 접수되었습니다.</strong><p>정기점검 내용이 정해지면 먼저 연락드립니다. 지금 고장이라면 <a href=\"tel:" + phone + "\">" + phone + "</a> 로 바로 전화 주세요.</p>";
      form.replaceWith(box);
    } catch (err) {
      send.disabled = false;
      say("온라인 신청이 지금 연결되지 않습니다. 전화 " + phone + " 로 연락 주세요.", true);
    }
  });
})();
