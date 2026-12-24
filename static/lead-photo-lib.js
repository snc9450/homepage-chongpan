/* F35 상담 접수에 사진 같이 받기 — 화면 없는 계산만 (node 시험: node tools/test_lead_photo_lib.mjs)
   저장 규칙은 db/schema_lead_photos.sql: 비공개 보관함 'lead-photos', 번호표 32자 폴더, 1~5번, jpg·webp, 3MB.
   고객 화면 원칙: 사진은 '선택'(없어도 접수), 자동 발송 없음, 긴급(가스 냄새 등)은 사진보다 '지금 전화'가 먼저. */

export const MAX_PHOTOS = 5;
export const MAX_BYTES = 3 * 1024 * 1024;
export const BUCKET = "lead-photos";
export const OK_TYPES = { "image/jpeg": "jpg", "image/webp": "webp" };

// 「이렇게 찍어 주세요」 — 접수 화면 그림 카드 4장 (누수는 해당될 때만)
export const GUIDE = [
  { key: "front", label: "보일러 전체", tip: "기기 전체가 한 장에 나오게, 한 걸음 떨어져서 찍어 주세요." },
  { key: "thermostat", label: "온도조절기", tip: "화면에 글자(에러코드·설정온도)가 읽히게 가까이 찍어 주세요." },
  { key: "problem", label: "지금 문제", tip: "에러코드가 뜬 화면, 소리 나는 곳, 얼룩이 있는 곳을 찍어 주세요." },
  { key: "leak", label: "물이 새는 곳(있을 때만)", tip: "물이 맺히거나 고인 곳을 찍어 주세요. 전기 부분에는 손대지 마세요." }
];

// 접수 번호표: 영문·숫자 32자(소문자 16진). rnd = crypto.getRandomValues 처럼 Uint8Array 를 채우는 함수
export function newTicket(rnd) {
  const b = new Uint8Array(16);
  rnd(b);
  return Array.from(b, x => x.toString(16).padStart(2, "0")).join("");
}
export const isTicket = t => typeof t === "string" && /^[0-9a-f]{32}$/.test(t);

export function pathFor(ticket, slot, ext) {
  if (!isTicket(ticket)) throw new Error("번호표가 올바르지 않아요");
  if (!Number.isInteger(slot) || slot < 1 || slot > MAX_PHOTOS) throw new Error("사진은 1~5번까지예요");
  if (ext !== "jpg" && ext !== "webp") throw new Error("jpg·webp 만 올릴 수 있어요");
  return `${ticket}/${slot}.${ext}`;
}

// 파일 하나 점검. file = { type, size }. 줄이기(resize) 뒤에 부르면 크기 오류가 거의 없음
export function checkFile(file) {
  if (!file || !OK_TYPES[file.type]) return { ok: false, why: "사진(jpg·webp) 파일만 올릴 수 있어요. 휴대폰 카메라로 바로 찍어 올려 주세요." };
  if (!(file.size > 0)) return { ok: false, why: "빈 사진이에요. 다시 골라 주세요." };
  if (file.size > MAX_BYTES) return { ok: false, why: "사진이 너무 커요(3MB 이하). 작게 줄여 다시 올려 주세요." };
  return { ok: true, ext: OK_TYPES[file.type] };
}

// 고른 사진들 → 올릴 계획. 점검을 통과한 것만 1번부터 차례로, 5장 넘으면 나머지는 안내만.
export function planUpload(ticket, files) {
  const list = Array.from(files || []);
  const plan = [], notes = [];
  for (const f of list) {
    if (plan.length >= MAX_PHOTOS) { notes.push(`사진은 ${MAX_PHOTOS}장까지만 받아요. 나머지는 담당자가 문자로 요청드려요.`); break; }
    const c = checkFile(f);
    if (!c.ok) { notes.push(c.why); continue; }
    plan.push({ file: f, slot: plan.length + 1, path: pathFor(ticket, plan.length + 1, c.ext), type: f.type });
  }
  return { plan, notes: [...new Set(notes)] };
}

// 접수 내용(payload)에 붙일 것: 번호표와 장수만. 사진 자체·주소는 payload 에 넣지 않음(payload 8000자 제한)
export function payloadPart(ticket, uploadedCount) {
  return isTicket(ticket) && uploadedCount > 0 ? { photo_ticket: ticket, photo_count: uploadedCount } : { photo_count: 0 };
}

// 올리기 결과 → 고객에게 한 줄
export function resultLine(okCount, failCount) {
  if (okCount === 0 && failCount === 0) return "";
  if (failCount === 0) return `사진 ${okCount}장을 함께 보냈어요.`;
  if (okCount === 0) return "사진은 올라가지 못했지만 접수는 그대로 들어갔어요. 담당자가 문자로 사진을 요청드릴게요.";
  return `사진 ${okCount}장을 보냈고 ${failCount}장은 올라가지 못했어요. 접수는 그대로 들어갔어요.`;
}

// ---------- F35 ③ 문자 링크로 사진 받기 (/photo/#번호표) ----------
// 1577 은 문자를 못 받으므로, 사무실이 만든 '사진 받기 문자 초안'의 링크로 고객이 올림. 번호표는 주소의 # 뒤에만(서버 기록에 안 남음).
// 사진 안내는 「어디서든 3장(보일러 전체·화면·명판)」(12/23 16:11 대표님).
export const SHOTS3 = [
  { key: "front", label: "보일러 전체", tip: "기기 전체가 한 장에 나오게, 한 걸음 떨어져서 찍어 주세요." },
  { key: "screen", label: "보일러 화면", tip: "에러코드·숫자가 읽히게 가까이 찍어 주세요." },
  { key: "plate", label: "명판", tip: "기기 옆·아래의 모델명이 적힌 스티커를 찍어 주세요." }
];
// 주소의 # 뒤 → 번호표(아니면 "")
export function ticketFromHash(h) {
  const t = String(h || "").replace(/^#/, "").replace(/^t=/, "").trim().toLowerCase();
  return isTicket(t) ? t : "";
}
// 올리기 응답이 '그 번호 자리는 이미 찼음'인지(같은 이름 덮어쓰기는 막혀 있음 → 다음 번호로)
export function isTaken(status, text) {
  return status === 409 || (status === 400 && /exists|duplicate/i.test(String(text || "")));
}
