/* 다단계 상담 폼 → Supabase leads (공통 설정 chn-heating.pages.dev/static/config.js 의 공개 키로 '추가만')
   설정이 비어 있으면 예전처럼 /api/lead 로 보내고, 그것도 안 되면 전화 안내 */
(function () {
  if (!window.ONLOOP) { const sc = document.createElement("script"); sc.src = "https://chn-heating.pages.dev/static/config.js"; document.head.appendChild(sc); }
  const DBSITE = location.hostname.indexOf("chn-boiler") > -1 ? "chongpan" : "bonsa";
  async function save(body) {
    const c = window.ONLOOP || {};
    if (c.url && c.anon) {
      const r = await fetch(c.url.replace(/\/$/, "") + "/rest/v1/leads", { method: "POST",
        headers: { apikey: c.anon, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ site: DBSITE, payload: body }) });
      if (r.ok) return;
    }
    const r2 = await fetch("/api/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r2.ok) throw new Error(r2.status);
  }
  const qs = new URLSearchParams(location.search);
  const utm = {};
  ["utm_source", "utm_medium", "utm_campaign", "utm_term"].forEach(k => { if (qs.get(k)) utm[k] = qs.get(k); });

  // 단지별 접수 링크 (?apt=단지명) — 관리사무소 게시용 QR로 들어온 세대는 단지명을 미리 채움
  const apt = (qs.get("apt") || "").slice(0, 40);
  if (apt) utm.apt = apt;

  document.querySelectorAll("form.lf").forEach(form => {
    if (apt) {
      const a = form.querySelector('input[name="apartment"]');
      if (a) { a.value = apt; }
      const head = form.querySelector(".row strong");
      if (head && !form.querySelector(".apt-note")) {
        const n = document.createElement("p"); n.className = "apt-note label";
        n.style.cssText = "margin:.2rem 0 0;text-transform:none;letter-spacing:0";
        n.textContent = apt + " 세대 전용 접수입니다";
        head.parentElement.after(n);
      }
    }
    const steps = [...form.querySelectorAll("fieldset[data-step]")];
    const bars = [...form.querySelectorAll(".prog i")];
    const no = form.querySelector(".step-no");
    const msg = form.querySelector(".msg");
    const prev = form.querySelector(".prev"), next = form.querySelector(".next"), send = form.querySelector(".send");
    let cur = 0;

    function show(i) {
      cur = i;
      steps.forEach((s, j) => { s.hidden = j !== i; });
      bars.forEach((b, j) => b.classList.toggle("on", j <= i));
      no.textContent = (i + 1) + " / " + steps.length;
      prev.hidden = i === 0;
      next.hidden = i === steps.length - 1;
      send.hidden = i !== steps.length - 1;
      msg.textContent = "";
    }

    function valid(step) {
      for (const inp of step.querySelectorAll("input[required]")) {
        if (inp.type === "checkbox") continue;
        if (!inp.value.trim()) { msg.textContent = inp.closest("label").querySelector("span").textContent.replace(" *", "") + "을(를) 입력해 주세요."; inp.focus(); return false; }
        if (inp.type === "tel" && inp.value.replace(/\D/g, "").length < 9) { msg.textContent = "연락처를 숫자로 정확히 입력해 주세요."; inp.focus(); return false; }
      }
      for (const g of step.querySelectorAll("[data-required]")) {
        if (!g.querySelector("input:checked")) { msg.textContent = g.parentElement.querySelector("span").textContent.replace(" *", "") + "을(를) 선택해 주세요."; return false; }
      }
      return true;
    }

    function data() {
      const d = {};
      new FormData(form).forEach((v, k) => {
        if (form.querySelector(`input[type=checkbox][name="${k}"]`)) (d[k] = d[k] || []).push(v);
        else d[k] = v;
      });
      return d;
    }

    function done(d) {
      // 감사 페이지로 이동 (구글 애널리틱스 전환 측정용). 지역난방 세대는 무상점검 안내를 함께 보여 줌
      if (form.dataset.thanks) {
        const sib = form.dataset.site === "boiler" && d.heating_type === "지역난방·중앙난방 아파트" ? "&sib=1" : "";
        location.href = form.dataset.thanks + "?f=" + encodeURIComponent(form.dataset.form) + sib;
        return;
      }
      const sib = form.dataset.site === "boiler" && d.heating_type === "지역난방·중앙난방 아파트"
        ? `<p>지역난방·중앙난방 아파트는 <a href="${form.dataset.siblingUrl}/free-check/">${form.dataset.siblingName} 무상점검</a>으로도 바로 연결해 드립니다.</p>` : "";
      form.innerHTML = `<div class="done"><strong>접수되었습니다.</strong>
        <ol><li>담당자가 내용을 확인합니다.</li><li>영업시간 기준 빠르게 전화 또는 카카오톡으로 연락드립니다.</li>
        <li>방문 일정을 잡고, 점검·견적 결과를 사진과 함께 설명드립니다.</li></ol>${sib}
        <p class="label">급하시면 전화: ${form.dataset.phone}</p></div>`;
    }

    prev.addEventListener("click", () => show(Math.max(0, cur - 1)));
    next.addEventListener("click", () => { if (valid(steps[cur])) show(cur + 1); });
    form.addEventListener("submit", async e => {
      e.preventDefault();
      if (!valid(steps[cur])) return;
      const agree = form.querySelector("[data-consent]");
      if (agree && !agree.checked) { msg.textContent = "개인정보 수집·이용에 동의해 주세요."; agree.focus(); return; }
      const d = data();
      if (d.website) return; // 스팸 봇
      send.disabled = true; msg.textContent = "접수 중…";
      try {
        await save({ form: form.dataset.form, site: form.dataset.site, page: location.pathname,
                     referrer: document.referrer, utm, track: (window.LeadTrack?window.LeadTrack.get():{}), data: d, agree: true });
        done(d);
      } catch (err) {
        send.disabled = false;
        msg.textContent = "온라인 접수가 지금 연결되지 않습니다. 전화 " + form.dataset.phone + " 로 연락 주세요.";
      }
    });
    show(0);
  });
})();
