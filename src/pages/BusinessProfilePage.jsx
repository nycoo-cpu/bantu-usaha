import { useCallback, useEffect, useState } from "react";
import { ImagePlus, Save } from "lucide-react";
import Notice from "../components/Notice.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";
import { getPublicImageUrl } from "../services/supabase.js";

function BusinessProfilePage() {
  const { profile, supabase, reloadProfile } = useAuth();
  const [form, setForm] = useState({ name: "", slug: "", whatsapp: "", address: "", hours: "", display_name: "", logo_url: "" });
  const [logo, setLogo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const [businessResult, profileResult] = await Promise.all([
      supabase.from("businesses")
        .select("name,slug,whatsapp,address,operating_hours,logo_url")
        .eq("id", profile.business_id).single(),
      supabase.from("profiles").select("display_name").eq("id", profile.id).single(),
    ]);
    if (businessResult.error || profileResult.error) {
      setError("Profil usaha gagal dimuat.");
    } else {
      const hours = businessResult.data.operating_hours;
      setForm({
        name: businessResult.data.name,
        slug: businessResult.data.slug,
        whatsapp: businessResult.data.whatsapp,
        address: businessResult.data.address || "",
        hours: typeof hours?.text === "string" ? hours.text : "",
        display_name: profileResult.data.display_name || "",
        logo_url: businessResult.data.logo_url || "",
      });
    }
    setLoading(false);
  }, [profile.business_id, profile.id, supabase]);

  useEffect(() => { load(); }, [load]);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    const name = form.name.trim();
    const slug = form.slug.trim().toLowerCase();
    const whatsapp = form.whatsapp.replace(/\D/g, "");
    const displayName = form.display_name.trim();
    if (name.length < 2 || name.length > 120 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) {
      setError("Nama usaha atau slug tidak valid. Slug gunakan huruf kecil, angka, dan tanda hubung.");
      return;
    }
    if (whatsapp.length < 8 || whatsapp.length > 15 || displayName.length < 2 || displayName.length > 120) {
      setError("Periksa nomor WhatsApp dan nama pemilik.");
      return;
    }
    if (form.address.length > 500 || form.hours.length > 500) {
      setError("Alamat dan jam operasional maksimal 500 karakter.");
      return;
    }
    if (logo && (!["image/jpeg", "image/png", "image/webp"].includes(logo.type) || logo.size > 5 * 1024 * 1024)) {
      setError("Logo harus berupa JPG, PNG, atau WebP dengan ukuran maksimal 5 MB.");
      return;
    }

    setSaving(true);
    let uploadedPath = null;
    let businessSaved = false;
    try {
      if (logo) {
        const extension = logo.type === "image/jpeg" ? "jpg" : logo.type.split("/")[1];
        uploadedPath = `${profile.business_id}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage.from("product-images")
          .upload(uploadedPath, logo, { contentType: logo.type, upsert: false });
        if (uploadError) throw new Error("Logo gagal diunggah. Periksa format dan ukuran file.");
      }

      const businessUpdate = await supabase.from("businesses").update({
        name,
        slug,
        whatsapp,
        address: form.address.trim(),
        operating_hours: { text: form.hours.trim() },
        ...(uploadedPath ? { logo_url: uploadedPath } : {}),
      }).eq("id", profile.business_id);
      if (businessUpdate.error) throw new Error(
        businessUpdate.error.code === "23505"
          ? "Slug sudah digunakan oleh usaha lain."
          : "Informasi usaha gagal disimpan.",
      );
      businessSaved = true;

      const profileUpdate = await supabase.from("profiles")
        .update({ display_name: displayName }).eq("id", profile.id);
      if (profileUpdate.error) throw new Error("Data usaha tersimpan, tetapi nama pemilik gagal diperbarui.");
      await reloadProfile();

      if (uploadedPath && form.logo_url) {
        const { error: cleanupError } = await supabase.storage.from("product-images").remove([form.logo_url]);
        if (cleanupError) setSuccess("Informasi tersimpan, tetapi logo lama belum dapat dibersihkan.");
        else setSuccess("Profil usaha berhasil diperbarui.");
      } else {
        setSuccess("Profil usaha berhasil diperbarui.");
      }
      setForm((current) => ({ ...current, logo_url: uploadedPath || current.logo_url }));
      setLogo(null);
    } catch (saveError) {
      if (uploadedPath && !businessSaved) {
        const { error: cleanupError } = await supabase.storage.from("product-images").remove([uploadedPath]);
        if (cleanupError) console.error("Gagal membersihkan logo yang batal disimpan.", cleanupError.message);
      }
      if (uploadedPath && businessSaved) {
        setForm((current) => ({ ...current, logo_url: uploadedPath }));
        setLogo(null);
      }
      setError(saveError instanceof Error ? saveError.message : "Profil usaha gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="loading-state">Memuat profil usaha...</p>;

  return (
    <>
      <div className="page-heading"><div><span className="eyebrow">INFORMASI USAHA</span><h1>Profil usaha</h1><p>Informasi ini ditampilkan kepada pelanggan di halaman menu.</p></div></div>
      {error && <Notice>{error}</Notice>}
      {success && <p className="success-message" role="status">{success}</p>}
      <section className="content-card">
        <form className="business-form" onSubmit={submit}>
          <label>Nama pemilik<input maxLength={120} onChange={(event) => setForm({ ...form, display_name: event.target.value })} required value={form.display_name} /></label>
          <label>Nama usaha<input maxLength={120} onChange={(event) => setForm({ ...form, name: event.target.value })} required value={form.name} /></label>
          <label>Alamat halaman menu
            <div className="slug-input"><span>/menu/</span><input maxLength={80} onChange={(event) => setForm({ ...form, slug: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })} required value={form.slug} /></div>
          </label>
          <label>Nomor WhatsApp (kode negara)<input autoComplete="tel" inputMode="tel" maxLength={18} onChange={(event) => setForm({ ...form, whatsapp: event.target.value })} placeholder="6281234567890" required value={form.whatsapp} /></label>
          <label className="field-wide">Alamat usaha<textarea maxLength={500} onChange={(event) => setForm({ ...form, address: event.target.value })} rows={2} value={form.address} /></label>
          <label className="field-wide">Jam operasional<textarea maxLength={500} onChange={(event) => setForm({ ...form, hours: event.target.value })} placeholder={"Contoh: Senin–Sabtu, 09.00–21.00"} rows={2} value={form.hours} /></label>
          <div className="field-wide">
            <span className="input-label">Logo usaha (JPG, PNG, WebP · maks. 5 MB)</span>
            <div className="logo-upload-row">
              {form.logo_url ? <img className="business-logo-preview" src={getPublicImageUrl(form.logo_url)} alt="Logo usaha saat ini" /> : <div className="business-logo-preview logo-empty"><ImagePlus size={22} /></div>}
              <label className="file-control file-control-compact"><ImagePlus size={17} /><span>{logo?.name || "Pilih logo"}</span><input accept="image/jpeg,image/png,image/webp" onChange={(event) => setLogo(event.target.files?.[0] || null)} type="file" /></label>
            </div>
          </div>
          <div className="field-wide form-actions"><button className="button button-primary" disabled={saving} type="submit"><Save size={16} />{saving ? "Menyimpan..." : "Simpan profil"}</button></div>
        </form>
      </section>
    </>
  );
}

export default BusinessProfilePage;
