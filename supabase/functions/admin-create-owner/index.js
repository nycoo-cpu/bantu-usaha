import { createServiceClient, handleOptions, isConfiguredOrigin, jsonResponse, originIsAllowed, readJson, RequestValidationError, requireSuperAdmin, serverError } from "../_shared/http.js";

function cleanText(value, min, max) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length >= min && text.length <= max ? text : null;
}

function slugify(value) {
  return value.trim().toLowerCase()
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return handleOptions(request);
  if (request.method !== "POST") return jsonResponse(request, { error: "Metode tidak diizinkan." }, 405);
  if (!originIsAllowed(request)) return jsonResponse(request, { error: "Origin tidak diizinkan." }, 403);
  if (!Deno.env.get("APP_ORIGIN")) {
    return jsonResponse(request, { error: "Konfigurasi APP_ORIGIN belum tersedia." }, 503);
  }

  let service;
  let createdUserId;
  try {
    service = createServiceClient();
    const { user, response } = await requireSuperAdmin(request, service);
    if (response) return response;

    const body = await readJson(request, 10000);
    const ownerName = cleanText(body.owner_name, 2, 120);
    const businessName = cleanText(body.business_name, 2, 120);
    const email = cleanText(body.email, 5, 254)?.toLowerCase();
    const whatsapp = typeof body.whatsapp === "string" ? body.whatsapp.replace(/\D/g, "") : "";
    const slug = typeof body.slug === "string" && body.slug.trim()
      ? slugify(body.slug)
      : slugify(businessName || "");
    const delivery = body.delivery === "manual" ? "manual" : "email";
    const siteUrl = (Deno.env.get("SITE_URL") || Deno.env.get("APP_ORIGIN").split(",")[0]).trim().replace(/\/+$/, "");
    let activationUrl;
    try { activationUrl = new URL("/activate", siteUrl).toString(); }
    catch { throw new Error("Konfigurasi SITE_URL tidak valid."); }
    if (!isConfiguredOrigin(new URL(activationUrl).origin)) {
      throw new Error("Origin SITE_URL harus tercantum di APP_ORIGIN.");
    }
    if (!ownerName || !businessName || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse(request, { error: "Nama, nama usaha, dan email valid wajib diisi." }, 400);
    }
    if (whatsapp.length < 8 || whatsapp.length > 15 || !slug || slug.length < 2) {
      return jsonResponse(request, { error: "Nomor WhatsApp atau slug tidak valid." }, 400);
    }
    if (!["email", "manual"].includes(delivery)) {
      return jsonResponse(request, { error: "Metode undangan tidak valid." }, 400);
    }

    const { data: existingUserId, error: existingUserError } = await service.rpc("lookup_auth_user_id_by_email", {
      p_email: email,
    });
    if (existingUserError) throw new Error("Status email akun gagal diperiksa.");
    if (existingUserId) {
      return jsonResponse(request, { error: "Email tersebut sudah terdaftar. Gunakan email lain atau kelola akun yang ada." }, 409);
    }

    if (delivery === "manual") {
      const { data: created, error } = await service.auth.admin.createUser({
        email,
        email_confirm: false,
        user_metadata: { display_name: ownerName },
      });
      if (error) throw new Error("Akun owner gagal disiapkan.");
      createdUserId = created.user.id;
    } else {
      const { data: invited, error } = await service.auth.admin.inviteUserByEmail(email, {
        data: { display_name: ownerName },
        redirectTo: activationUrl,
      });
      if (error) throw new Error("Email undangan gagal dikirim. Periksa konfigurasi SMTP atau pilih aktivasi manual.");
      createdUserId = invited.user.id;
    }

    let activationLink;
    if (delivery === "manual") {
      const { data: linkData, error: linkError } = await service.auth.admin.generateLink({
        type: "invite",
        email,
        options: { redirectTo: activationUrl },
      });
      if (linkError || !linkData.properties?.action_link) {
        throw new Error("Tautan aktivasi manual gagal dibuat.");
      }
      activationLink = linkData.properties.action_link;
    }

    const { data: business, error: businessError } = await service.rpc("admin_create_business", {
      p_actor_id: user.id,
      p_owner_id: createdUserId,
      p_owner_name: ownerName,
      p_business_name: businessName,
      p_owner_email: email,
      p_slug: slug,
      p_whatsapp: whatsapp,
    });
    if (businessError) throw new Error("Data usaha, langganan, dan profil owner gagal disiapkan.");
    return jsonResponse(request, {
      business,
      delivery,
      ...(activationLink ? { activation_link: activationLink } : {}),
      message: delivery === "manual"
        ? "Undangan dibuat. Berikan tautan aktivasi ini langsung kepada pemilik melalui saluran aman."
        : "Undangan aktivasi dikirim melalui email. Trial dimulai setelah pemilik mengaktifkan akun.",
    }, 201);
  } catch (error) {
    if (service && createdUserId) {
      const { error: cleanupError } = await service.auth.admin.deleteUser(createdUserId);
      if (cleanupError) console.error("owner invitation cleanup auth user failed", cleanupError.message);
    }
    if (error instanceof RequestValidationError) {
      return jsonResponse(request, { error: error.message }, 400);
    }
    return serverError(request, "admin-create-owner failed", error);
  }
});
