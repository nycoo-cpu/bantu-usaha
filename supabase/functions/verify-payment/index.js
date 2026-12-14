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
    if (!validUuid(body.payment_id) || !["approved", "rejected"].includes(body.decision)) {
      return jsonResponse(request, { error: "Pembayaran atau keputusan tidak valid." }, 400);
    }
    const note = typeof body.note === "string" ? body.note.trim() : "";
    if (note.length > 500 || (body.decision === "rejected" && note.length < 3)) {
      return jsonResponse(request, { error: "Alasan penolakan wajib diisi (maksimal 500 karakter)." }, 400);
    }

    const service = createServiceClient();
    const { data: profile, error: profileError } = await service
      .from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profileError) throw new Error("Hak akses admin tidak dapat diperiksa.");
    if (profile?.role !== "super_admin") {
      return jsonResponse(request, { error: "Hanya Super Admin yang dapat memverifikasi pembayaran." }, 403);
    }

    const { error: verificationError } = await service.rpc("verify_payment", {
      p_payment_id: body.payment_id,
      p_actor_id: user.id,
      p_decision: body.decision,
      p_note: note,
    });
    if (verificationError) {
      const conflict = verificationError.code === "P0001";
      return jsonResponse(request, {
        error: conflict ? verificationError.message : "Verifikasi pembayaran gagal.",
      }, conflict ? 409 : 400);
    }
    return jsonResponse(request, {
      payment_id: body.payment_id,
      payment_status: body.decision,
      message: body.decision === "approved"
        ? "Pembayaran disetujui; masa langganan aktif selama 30 hari."
        : "Pembayaran ditolak dan alasan dicatat.",
    });
  } catch (error) {
    if (error instanceof RequestValidationError) {
      return jsonResponse(request, { error: error.message }, 400);
    }
    return serverError(request, "verify-payment failed", error);
  }
});
