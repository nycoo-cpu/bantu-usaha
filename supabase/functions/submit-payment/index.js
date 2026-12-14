import { createServiceClient, getAuthenticatedUser, handleOptions, jsonResponse, originIsAllowed, readJson, RequestValidationError, serverError, validUuid } from "../_shared/http.js";
import { decodePaymentProof, maxProofBytes, ProofValidationError } from "./proof.js";

const maxRequestBytes = 7_100_000;

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return handleOptions(request);
  if (request.method !== "POST") return jsonResponse(request, { error: "Metode tidak diizinkan." }, 405);
  if (!originIsAllowed(request)) return jsonResponse(request, { error: "Origin tidak diizinkan." }, 403);
  if (!Deno.env.get("APP_ORIGIN")) {
    return jsonResponse(request, { error: "Konfigurasi APP_ORIGIN belum tersedia." }, 503);
  }

  let service;
  let uploadedPath;
  try {
    const { user, error: authError } = await getAuthenticatedUser(request);
    if (!user) return jsonResponse(request, { error: authError }, 401);

    const body = await readJson(request, maxRequestBytes);
    if (!validUuid(body.request_id)) {
      return jsonResponse(request, { error: "ID permintaan pembayaran tidak valid." }, 400);
    }
    const proof = decodePaymentProof(body.proof_base64);

    service = createServiceClient();
    const { data: profile, error: profileError } = await service
      .from("profiles")
      .select("role,business_id")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError) throw new Error("Profil pemilik usaha gagal diperiksa.");
    if (profile?.role !== "owner" || !validUuid(profile.business_id)) {
      return jsonResponse(request, { error: "Hanya Owner yang dapat mengirim bukti pembayaran." }, 403);
    }

    const { data: existing, error: existingError } = await service
      .from("payments")
      .select("id,business_id,payment_status")
      .eq("idempotency_key", body.request_id)
      .maybeSingle();
    if (existingError) throw new Error("Status permintaan pembayaran gagal diperiksa.");
    if (existing) {
      if (existing.business_id !== profile.business_id) {
        return jsonResponse(request, { error: "ID permintaan pembayaran sudah digunakan." }, 409);
      }
      return jsonResponse(request, {
        payment_id: existing.id,
        payment_status: existing.payment_status,
        message: "Permintaan pembayaran ini sudah tercatat.",
      });
    }

    uploadedPath = `${profile.business_id}/${crypto.randomUUID()}.${proof.extension}`;
    const { error: uploadError } = await service.storage
      .from("payment-proofs")
      .upload(uploadedPath, new Blob([proof.bytes], { type: proof.contentType }), {
        contentType: proof.contentType,
        upsert: false,
      });
    if (uploadError) throw new Error("Bukti transfer gagal disimpan dengan aman.");

    const { data: payment, error: paymentError } = await service.rpc("create_payment_request", {
      p_owner_id: user.id,
      p_business_id: profile.business_id,
      p_proof_path: uploadedPath,
      p_request_id: body.request_id,
    });
    if (paymentError) {
      const conflict = paymentError.code === "23505" || paymentError.code === "P0001";
      if (conflict) {
        const { error: cleanupError } = await service.storage.from("payment-proofs").remove([uploadedPath]);
        if (cleanupError) console.error("Gagal membersihkan bukti transfer yang ditolak.", cleanupError.message);
        return jsonResponse(request, { error: paymentError.message }, 409);
      }
      if (paymentError.code === "42501") {
        return jsonResponse(request, { error: "Akses usaha tidak diizinkan." }, 403);
      }
      if (paymentError.code === "22023") {
        return jsonResponse(request, { error: paymentError.message }, 400);
      }
      throw new Error("Permintaan pembayaran gagal dicatat.");
    }

    if (payment.proof_path !== uploadedPath) {
      const { error: cleanupError } = await service.storage.from("payment-proofs").remove([uploadedPath]);
      if (cleanupError) console.error("Gagal membersihkan bukti transfer duplikat.", cleanupError.message);
    }

    return jsonResponse(request, {
      payment_id: payment.id,
      payment_status: payment.payment_status,
      message: "Bukti transfer tersimpan dan menunggu verifikasi Super Admin.",
    }, 201);
  } catch (error) {
    if (uploadedPath && service) {
      const { error: cleanupError } = await service.storage.from("payment-proofs").remove([uploadedPath]);
      if (cleanupError) console.error("Gagal membersihkan bukti transfer yang gagal diproses.", cleanupError.message);
    }
    if (error instanceof RequestValidationError || error instanceof ProofValidationError) {
      return jsonResponse(request, { error: error.message }, 400);
    }
    return serverError(request, "submit-payment failed", error);
  }
});
