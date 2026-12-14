import { useCallback, useEffect, useState } from "react";
import { ImagePlus, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import Notice from "../components/Notice.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";
import { getPublicImageUrl } from "../services/supabase.js";

const acceptedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxImageBytes = 5 * 1024 * 1024;
const currency = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

function ProductsPage() {
  const { profile, supabase } = useAuth();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const [productResult, categoryResult] = await Promise.all([
      supabase.from("products")
        .select("id,category_id,name,description,price,image_path,is_available,sort_order,created_at")
        .eq("business_id", profile.business_id).order("sort_order").order("name"),
      supabase.from("categories").select("id,name")
        .eq("business_id", profile.business_id).order("sort_order").order("name"),
    ]);
    if (productResult.error || categoryResult.error) setError("Menu gagal dimuat. Coba muat ulang halaman.");
    else {
      setProducts(productResult.data || []);
      setCategories(categoryResult.data || []);
    }
    setLoading(false);
  }, [profile.business_id, supabase]);

  useEffect(() => { load(); }, [load]);

  function resetForm() {
    setEditing(null);
    setForm(emptyForm());
    setImage(null);
  }

  function updateForm(event) {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    const name = form.name.trim();
    const price = Number(form.price);
    if (!name || name.length > 120 || !Number.isFinite(price) || price <= 0 || price > 9999999999) {
      setError("Nama menu wajib diisi. Harga harus angka positif.");
      return;
    }
    if (form.description.length > 1000) {
      setError("Deskripsi maksimal 1.000 karakter.");
      return;
    }
    if (image && (!acceptedTypes.has(image.type) || image.size > maxImageBytes)) {
      setError("Foto harus JPG, PNG, atau WebP dan ukurannya maksimal 5 MB.");
      return;
    }

    setSaving(true);
    let uploadedPath = null;
    try {
      if (image) {
        const extension = image.type === "image/jpeg" ? "jpg" : image.type.split("/")[1];
        uploadedPath = `${profile.business_id}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage
          .from("product-images")
          .upload(uploadedPath, image, { contentType: image.type, upsert: false });
        if (uploadError) throw new Error("Foto gagal diunggah. Periksa format, ukuran, dan masa langganan.");
      }

      const values = {
        business_id: profile.business_id,
        category_id: form.category_id || null,
        name,
        description: form.description.trim(),
        price,
        is_available: form.is_available,
        sort_order: Number.isInteger(Number(form.sort_order)) ? Number(form.sort_order) : 0,
        ...(uploadedPath ? { image_path: uploadedPath } : {}),
      };
      const result = editing
        ? await supabase.from("products").update(values).eq("id", editing).eq("business_id", profile.business_id).select("id,image_path").single()
        : await supabase.from("products").insert(values).select("id,image_path").single();
      if (result.error) throw new Error(result.error.code === "23503"
        ? "Kategori tidak ditemukan atau bukan milik usaha Anda."
        : "Menu gagal disimpan. Periksa koneksi dan status langganan.");

      const oldImage = editing ? products.find((item) => item.id === editing)?.image_path : null;
      if (uploadedPath && oldImage) {
        const { error: removeError } = await supabase.storage.from("product-images").remove([oldImage]);
        if (removeError) setSuccess("Menu tersimpan, tetapi foto lama belum dapat dibersihkan.");
      } else {
        setSuccess(editing ? "Menu berhasil diperbarui." : "Menu berhasil ditambahkan.");
      }
      resetForm();
      await load();
    } catch (saveError) {
      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage.from("product-images").remove([uploadedPath]);
        if (cleanupError) console.error("Gagal membersihkan foto produk yang batal disimpan.", cleanupError.message);
      }
      setError(saveError instanceof Error ? saveError.message : "Menu gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  function beginEdit(product) {
    setEditing(product.id);
    setForm({
      name: product.name,
      category_id: product.category_id || "",
      description: product.description || "",
      price: String(product.price),
      is_available: product.is_available,
      sort_order: String(product.sort_order),
    });
    setImage(null);
    setSuccess("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function remove(product) {
    if (!window.confirm(`Hapus menu “${product.name}”? Nama dan harga pada riwayat pesanan tetap disimpan.`)) return;
    setError("");
    const { error: deleteError } = await supabase.from("products")
      .delete().eq("id", product.id).eq("business_id", profile.business_id);
    if (deleteError) {
      setError("Menu gagal dihapus. Coba kembali atau periksa koneksi.");
      return;
    }
    if (product.image_path) {
      const { error: imageError } = await supabase.storage.from("product-images").remove([product.image_path]);
      if (imageError) setSuccess("Menu terhapus; foto lama belum dapat dibersihkan.");
      else setSuccess("Menu berhasil dihapus.");
    } else {
      setSuccess("Menu berhasil dihapus.");
    }
    await load();
  }

  const visibleProducts = products.filter((product) => {
    const normalized = query.trim().toLocaleLowerCase("id-ID");
    return !normalized || product.name.toLocaleLowerCase("id-ID").includes(normalized);
  });

  return (
    <>
      <div className="page-heading">
        <div><span className="eyebrow">KATALOG USAHA</span><h1>Kelola menu</h1><p>Atur nama, harga, foto, dan ketersediaan produk Anda.</p></div>
      </div>
      {error && <Notice>{error}</Notice>}
      {success && <p className="success-message" role="status">{success}</p>}
      <section className="content-card product-editor">
        <div className="section-title-row"><h2>{editing ? "Ubah menu" : "Tambah produk"}</h2>{editing && <button className="text-button" onClick={resetForm} type="button"><X size={15} /> Batal</button>}</div>
        <form className="product-form" onSubmit={submit}>
          <label>Nama menu<input name="name" maxLength={120} onChange={updateForm} required value={form.name} /></label>
          <label>Kategori
            <select name="category_id" onChange={updateForm} value={form.category_id}>
              <option value="">Tanpa kategori</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </label>
          <label>Harga (Rp)<input name="price" inputMode="decimal" min="1" onChange={updateForm} required type="number" value={form.price} /></label>
          <label>Urutan tampil<input name="sort_order" inputMode="numeric" onChange={updateForm} type="number" value={form.sort_order} /></label>
          <label className="field-wide">Deskripsi<textarea name="description" maxLength={1000} onChange={updateForm} rows={3} value={form.description} /></label>
          <label className="field-wide upload-field">
            <span>Foto menu (JPG, PNG, WebP · maks. 5 MB)</span>
            <span className="file-control"><ImagePlus size={18} /><span>{image?.name || "Pilih foto dari perangkat"}</span><input accept="image/jpeg,image/png,image/webp" onChange={(event) => setImage(event.target.files?.[0] || null)} type="file" /></span>
          </label>
          <label className="checkbox-field"><input checked={form.is_available} name="is_available" onChange={updateForm} type="checkbox" /> Tersedia untuk dipesan</label>
          <div className="field-wide form-actions">
            <button className="button button-primary" disabled={saving} type="submit">
              {editing ? <Pencil size={16} /> : <Plus size={17} />}{saving ? "Menyimpan..." : editing ? "Simpan perubahan" : "Tambah produk"}
            </button>
          </div>
        </form>
      </section>
      <section className="content-card">
        <div className="section-title-row product-list-heading"><h2>Daftar menu</h2><span className="muted-label">{products.length} produk</span></div>
        <label className="search-field"><Search size={16} /><input aria-label="Cari menu" onChange={(event) => setQuery(event.target.value)} placeholder="Cari nama menu..." value={query} /></label>
        {loading ? <p className="inline-empty">Memuat menu...</p> : visibleProducts.length === 0 ? (
          <div className="simple-empty"><span className="empty-symbol"><ImagePlus size={22} /></span><p>{products.length ? "Menu tidak ditemukan." : "Belum ada produk. Tambahkan produk pertama Anda di atas."}</p></div>
        ) : (
          <div className="product-list">
            {visibleProducts.map((product) => (
              <article className="product-row" key={product.id}>
                {product.image_path
                  ? <img className="product-thumbnail" src={getPublicImageUrl(product.image_path)} alt="" />
                  : <div className="product-thumbnail image-placeholder"><ImagePlus size={18} /></div>}
                <div className="product-row-info">
                  <strong>{product.name}</strong>
                  <small>{categories.find((category) => category.id === product.category_id)?.name || "Tanpa kategori"}</small>
                  <span>{currency.format(product.price)}</span>
                </div>
                <span className={`availability-pill ${product.is_available ? "available" : "unavailable"}`}>
                  {product.is_available ? "Tersedia" : "Habis"}
                </span>
                <div className="row-actions">
                  <button className="icon-button" aria-label={`Ubah ${product.name}`} onClick={() => beginEdit(product)} type="button"><Pencil size={16} /></button>
                  <button className="icon-button danger-icon" aria-label={`Hapus ${product.name}`} onClick={() => remove(product)} type="button"><Trash2 size={16} /></button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function emptyForm() {
  return { name: "", category_id: "", description: "", price: "", is_available: true, sort_order: "0" };
}

export default ProductsPage;
