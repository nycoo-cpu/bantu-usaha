import { createServiceClient, getAuthenticatedUser, handleOptions, jsonResponse, originIsAllowed, readJson, RequestValidationError, serverError, validUuid } from "../_shared/http.js";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return handleOptions(request);
  if (request.method !== "POST") return jsonResponse(request, { error: "Metode tidak diizinkan." }, 405);
  if (!originIsAllowed(request)) return jsonResponse(request, { error: "Origin tidak diizinkan." }, 403);
  if (!Deno.env.get("APP_ORIGIN")) {
    return jsonResponse(request, { error: "Konfigurasi APP_ORIGIN belum tersedia." }, 503);
  }

  try {
    const { user, error: authError } = await getAuthenticatedUser(request);
    if (!user) return jsonResponse(request, { error: authError }, 401);
    const body = await readJson(request, 4000);
    if (!validUuid(body.business_id) || !validUuid(body.request_id)) {
      return jsonResponse(request, { error: "Usaha atau ID permintaan tidak valid." }, 400);
    }
    const note = typeof body.note === "string" ? body.note.trim() : "";
    if (note.length < 3 || note.length > 500) {
      return jsonResponse(request, { error: "Catatan verifikasi wajib berisi 3 sampai 500 karakter." }, 400);
    }

    const service = createServiceClient();
    const { data: profile, error: profileError } = await service
      .from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profileError) throw new Error("Hak akses admin tidak dapat diperiksa.");
    if (profile?.role !== "super_admin") {
      return jsonResponse(request, { error: "Hanya Super Admin yang dapat mencatat pembayaran manual." }, 403);
    }

    const { data: paymentId, error: paymentError } = await service.rpc("record_manual_payment", {
      p_actor_id: user.id,
      p_business_id: body.business_id,
      p_note: note,
      p_idempotency_key: body.request_id,
    });
    if (paymentError) {
      const conflict = paymentError.code === "P0001" || paymentError.code === "23505";
      return jsonResponse(request, {
        error: conflict ? paymentError.message : "Pembayaran manual gagal dicatat.",
      }, conflict ? 409 : 400);
    }
    return jsonResponse(request, {
      payment_id: paymentId,
      payment_status: "approved",
      message: "Pembayaran dicatat setelah konfirmasi Super Admin; masa aktif diperpanjang 30 hari.",
    });
  } catch (error) {
    if (error instanceof RequestValidationError) {
      return jsonResponse(request, { error: error.message }, 400);
    }
    return serverError(request, "record-manual-payment failed", error);
  }
});
