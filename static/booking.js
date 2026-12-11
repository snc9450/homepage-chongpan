/* U1 온라인 방문 예약 화면 (/booking/) — chongpan·bonsa 공통
   원본: sites/chongpan/static/booking.js — tools/build_booking.py 가 bonsa 로 그대로 복사함. bonsa 쪽을 직접 고치지 마세요.
   - 예약 칸: Supabase public_slots() (db/schema_booking.sql). 아직 적용 전이거나 못 읽으면 '희망 날짜'로 받음(사무실이 전화로 확정).
   - 저장: leads 표(payload.source 'booking'), 안 되면 /api/lead, 그것도 안 되면 전화 안내.
   - 긴급(가스 냄새·일산화탄소·누수·동파)은 예약 대신 '지금 전화'. 자동 문자·결제 없음. 이름·동호수 안 받음. */
import { URGENT, SYMPTOMS, PART, PART_HINT, wishDays, groupSlots, dayLabel, check, payload } from "/static/booking-lib.js";

  // 신호 약한 곳에서 접수 서버가 대답을 안 하면 12초 뒤 끊고 전화 안내로(상시④ 4호기 12/11, tools/qa/lead_timeout_check.js)
  function tfetch(u,o,ms){if(!window.AbortController)return fetch(u,o);var a=new AbortController(),t=setTimeout(function(){a.abort()},ms||12000);o=o||{};o.signal=a.signal;return fetch(u,o).then(function(r){clearTimeout(t);return r},function(e){clearTimeout(t);throw e})}

const form = document.querySelector("form.bk-form");
if (form) start();

function start() {
  const $ = s => form.querySelector(s);
  const SITE = form.dataset.dbsite || "chongpan";
  const PHONE = form.dataset.phone || "1577-9450";
  const msg = $(".bk-msg"), send = $(".bk-send");
  const say = (t, bad) => { msg.textContent = t; msg.classList.toggle("bad", !!bad); };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // 긴급 버튼 → 안내 + 지금 전화
  const ub = document.getElementById("bk-urgent-say");
  document.querySelectorAll("[data-urgent]").forEach(b => b.addEventListener("click", () => {
    const u = URGENT.find(x => x.key === b.dataset.urgent);
    if (!u || !ub) return;
    ub.hidden = false;
    ub.innerHTML = "<p><b>" + esc(u.label) + " — 예약 말고 지금 전화 주세요.</b></p><p>" + esc(u.say) + "</p>"
      + "<a class=\"btn bk-call\" href=\"tel:" + esc(PHONE) + "\">지금 전화 " + esc(PHONE) + "</a>";
    ub.focus();
  }));

  // ① 증상
  const sy = $("#bk-sym");
  sy.innerHTML = (SYMPTOMS[SITE] || SYMPTOMS.chongpan).map((t, i) =>
    "<label><input type=\"radio\" name=\"symptom\" value=\"" + esc(t) + "\"" + (i === 0 ? " required" : "") + "><span>" + esc(t) + "</span></label>").join("");

  // ② 날짜·오전/오후
  let days = [], mode = "wish";
  const dayBox = $("#bk-days"), partBox = $("#bk-parts"), note = $("#bk-slot-note");
  function drawDays() {
    dayBox.innerHTML = days.map(d => {
      const open = d.parts.some(p => p.left === null || p.left > 0);
      return "<label class=\"" + (open ? "" : "off") + "\"><input type=\"radio\" name=\"day\" value=\"" + d.day + "\"" + (open ? "" : " disabled") + ">"
        + "<span>" + esc(dayLabel(d.day)) + (open ? "" : "<small>마감</small>") + "</span></label>";
    }).join("") || "<p class=\"muted\">지금 열린 날짜가 없습니다. 전화로 잡아 드립니다.</p>";
    note.textContent = mode === "slots"
      ? "사무실이 열어 둔 날짜입니다. 고르시면 사무실이 전화로 시간을 확정합니다."
      : "고르신 날짜는 '희망 날짜'로 접수됩니다. 사무실이 일정을 보고 전화로 확정합니다.";
    drawParts();
  }
  function drawParts() {
    const k = (form.querySelector("input[name=day]:checked") || {}).value;
    const d = days.find(x => x.day === k);
    if (!d) { partBox.innerHTML = "<p class=\"muted\">날짜를 먼저 고르세요.</p>"; return; }
    partBox.innerHTML = ["am", "pm"].map(p => {
      const s = d.parts.find(x => x.part === p);
      const ok = s && (s.left === null || s.left > 0);
      const left = s && s.left !== null ? (s.left > 0 ? "남은 " + s.left : "마감") : PART_HINT[p];
      return "<label class=\"" + (ok ? "" : "off") + "\"><input type=\"radio\" name=\"part\" value=\"" + p + "\" data-id=\"" + esc(s && s.id || "") + "\"" + (ok ? "" : " disabled") + ">"
        + "<span>" + PART[p] + "<small>" + esc(left) + "</small></span></label>";
    }).join("");
  }
  dayBox.addEventListener("change", drawParts);

  async function loadSlots() {
    const c = window.ONLOOP || {};
    if (c.url && c.anon) {
      try {
        const r = await tfetch(c.url.replace(/\/$/, "") + "/rest/v1/rpc/public_slots", {
          method: "POST", headers: { apikey: c.anon, "Content-Type": "application/json" },
          body: JSON.stringify({ p_site: SITE })
        });
        if (r.ok) {
          const g = groupSlots(await r.json());
          if (g.length) { days = g; mode = "slots"; drawDays(); return; }
        }
      } catch (e) { /* 아래 희망 날짜로 */ }
    }
    days = wishDays(new Date(), 14); mode = "wish"; drawDays();
  }
  days = wishDays(new Date(), 14); drawDays();
  if (!window.ONLOOP) {
    const sc = document.createElement("script"); sc.src = "https://chn-heating.pages.dev/static/config.js";
    sc.onload = loadSlots; sc.onerror = () => {}; document.head.appendChild(sc);
  } else loadSlots();

  // ③ 사진(선택) — 올리지 않고 장수만. 접수 뒤 카톡으로 받음.
  const ph = $("#bk-photo"), phs = $("#bk-photo-n");
  ph.addEventListener("change", () => {
    const n = ph.files ? ph.files.length : 0;
    phs.textContent = n ? "사진 " + n + "장 고름 — 접수 뒤 카카오톡으로 보내 주세요(이 화면은 사진을 올리지 않습니다)." : "";
  });

  // utm
  const qs = new URLSearchParams(location.search), utm = {};
  ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"].forEach(k => { if (qs.get(k)) utm[k] = qs.get(k).slice(0, 80); });

  async function save(body) {
    const c = window.ONLOOP || {};
    if (c.url && c.anon) {
      try {
        const r = await tfetch(c.url.replace(/\/$/, "") + "/rest/v1/leads", { method: "POST",
          headers: { apikey: c.anon, "Content-Type": "application/json", Prefer: "return=minimal" },
          body: JSON.stringify({ site: SITE, payload: body }) });
        if (r.ok) return "db";
      } catch (e) { /* 아래 /api/lead */ }
    }
    const r2 = await tfetch("/api/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r2.ok) throw new Error(String(r2.status));
    return "api";
  }

  form.addEventListener("change", () => say(""));
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (form.website && form.website.value) return; // 스팸 봇
    const partEl = form.querySelector("input[name=part]:checked");
    const f = {
      symptom: (form.querySelector("input[name=symptom]:checked") || {}).value || "",
      day: (form.querySelector("input[name=day]:checked") || {}).value || "",
      part: partEl ? partEl.value : "", slotId: partEl && partEl.dataset.id || null,
      region: form.region.value, phone: form.phone.value, message: form.message.value,
      photoCount: ph.files ? ph.files.length : 0, agree: $("[data-consent]").checked
    };
    const bad = check(f);
    if (bad) {
      say(bad.msg, true);
      const t = { symptom: "input[name=symptom]", day: "input[name=day]:not([disabled])", region: "#bk-region", phone: "#bk-phone", agree: "[data-consent]" }[bad.field];
      const el = t && form.querySelector(t); if (el) el.focus();
      return;
    }
    send.disabled = true; say("접수 중…");
    try {
      await save(payload(f, { site: form.dataset.site, page: location.pathname, referrer: document.referrer, utm,
        track: window.LeadTrack ? window.LeadTrack.get() : {} }));
      done(f);
    } catch (err) {
      send.disabled = false;
      say("온라인 접수가 지금 연결되지 않습니다. 전화 " + PHONE + " 로 연락 주세요.", true);
      const a = $(".bk-fallcall"); if (a) a.hidden = false;
    }
  });

  function done(f) {
    const k = (window.ONLOOP || {}).kakaoChannelUrl || "";
    const box = document.createElement("div");
    box.className = "bk-done"; box.setAttribute("role", "status"); box.tabIndex = -1;
    box.innerHTML = "<h3>예약 요청이 접수됐습니다</h3>"
      + "<p><b>" + esc(dayLabel(f.day)) + " " + PART[f.part] + "</b> · " + esc(f.symptom) + "</p>"
      + "<p>아직 <b>확정 전</b>입니다. 사무실이 일정을 확인해 전화로 확정해 드립니다. 접수만 받고 결제는 받지 않습니다.</p>"
      + (f.photoCount && /^https:\/\//.test(k)
        ? "<p>고르신 사진 " + f.photoCount + "장은 카카오톡 채널로 보내 주세요(연락처를 같이 적어 주시면 바로 찾습니다).</p><a class=\"btn\" href=\"" + esc(k) + "\" target=\"_blank\" rel=\"noopener\">카카오톡으로 사진 보내기<span class=\"sr-only\"> (새 창)</span></a>"
        : (f.photoCount ? "<p>사진은 확정 전화 때 받는 방법을 알려 드립니다.</p>" : ""))
      + "<p class=\"muted\">급해지면 기다리지 말고 <a href=\"tel:" + esc(PHONE) + "\">" + esc(PHONE) + "</a></p>";
    form.replaceWith(box);
    box.focus();
  }
}
