import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Tags, Trash2, X } from "lucide-react";
import Notice from "../components/Notice.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";

function CategoriesPage() {
  const { profile, supabase } = useAuth();
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data, error: loadError } = await supabase.from("categories")
      .select("id,name,sort_order,created_at")
      .eq("business_id", profile.business_id)
      .order("sort_order").order("name");
    if (loadError) setError("Kategori gagal dimuat.");
    else setCategories(data || []);
    setLoading(false);
  }, [profile.business_id, supabase]);

  useEffect(() => { load(); }, [load]);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    const cleanName = name.trim();
    if (!cleanName || cleanName.length > 80) {
      setError("Nama kategori wajib diisi dan maksimal 80 karakter.");
      return;
    }

    setSaving(true);
    const result = editing
      ? await supabase.from("categories").update({ name: cleanName }).eq("id", editing).eq("business_id", profile.business_id)
      : await supabase.from("categories").insert({ business_id: profile.business_id, name: cleanName });
    if (result.error) {
      setError(result.error.code === "23505" ? "Nama kategori tersebut sudah digunakan." : "Kategori gagal disimpan. Periksa akses atau masa langganan.");
    } else {
      setName("");
      setEditing(null);
      setSuccess(editing ? "Kategori berhasil diperbarui." : "Kategori berhasil ditambahkan.");
      await load();
    }
    setSaving(false);
  }

  async function remove(category) {
    if (!window.confirm(`Hapus kategori “${category.name}”? Produk yang berada dalam kategori ini tetap disimpan tanpa kategori.`)) return;
    setError("");
    const { error: deleteError } = await supabase.from("categories")
      .delete().eq("id", category.id).eq("business_id", profile.business_id);
    if (deleteError) setError("Kategori gagal dihapus. Periksa koneksi atau masa langganan.");
    else {
      setSuccess("Kategori berhasil dihapus.");
      await load();
    }
  }

  return (
    <>
      <div className="page-heading">
        <div><span className="eyebrow">KATALOG USAHA</span><h1>Kategori</h1><p>Kelompokkan menu supaya pelanggan lebih mudah memilih.</p></div>
      </div>
      {error && <Notice>{error}</Notice>}
      {success && <p className="success-message" role="status">{success}</p>}
      <section className="content-card">
        <h2>{editing ? "Ubah kategori" : "Tambah kategori"}</h2>
        <form className="inline-form" onSubmit={submit}>
          <label className="sr-only" htmlFor="category-name">Nama kategori</label>
          <input id="category-name" maxLength={80} onChange={(event) => setName(event.target.value)} placeholder="Contoh: Makanan utama" required value={name} />
          <button className="button button-primary" disabled={saving} type="submit">
            {editing ? <Pencil size={16} /> : <Plus size={17} />}{saving ? "Menyimpan..." : editing ? "Simpan" : "Tambah kategori"}
          </button>
          {editing && <button className="icon-button" onClick={() => { setEditing(null); setName(""); }} type="button" aria-label="Batal mengubah"><X size={16} /></button>}
        </form>
      </section>
      <section className="content-card">
        <div className="section-title-row"><h2>Daftar kategori</h2><span className="muted-label">{categories.length} kategori</span></div>
        {loading ? <p className="inline-empty">Memuat kategori...</p> : categories.length === 0 ? (
          <div className="simple-empty"><span className="empty-symbol"><Tags size={22} /></span><p>Belum ada kategori. Tambahkan kategori pertama untuk mulai menata menu.</p></div>
        ) : (
          <div className="data-list">
            {categories.map((category) => (
              <article className="data-row" key={category.id}>
                <div><strong>{category.name}</strong><small>Urutan {category.sort_order}</small></div>
                <div className="row-actions">
                  <button className="icon-button" aria-label={`Ubah ${category.name}`} onClick={() => { setEditing(category.id); setName(category.name); setSuccess(""); }} type="button"><Pencil size={16} /></button>
                  <button className="icon-button danger-icon" aria-label={`Hapus ${category.name}`} onClick={() => remove(category)} type="button"><Trash2 size={16} /></button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export default CategoriesPage;
