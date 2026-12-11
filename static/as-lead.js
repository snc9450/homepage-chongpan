/* 시공 고객 A/S 요청 (NIGHT_QUEUE AS1 — 초안·숨김 쪽 /as/, 자동화 점검표 9번 'A/S 접수가 전화뿐' 채우기)
   지역 · 시공 시기 · 증상(+에러코드) · 연락처 → Supabase leads (payload.type 'as_request', M4 긴급도 함께 저장)
   설정(config.js)이 비어 있으면 /api/lead 로, 그것도 안 되면 전화 안내.
   보증·비용은 이 화면에서 약속하지 않음: 사무실이 시공 기록을 확인한 뒤 사람이 안내.
   원본: sites/chongpan/static/as-lead.js — tools/build_as.py 가 bonsa 로 그대로 복사함. bonsa 쪽을 직접 고치지 마세요. */
(function () {
  // 신호 약한 곳에서 접수 서버가 대답을 안 하면 12초 뒤 끊고 전화 안내로(상시④ 4호기 12/11, tools/qa/lead_timeout_check.js)
  function tfetch(u,o,ms){if(!window.AbortController)return fetch(u,o);var a=new AbortController(),t=setTimeout(function(){a.abort()},ms||12000);o=o||{};o.signal=a.signal;return fetch(u,o).then(function(r){clearTimeout(t);return r},function(e){clearTimeout(t);throw e})}

  const form = document.querySelector("form.as-form");
  if (!form) return;
  if (!window.ONLOOP && !document.querySelector('script[src*="static/config.js"]')) {
    const sc = document.createElement("script"); sc.src = "https://chn-heating.pages.dev/static/config.js"; document.head.appendChild(sc);
  }
  const DBSITE = location.hostname.indexOf("chn-boiler") > -1 ? "chongpan" : (form.dataset.dbsite || "bonsa");
  const msg = form.querySelector(".as-msg");
  const send = form.querySelector(".as-send");
  const phone = form.dataset.phone || "1577-9450";
  const warnBox = form.querySelector(".as-urg");

  let URG = null;
  import("/static/urgency-lib.js").then(m => { URG = m; }).catch(() => {});

  const qs = new URLSearchParams(location.search);
  const utm = {};
  ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"].forEach(k => { if (qs.get(k)) utm[k] = qs.get(k).slice(0, 80); });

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
  const F = n => form.elements[n];
  const clean = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);

  function data() {
    return {
      topic: "A/S 요청 (시공 고객)",
      region: F("region").value,
      installed_when: (form.querySelector('input[name="when"]:checked') || {}).value || "",
      symptoms: [...form.querySelectorAll('input[name="sym"]:checked')].map(i => i.value),
      error_code: clean(F("code").value, 12),
      name: clean(F("name").value, 20),
      phone: F("phone").value.trim(),
      message: clean(F("message").value, 300)
    };
  }

  // 🔴(가스·일산화탄소·아래층 누수)이면 쓰는 중에 바로 대피·전화 안내를 띄움
  function urgency() {
    if (!URG || !warnBox) return null;
    const d = data(), u = URG.classify({ symptoms: d.symptoms, message: d.message });
    if (u.level === "red") {
      warnBox.hidden = false;
      warnBox.innerHTML = "<p><b>🔴 접수보다 먼저 하세요.</b></p>"
        + URG.safetyNotice(u.reasons).map(t => "<p>" + t + "</p>").join("")
        + "<p><a class=\"btn\" href=\"tel:" + phone + "\">지금 전화 " + phone + "</a></p>";
    } else { warnBox.hidden = true; warnBox.innerHTML = ""; }
    return u;
  }

  form.addEventListener("change", () => { say(""); urgency(); });
  form.addEventListener("input", urgency);
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (form.website && form.website.value) return; // 스팸 봇
    const d = data();
    if (!d.region) { say("① 지역을 골라 주세요.", true); F("region").focus(); return; }
    if (!d.symptoms.length && !d.message) { say("③ 증상을 하나 이상 고르거나 내용을 적어 주세요.", true); form.querySelector('input[name="sym"]').focus(); return; }
    if (d.phone.replace(/\D/g, "").length < 9) { say("④ 연락처를 숫자로 정확히 넣어 주세요.", true); F("phone").focus(); return; }
    const agree = form.querySelector("[data-consent]");
    if (agree && !agree.checked) { say("연락처 수집·이용에 동의해 주세요(A/S 연락에만 씁니다).", true); agree.focus(); return; }
    Object.keys(d).forEach(k => { if (d[k] === "" || (Array.isArray(d[k]) && !d[k].length)) delete d[k]; });

    const u = URG ? URG.classify(d) : null;
    send.disabled = true; say("접수 중…");
    try {
      await save({ type: "as_request", form: "as", site: form.dataset.site, page: location.pathname,
                   referrer: document.referrer, utm, track: (window.LeadTrack ? window.LeadTrack.get() : {}),
                   data: d, agree: true, urgency: u ? { level: u.level, reasons: u.reasons.map(r => r.key) } : undefined });
      const red = u && u.level === "red";
      const box = document.createElement("div");
      box.className = "as-done"; box.setAttribute("role", "status");
      box.innerHTML = "<strong>A/S 요청이 접수되었습니다.</strong>"
        + "<p>사무실에서 시공 기록을 먼저 확인한 뒤 연락드립니다. 보증 여부와 비용은 확인 뒤 안내드립니다.</p>"
        + (red ? URG.safetyNotice(u.reasons).map(t => "<p class=\"as-warn\">" + t + "</p>").join("") : "")
        + "<p>급하면 <a href=\"tel:" + phone + "\">" + phone + "</a> 로 바로 전화 주세요.</p>";
      form.replaceWith(box);
      box.scrollIntoView({ block: "center" });
    } catch (err) {
      send.disabled = false;
      say("온라인 접수가 지금 연결되지 않습니다. 전화 " + phone + " 로 연락 주세요.", true);
    }
  });
})();
