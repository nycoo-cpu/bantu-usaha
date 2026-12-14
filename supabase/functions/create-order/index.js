import { createServiceClient, handleOptions, jsonResponse, originIsAllowed, readJson, RequestValidationError, serverError, validUuid } from "../_shared/http.js";

const orderTypes = new Set(["dine_in", "pickup", "delivery"]);

async function makeClientKey(request) {
  const secret = Deno.env.get("ORDER_RATE_LIMIT_SECRET");
  if (!secret || new TextEncoder().encode(secret).byteLength < 32) {
    throw new Error("ORDER_RATE_LIMIT_SECRET harus dikonfigurasi dengan minimal 32 byte.");
  }

  const ip = request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  if (!ip) throw new Error("Alamat jaringan pelanggan tidak tersedia.");

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(ip));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return handleOptions(request);
  if (request.method !== "POST") return jsonResponse(request, { error: "Metode tidak diizinkan." }, 405);
  if (!originIsAllowed(request)) return jsonResponse(request, { error: "Origin tidak diizinkan." }, 403);
  if (!Deno.env.get("APP_ORIGIN")) {
    return jsonResponse(request, { error: "Konfigurasi APP_ORIGIN belum tersedia." }, 503);
  }

  try {
    const body = await readJson(request, 12000);
    if (!validUuid(body.business_id)) return jsonResponse(request, { error: "Usaha tidak valid." }, 400);
    const customerName = typeof body.customer_name === "string" ? body.customer_name.trim() : "";
    const customerPhone = typeof body.customer_phone === "string" ? body.customer_phone.trim() : "";
    const customerNote = typeof body.customer_note === "string" ? body.customer_note.trim() : "";
    if (customerName.length < 2 || customerName.length > 120) {
      return jsonResponse(request, { error: "Nama pelanggan harus 2–120 karakter." }, 400);
    }
    if (!/^[0-9+ -]{8,20}$/.test(customerPhone)) {
      return jsonResponse(request, { error: "Nomor telepon tidak valid." }, 400);
    }
    if (!orderTypes.has(body.order_type)) return jsonResponse(request, { error: "Jenis pesanan tidak valid." }, 400);
    if (customerNote.length > 500) return jsonResponse(request, { error: "Catatan maksimal 500 karakter." }, 400);
    if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 30) {
      return jsonResponse(request, { error: "Keranjang harus berisi 1–30 produk." }, 400);
    }

    const productIds = new Set();
    const items = [];
    for (const item of body.items) {
      if (!validUuid(item?.product_id) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
        return jsonResponse(request, { error: "Produk atau jumlah pesanan tidak valid." }, 400);
      }
      if (productIds.has(item.product_id)) {
        return jsonResponse(request, { error: "Produk yang sama hanya boleh muncul satu kali di keranjang." }, 400);
      }
      productIds.add(item.product_id);
      items.push({ product_id: item.product_id, quantity: item.quantity });
    }

    const service = createServiceClient();
    const clientKey = await makeClientKey(request);
    const { data, error } = await service.rpc("create_public_order", {
      p_business_id: body.business_id,
      p_customer_name: customerName,
      p_customer_phone: customerPhone.replace(/\s+/g, " "),
      p_order_type: body.order_type,
      p_customer_note: customerNote,
      p_items: items,
      p_client_key: clientKey,
    });
    if (error) {
      const expected = ["22023", "P0001"].includes(error.code);
      return jsonResponse(request, {
        error: expected ? error.message : "Pesanan tidak dapat dibuat saat ini.",
      }, expected ? 400 : 500);
    }
    return jsonResponse(request, { order: data }, 201);
  } catch (error) {
    if (error instanceof RequestValidationError) {
      return jsonResponse(request, { error: error.message }, 400);
    }
    return serverError(request, "create-order failed", error);
  }
});
