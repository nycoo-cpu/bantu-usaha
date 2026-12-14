import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const appOrigins = (Deno.env.get("APP_ORIGIN") || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

export class RequestValidationError extends Error {}

export function originIsAllowed(request) {
  const origin = request.headers.get("origin");
  return !origin || appOrigins.includes(origin);
}

export function isConfiguredOrigin(origin) {
  return appOrigins.includes(origin);
}

export function jsonResponse(request, body, status = 200) {
  const origin = request.headers.get("origin");
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  };
  if (origin && appOrigins.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Headers"] = "authorization, apikey, content-type, x-client-info";
    headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
  }
  return new Response(JSON.stringify(body), { status, headers });
}

export function handleOptions(request) {
  if (!originIsAllowed(request)) {
    return jsonResponse(request, { error: "Origin tidak diizinkan." }, 403);
  }
  if (!Deno.env.get("APP_ORIGIN")) {
    return jsonResponse(request, { error: "Konfigurasi APP_ORIGIN belum tersedia." }, 503);
  }
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": request.headers.get("origin") || "",
      "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin",
    },
  });
}

export function createServiceClient() {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) {
    throw new Error("Konfigurasi Supabase server belum tersedia.");
  }
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function getAuthenticatedUser(request) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return { user: null, error: "Sesi login tidak ditemukan." };

  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !key) throw new Error("Konfigurasi Supabase Auth belum tersedia.");
  const client = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return { user: null, error: "Sesi login tidak valid atau sudah berakhir." };
  return { user: data.user, error: null };
}

export async function readJson(request, maxBytes = 20000) {
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > maxBytes) throw new RequestValidationError("Permintaan terlalu besar.");
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    throw new RequestValidationError("Permintaan terlalu besar.");
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new RequestValidationError("Format permintaan tidak valid.");
  }
}

export function validUuid(value) {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function requireSuperAdmin(request, service) {
  const { user, error } = await getAuthenticatedUser(request);
  if (!user) return { user: null, response: jsonResponse(request, { error }, 401) };

  const { data: profile, error: profileError } = await service
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) throw new Error("Gagal memeriksa hak akses admin.");
  if (profile?.role !== "super_admin") {
    return {
      user: null,
      response: jsonResponse(request, { error: "Akses khusus Super Admin." }, 403),
    };
  }
  return { user, response: null };
}

export function serverError(request, label, error) {
  console.error(label, error instanceof Error ? error.message : "Kesalahan tidak diketahui");
  return jsonResponse(request, { error: "Permintaan gagal diproses. Silakan coba kembali." }, 500);
}
