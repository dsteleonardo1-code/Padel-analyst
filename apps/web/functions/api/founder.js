const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

function json(body, status) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

/** Confirmed accounts, oldest first. Index 1 is the first confirmed signup. */
export function rankConfirmed(userId, users) {
  const confirmed = (Array.isArray(users) ? users : []).filter((row) => row && row.email_confirmed_at);
  confirmed.sort((a, b) => {
    const ta = Date.parse(a.created_at || "") || 0;
    const tb = Date.parse(b.created_at || "") || 0;
    if (ta !== tb) return ta - tb;
    return String(a.id).localeCompare(String(b.id));
  });
  const index = confirmed.findIndex((row) => row.id === userId) + 1;
  if (index <= 0) return null;
  return { index, founder: index <= 100 };
}

export async function onRequest(context) {
  const request = context.request;
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const base = context.env?.SUPABASE_URL?.replace(/\/$/, "");
  const secret = context.env?.SUPABASE_SECRET_KEY;
  if (!base || !secret) return json({ error: "not_configured" }, 503);

  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return json({ error: "missing_token" }, 401);

  const userResponse = await fetch(`${base}/auth/v1/user`, {
    headers: { apikey: secret, Authorization: `Bearer ${token}` },
  });
  if (!userResponse.ok) return json({ error: "invalid_token" }, 401);
  const user = await userResponse.json();
  if (!user?.email_confirmed_at) return json({ error: "not_confirmed" }, 403);

  const confirmed = [];
  for (let page = 1; page <= 20; page += 1) {
    const list = await fetch(`${base}/auth/v1/admin/users?page=${page}&per_page=1000`, {
      headers: { apikey: secret, Authorization: `Bearer ${secret}` },
    });
    if (!list.ok) return json({ error: "not_found" }, 404);
    const body = await list.json();
    const users = Array.isArray(body) ? body : body?.users;
    if (!Array.isArray(users) || users.length === 0) break;
    for (const row of users) {
      if (row?.email_confirmed_at) confirmed.push(row);
    }
    if (users.length < 1000) break;
  }

  const ranked = rankConfirmed(user.id, confirmed);
  if (!ranked) return json({ error: "not_found" }, 404);
  return json(ranked, 200);
}
