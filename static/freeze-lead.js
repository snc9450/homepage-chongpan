/* 겨울 동파 접수 (NIGHT_QUEUE W1 — 첫 화면 '동파 접수' 띠 → /freeze/)
   묻는 순서는 docs/동파_접수_대응.md 1번과 같음: 찬물 → 온수·난방 → 물 샘(🔴) → 어느 배관 → 사진 3장 → 연락처.
   → Supabase leads (payload.type 'freeze', M4 긴급도 함께 저장). 설정이 비면 /api/lead, 그것도 안 되면 전화 안내.
   물이 샌다고 고르면 '배관 터짐 의심' 으로 적혀 urgency-lib 이 🔴 로 분류 → 쓰는 중에 밸브 잠그기·전화 안내.
   금액: 12/9 대표님 결정 — 콘텐츠·FAQ 에선 설명하지 않고, 접수가 된 뒤 완료 화면에서만 해빙 비용 기준을 보여 줌
   (집: 라인당 평균 15만원부터~ / 상가: 20~25만원부터~). 밤(21~8시)·일요일 접수는 '영업 시작하면 바로 연락' 안내.
   사진: 지금은 올리는 곳이 없어(저장소 버킷 결정 전) '담당자 연락 때 받음' 안내만. config.js 의 kakaoChannelUrl 이
   채워지면 접수 뒤 '카카오톡으로 사진 보내기' 버튼이 나타남.
   원본: sites/chongpan/static/freeze-lead.js — tools/build_freeze.py 가 bonsa 로 그대로 복사함. bonsa 쪽을 직접 고치지 마세요. */
(function () {
  // 신호 약한 곳에서 접수 서버가 대답을 안 하면 12초 뒤 끊고 전화 안내로(상시④ 4호기 12/11, tools/qa/lead_timeout_check.js)
  function tfetch(u,o,ms){if(!window.AbortController)return fetch(u,o);var a=new AbortController(),t=setTimeout(function(){a.abort()},ms||12000);o=o||{};o.signal=a.signal;return fetch(u,o).then(function(r){clearTimeout(t);return r},function(e){clearTimeout(t);throw e})}

  const form = document.querySelector("form.fz-form");
  if (!form) return;
  if (!window.ONLOOP && !document.querySelector('script[src*="static/config.js"]')) {
    const sc = document.createElement("script"); sc.src = "https://chn-heating.pages.dev/static/config.js"; document.head.appendChild(sc);
  }
  const DBSITE = location.hostname.indexOf("chn-boiler") > -1 ? "chongpan" : (form.dataset.dbsite || "bonsa");
  const msg = form.querySelector(".fz-msg");
  const send = form.querySelector(".fz-send");
  const phone = form.dataset.phone || "1577-9450";
  const warnBox = form.querySelector(".fz-urg");
  const coldBox = form.querySelector(".fz-cold");
  const LEAK_YES = "물이 새요 — 배관 터짐 의심";

  let URG = null;
  import("/static/urgency-lib.js").then(m => { URG = m; urgency(); }).catch(() => {});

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
  const one = n => (form.querySelector('input[name="' + n + '"]:checked') || {}).value || "";

  function data() {
    const leak = one("leak");
    return {
      topic: "동파 접수",
      region: F("region").value,
      place: one("place"),
      address: (F("addr") ? F("addr").value.trim().slice(0, 80) : ""),
      cold_water: one("cold"),
      not_working: one("what"),
      leak: leak,
      pipes: [...form.querySelectorAll('input[name="pipe"]:checked')].map(i => i.value),
      symptoms: ["동파 의심"].concat(leak === LEAK_YES ? [LEAK_YES] : []),
      phone: F("phone").value.trim()
    };
  }

  // 물이 새면(🔴) 쓰는 중에 바로 밸브 잠그기·전화 안내. 찬물도 안 나오면 수도 쪽 확인 안내.
  function urgency() {
    const d = data();
    if (coldBox) coldBox.hidden = d.cold_water !== "안 나와요";
    if (!warnBox) return null;
    const u = URG ? URG.classify({ symptoms: d.symptoms }) : null;
    const red = d.leak === LEAK_YES || (u && u.level === "red");
    if (red) {
      warnBox.hidden = false;
      warnBox.innerHTML = "<p><b>🔴 접수보다 먼저 하세요.</b></p>"
        + "<p>녹이기를 멈추고 <b>수도 밸브(계량기 쪽)를 잠가</b> 주세요. 아래층으로 물이 내려갈 수 있습니다.</p>"
        + "<p><a class=\"btn\" href=\"tel:" + phone + "\">지금 전화 " + phone + "</a></p>";
    } else { warnBox.hidden = true; warnBox.innerHTML = ""; }
    return u;
  }

  form.addEventListener("change", () => { say(""); urgency(); });
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (form.website && form.website.value) return; // 스팸 봇
    const d = data();
    if (!d.region) { say("① 지역을 골라 주세요.", true); F("region").focus(); return; }
    if (!d.cold_water) { say("② 찬물이 나오는지 골라 주세요.", true); form.querySelector('input[name="cold"]').focus(); return; }
    if (!d.leak) { say("④ 물이 새는지 골라 주세요.", true); form.querySelector('input[name="leak"]').focus(); return; }
    if (d.phone.replace(/\D/g, "").length < 9) { say("⑥ 연락처를 숫자로 정확히 넣어 주세요.", true); F("phone").focus(); return; }
    const agree = form.querySelector("[data-consent]");
    if (agree && !agree.checked) { say("연락처 수집·이용에 동의해 주세요(이 동파 접수 연락에만 씁니다).", true); agree.focus(); return; }
    Object.keys(d).forEach(k => { if (d[k] === "" || (Array.isArray(d[k]) && !d[k].length)) delete d[k]; });

    const u = URG ? URG.classify(d) : null;
    const red = d.leak === LEAK_YES || (u && u.level === "red");
    send.disabled = true; say("접수 중…");
    try {
      await save({ type: "freeze", form: "freeze", site: form.dataset.site, page: location.pathname,
                   referrer: document.referrer, utm, track: (window.LeadTrack ? window.LeadTrack.get() : {}),
                   data: d, agree: true, urgency: u ? { level: u.level, reasons: u.reasons.map(r => r.key) } : undefined });
      const kakao = ((window.ONLOOP || {}).kakaoChannelUrl || "").trim();
      const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
      const night = now.getDay() === 0 || now.getHours() >= 21 || now.getHours() < 8;
      const shop = d.place === "상가·사무실";
      const price = shop ? "상가 해빙 비용: 평균 <b>20~25만원부터~</b>" : "해빙 비용: 라인당 평균 <b>15만원부터~</b>" + (d.place ? "" : " (상가는 20~25만원부터~)");
      const box = document.createElement("div");
      box.className = "fz-done"; box.setAttribute("role", "status");
      box.innerHTML = "<strong>동파 접수가 되었습니다.</strong>"
        + (night ? "<p>지금은 영업시간 밖입니다. <b>영업을 시작하면 바로 순서대로</b> 연락드립니다.</p>" : "<p>담당자가 순서대로 연락드립니다.</p>")
        + "<p class=\"fz-price\">" + price + "<br><small>보온재·배관·보일러 부품이 필요하면 방문 확인 뒤 먼저 안내드리고, 동의하시기 전에는 진행하지 않습니다.</small></p>"
        + (red ? "<p class=\"fz-warn\">물이 새면 수도 밸브를 잠그고 기다리지 말고 바로 전화 주세요: <a href=\"tel:" + phone + "\">" + phone + "</a>" + (night ? "<br><small>밤에는 야간 당직이 있으면 출동하고, 없으면 다음 날 첫 순서로 갑니다.</small>" : "") + "</p>" : "")
        + "<p>담당자가 연락드릴 때 <b>사진 3장</b>(보일러 전체 · 보일러 아래 배관 · 언 곳으로 보이는 배관)을 받습니다. 미리 찍어 두시면 방문 전에 원인을 좁혀 드립니다.</p>"
        + (/^https:\/\//.test(kakao) ? "<p><a class=\"btn\" href=\"" + kakao.replace(/"/g, "") + "\" rel=\"noopener\" target=\"_blank\">카카오톡으로 사진 3장 보내기<span class=\"sr-only\"> (새 창)</span></a></p>" : "")
        + "<p>기다리시는 동안: 끓는 물·불로 녹이지 마시고, 보일러 전원은 켜 두세요.</p>";
      form.replaceWith(box);
      box.scrollIntoView({ block: "center" });
    } catch (err) {
      send.disabled = false;
      say("온라인 접수가 지금 연결되지 않습니다. 전화 " + phone + " 로 연락 주세요.", true);
    }
  });
})();
