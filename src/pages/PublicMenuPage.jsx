import { useCallback, useEffect, useMemo, useState } from "react";
import { MessageCircle, Minus, Plus, Search, ShoppingBag, Store, X } from "lucide-react";
import { useParams } from "react-router-dom";
import Notice from "../components/Notice.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";
import { getPublicImageUrl } from "../services/supabase.js";

const money = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const orderTypes = [
  { value: "dine_in", label: "Makan di tempat" },
  { value: "pickup", label: "Ambil sendiri" },
  { value: "delivery", label: "Diantar" },
];

function PublicMenuPage() {
  const { slug } = useParams();
  const { configured, supabase } = useAuth();
  const [menu, setMenu] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [cart, setCart] = useState({});
  const [checkout, setCheckout] = useState(false);
  const [orderDetails, setOrderDetails] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState("");

  const loadMenu = useCallback(async () => {
    if (!configured) {
      setLoading(false);
      setError("Halaman menu belum tersedia karena Supabase belum dikonfigurasi.");
      return;
    }
    setLoading(true);
    setError("");
    const { data, error: loadError } = await supabase.rpc("get_public_menu", { p_slug: slug });
    if (loadError) {
      setError("Menu gagal dimuat. Coba muat ulang halaman.");
      setMenu(null);
    } else if (!data) {
      setError("Usaha tidak ditemukan atau layanan sedang sementara tidak aktif.");
      setMenu(null);
    } else {
      setMenu(data);
    }
    setLoading(false);
  }, [configured, slug, supabase]);

  useEffect(() => { loadMenu(); }, [loadMenu]);

  const filteredProducts = useMemo(() => {
    if (!menu) return [];
    const term = search.trim().toLocaleLowerCase("id-ID");
    return menu.products.filter((product) =>
      (category === "all" || product.category_id === category) &&
      (!term || `${product.name} ${product.description}`.toLocaleLowerCase("id-ID").includes(term))
    );
  }, [category, menu, search]);

  const cartItems = useMemo(() => Object.values(cart), [cart]);
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const cartEstimate = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  function changeQuantity(product, change) {
    setCart((current) => {
      const quantity = (current[product.id]?.quantity || 0) + change;
      const next = { ...current };
      if (quantity <= 0) delete next[product.id];
      else next[product.id] = { product, quantity };
      return next;
    });
  }

  async function submitOrder(event) {
    event.preventDefault();
    setOrderError("");
    const values = new FormData(event.currentTarget);
    const customerName = String(values.get("customer_name") || "").trim();
    const phone = String(values.get("customer_phone") || "").trim();
    const note = String(values.get("customer_note") || "").trim();
    const orderType = String(values.get("order_type") || "");
    if (customerName.length < 2 || customerName.length > 120 || !/^[0-9+ -]{8,20}$/.test(phone) || note.length > 500) {
      setOrderError("Periksa nama, nomor telepon, dan catatan pesanan.");
      return;
    }
    if (!orderTypes.some((type) => type.value === orderType) || cartItems.length === 0) {
      setOrderError("Pilih minimal satu menu dan jenis pesanan.");
      return;
    }

    setSubmitting(true);
    const { data, error: invokeError } = await supabase.functions.invoke("create-order", {
      body: {
        business_id: menu.business.id,
        customer_name: customerName,
        customer_phone: phone,
        order_type: orderType,
        customer_note: note,
        items: cartItems.map(({ product, quantity }) => ({ product_id: product.id, quantity })),
      },
    });
    if (invokeError || data?.error || !data?.order) {
      let detail = data?.error;
      if (!detail && invokeError?.context) {
        try { detail = (await invokeError.context.json())?.error; }
        catch (readError) { console.error("Gagal membaca jawaban create-order.", readError); }
      }
      setOrderError(detail || "Pesanan tidak dapat disimpan. Coba kembali.");
      setSubmitting(false);
      return;
    }

    const order = data.order;
    const businessPhone = String(order.whatsapp || "").replace(/\D/g, "");
    if (!businessPhone) {
      setOrderError("Pesanan sudah tersimpan, tetapi nomor WhatsApp usaha tidak tersedia. Hubungi usaha secara langsung.");
      setSubmitting(false);
      return;
    }
    const lines = [
      `Halo ${order.business_name}, saya ingin konfirmasi pesanan #${order.order_number}.`,
      `Nama: ${customerName}`,
      `Jenis: ${orderTypes.find((type) => type.value === orderType).label}`,
      ...order.items.map((item) => `${item.quantity} x ${item.name} (${money.format(item.unit_price)})`),
      `Total: ${money.format(order.total)}`,
      note ? `Catatan: ${note}` : "",
      "Pesanan ini sudah tercatat di sistem. Mohon konfirmasi ketersediaan dan detailnya.",
    ].filter(Boolean);
    setOrderDetails({
      number: order.order_number,
      total: order.total,
      whatsappUrl: `https://wa.me/${businessPhone}?text=${encodeURIComponent(lines.join("\n"))}`,
    });
    setCart({});
    setCheckout(false);
    setSubmitting(false);
  }

  if (loading) return <div className="public-menu-wrap"><p className="loading-state">Memuat menu...</p></div>;
  if (!menu) return <div className="public-menu-wrap"><div className="public-unavailable"><span className="empty-symbol"><Store size={23} /></span><h1>Menu sementara tidak tersedia</h1><p>{error}</p></div></div>;

  return (
    <div className="public-menu-wrap">
      <header className="public-business-header">
        <div className="public-business-inner">
          {menu.business.logo_url
            ? <img className="public-business-logo" src={getPublicImageUrl(menu.business.logo_url)} alt="" />
            : <div className="public-business-logo logo-empty"><Store size={23} /></div>}
          <div className="public-business-title"><h1>{menu.business.name}</h1>
            {menu.business.address && <p>{menu.business.address}</p>}
            {menu.business.operating_hours?.text && <small>{menu.business.operating_hours.text}</small>}
            <a className="public-whatsapp-link" href={`https://wa.me/${menu.business.whatsapp}`} rel="noopener noreferrer" target="_blank">
              <MessageCircle size={14} /> WhatsApp usaha
            </a>
          </div>
          <button className="public-cart-button" onClick={() => setCheckout(true)} type="button" aria-label={`Buka keranjang, ${cartCount} item`}>
            <ShoppingBag size={18} /><span>Keranjang</span>{cartCount > 0 && <b>{cartCount}</b>}
          </button>
        </div>
      </header>

      <main className="public-menu-content">
        {error && <Notice>{error}</Notice>}
        {orderDetails && <section className="order-saved-card" role="status">
          <button className="close-button" aria-label="Tutup" onClick={() => setOrderDetails(null)} type="button"><X size={18} /></button>
          <span className="success-check">✓</span>
          <h2>Pesanan #{orderDetails.number} sudah tersimpan</h2>
          <p>Total berdasarkan harga terbaru: <strong>{money.format(orderDetails.total)}</strong></p>
          <p>Untuk mengonfirmasi, buka WhatsApp dan tekan tombol Kirim sendiri. Pesan belum terkirim sampai Anda mengirimkannya.</p>
          <a className="button button-whatsapp" href={orderDetails.whatsappUrl} rel="noreferrer" target="_blank">Lanjutkan ke WhatsApp</a>
        </section>}

        <div className="menu-search"><Search size={18} /><input aria-label="Cari menu" onChange={(event) => setSearch(event.target.value)} placeholder="Cari makanan atau minuman..." value={search} /></div>
        <div className="category-pills">
          <button className={category === "all" ? "selected" : ""} onClick={() => setCategory("all")} type="button">Semua</button>
          {menu.categories.map((item) => <button className={category === item.id ? "selected" : ""} key={item.id} onClick={() => setCategory(item.id)} type="button">{item.name}</button>)}
        </div>

        {filteredProducts.length === 0 ? <div className="simple-empty"><span className="empty-symbol"><Search size={21} /></span><p>{menu.products.length === 0 ? "Menu belum tersedia." : "Tidak ada menu yang cocok dengan pencarian."}</p></div> : (
          <section className="public-product-grid" aria-label="Daftar menu">
            {filteredProducts.map((product) => (
              <article className="public-product-card" key={product.id}>
                {product.image_url ? <img src={getPublicImageUrl(product.image_url)} alt="" loading="lazy" /> : <div className="public-product-image image-placeholder"><Store size={25} /></div>}
                <div className="public-product-copy">
                  <h2>{product.name}</h2><p>{product.description}</p>
                  <div className="public-product-bottom"><strong>{money.format(product.price)}</strong>
                    {product.is_available
                      ? <button className="add-product-button" aria-label={`Tambah ${product.name} ke keranjang`} onClick={() => changeQuantity(product, 1)} type="button"><Plus size={18} /></button>
                      : <span className="availability-pill unavailable">Habis</span>}
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}
      </main>

      {cartCount > 0 && !checkout && <button className="floating-cart" onClick={() => setCheckout(true)} type="button"><ShoppingBag size={18} /> Lihat pesanan · {cartCount} item <strong>{money.format(cartEstimate)}</strong></button>}
      {checkout && <div className="modal-backdrop checkout-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !submitting) setCheckout(false); }} role="presentation">
        <section className="checkout-modal" aria-labelledby="checkout-title" aria-modal="true" role="dialog">
          <div className="checkout-header"><div><span className="eyebrow">RINGKASAN</span><h2 id="checkout-title">Pesanan Anda</h2></div><button className="icon-button" aria-label="Tutup keranjang" disabled={submitting} onClick={() => setCheckout(false)} type="button"><X size={18} /></button></div>
          {cartItems.length === 0 ? <p className="inline-empty">Keranjang masih kosong.</p> : (
            <>
              <div className="cart-items">{cartItems.map(({ product, quantity }) => (
                <div className="cart-line" key={product.id}>
                  <div><strong>{product.name}</strong><small>{money.format(product.price)} / item</small></div>
                  <div className="quantity-control"><button aria-label={`Kurangi ${product.name}`} onClick={() => changeQuantity(product, -1)} type="button"><Minus size={14} /></button><span>{quantity}</span><button aria-label={`Tambah ${product.name}`} onClick={() => changeQuantity(product, 1)} type="button"><Plus size={14} /></button></div>
                  <strong>{money.format(product.price * quantity)}</strong>
                </div>
              ))}</div>
              <p className="estimate-line">Perkiraan total <strong>{money.format(cartEstimate)}</strong></p>
              <p className="field-hint">Total final dihitung ulang di server dengan harga menu terbaru.</p>
              <form className="checkout-form" onSubmit={submitOrder}>
                <label>Nama<input autoComplete="name" maxLength={120} name="customer_name" required /></label>
                <label>Nomor telepon<input autoComplete="tel" inputMode="tel" maxLength={20} name="customer_phone" required /></label>
                <label>Jenis pesanan<select defaultValue="pickup" name="order_type">{orderTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}</select></label>
                <label>Catatan (opsional)<textarea maxLength={500} name="customer_note" rows={2} /></label>
                {orderError && <p className="form-message" role="alert">{orderError}</p>}
                <button className="button button-primary button-full" disabled={submitting} type="submit">{submitting ? "Menyimpan pesanan..." : "Simpan pesanan"}</button>
              </form>
            </>
          )}
        </section>
      </div>}
    </div>
  );
}

export default PublicMenuPage;
