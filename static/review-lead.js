/* 시공 후기 받기 (NIGHT_QUEUE W1 — 12/9 대표님: 네이버·구글 주소 기다리지 말고 우리 사이트에서)
   별점 · 받은 작업 · 한 줄 후기 · 아쉬운 점 · 이름 표시 · 연락처 · 게시 동의 → Supabase leads
   (payload.type 'review', status 'pending' — 검수 전 비공개. 공개는 대표님이 확인한 실제 후기만, CLAUDE.md 규칙 3)
   설정(config.js)이 비어 있으면 /api/lead 로, 그것도 안 되면 전화 안내.
   사진은 올리는 곳이 아직 없어 접수 뒤 카카오톡 채널(config.js kakaoChannelUrl)로 받음 — 값이 없으면 버튼 숨김.
   원본: sites/chongpan/static/review-lead.js — tools/build_review.py 가 bonsa 로 그대로 복사함. bonsa 쪽을 직접 고치지 마세요. */
(function () {
  // 신호 약한 곳에서 접수 서버가 대답을 안 하면 12초 뒤 끊고 전화 안내로(상시④ 4호기 12/11, tools/qa/lead_timeout_check.js)
  function tfetch(u,o,ms){if(!window.AbortController)return fetch(u,o);var a=new AbortController(),t=setTimeout(function(){a.abort()},ms||12000);o=o||{};o.signal=a.signal;return fetch(u,o).then(function(r){clearTimeout(t);return r},function(e){clearTimeout(t);throw e})}

  const form = document.querySelector("form.rv-form");
  if (!form) return;
  if (!window.ONLOOP && !document.querySelector('script[src*="static/config.js"]')) {
    const sc = document.createElement("script"); sc.src = "/static/config.js"; document.head.appendChild(sc);
  }
  const DBSITE = location.hostname.indexOf("chn-boiler") > -1 ? "chongpan" : (form.dataset.dbsite || "bonsa");
  const msg = form.querySelector(".rv-msg");
  const send = form.querySelector(".rv-send");
  const phone = form.dataset.phone || "1577-9450";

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
  const picked = n => (form.querySelector('input[name="' + n + '"]:checked') || {}).value || "";
  const clean = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);

  const cnt = form.querySelector('[data-count="text"]');
  F("text").addEventListener("input", () => { if (cnt) cnt.textContent = F("text").value.length + " / 300"; });

  function data() {
    return {
      topic: "시공 후기",
      rating: Number(picked("rating")) || 0,
      work: picked("work"),
      text: clean(F("text").value, 300),
      regret: clean(F("regret").value, 300),
      name: clean(F("name").value, 20),
      name_show: picked("name_show") || "가림",
      phone: F("phone").value.trim(),
      publish_ok: !!(F("publish_ok") && F("publish_ok").checked)
    };
  }

  form.addEventListener("change", () => say(""));
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (form.website && form.website.value) return; // 스팸 봇
    const d = data();
    if (!d.rating) { say("① 별점을 하나 골라 주세요.", true); form.querySelector('input[name="rating"]').focus(); return; }
    if (d.text.length < 5) { say("③ 한 줄 후기를 5자 이상 적어 주세요.", true); F("text").focus(); return; }
    if (d.phone.replace(/\D/g, "").length < 9) { say("④ 연락처를 숫자로 정확히 넣어 주세요(공개하지 않습니다).", true); F("phone").focus(); return; }
    const agree = form.querySelector("[data-consent]");
    if (agree && !agree.checked) { say("연락처 수집·이용에 동의해 주세요(시공 기록 확인에만 씁니다).", true); agree.focus(); return; }
    Object.keys(d).forEach(k => { if (d[k] === "") delete d[k]; });

    send.disabled = true; say("보내는 중…");
    try {
      await save({ type: "review", status: "pending", form: "review", site: form.dataset.site, page: location.pathname,
                   referrer: document.referrer, utm, track: (window.LeadTrack ? window.LeadTrack.get() : {}),
                   data: d, agree: true });
      const kakao = ((window.ONLOOP || {}).kakaoChannelUrl || "").trim();
      const low = d.rating <= 2;
      const box = document.createElement("div");
      box.className = "rv-done"; box.setAttribute("role", "status");
      box.innerHTML = "<strong>후기 고맙습니다.</strong>"
        + (low ? "<p>불편을 드려 죄송합니다. 남겨 주신 내용을 보고 <b>담당자가 먼저 연락</b>드리겠습니다. 급하시면 <a href=\"tel:" + phone + "\">" + phone + "</a> 로 전화 주세요.</p>"
               : "<p>사무실이 시공 기록을 확인한 뒤" + (d.publish_ok ? " 대표가 보고 홈페이지에 올립니다(이름은 고르신 대로 가립니다)." : " 내부에서만 참고합니다.") + "</p>")
        + (/^https:\/\//.test(kakao) ? "<p>시공 사진도 함께 보내 주시려면 <a class=\"btn ghost\" href=\"" + kakao.replace(/"/g, "") + "\" rel=\"noopener\" target=\"_blank\">카카오톡 채널로 사진 보내기<span class=\"sr-only\"> (새 창)</span></a></p>" : "")
        + "<p>사용 중 불편한 점은 후기와 상관없이 언제든 <a href=\"tel:" + phone + "\">" + phone + "</a> 로 연락 주세요.</p>";
      form.replaceWith(box);
      box.scrollIntoView({ block: "center" });
    } catch (err) {
      send.disabled = false;
      say("온라인 접수가 지금 연결되지 않습니다. 전화 " + phone + " 로 말씀해 주셔도 됩니다.", true);
    }
  });
})();
