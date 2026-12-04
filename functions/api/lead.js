// 홈페이지 상담 폼 → Supabase leads 표 (Cloudflare Pages Function)
// Cloudflare 설정에서 환경변수 SUPABASE_URL, SUPABASE_SERVICE_KEY, SITE_NAME 을 넣으면 작동합니다.
export async function onRequestPost({ request, env }) {
  let data;
  try {
    const type = request.headers.get("content-type") || "";
    data = type.includes("json") ? await request.json() : Object.fromEntries(await request.formData());
  } catch {
    return json({ ok: false, error: "bad_request" }, 400);
  }
  // 스팸 방지: 숨은 칸이 채워졌으면 조용히 무시
  const f = data.data || data;
  if (f.website) return json({ ok: true });
  if (!f.phone || String(f.phone).replace(/\D/g, "").length < 9) {
    return json({ ok: false, error: "phone_required" }, 400);
  }
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY) {
    return json({ ok: false, error: "not_configured" }, 503);
  }
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/leads`, {
    method: "POST",
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({ site: env.SITE_NAME || "unknown", payload: data }),
  });
  return r.ok ? json({ ok: true }) : json({ ok: false, error: "save_failed" }, 502);
}

const json = (o, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
