import { useEffect, useState } from "react";
import { CircleHelp, CreditCard, ExternalLink, KeyRound, Store } from "lucide-react";
import { Link } from "react-router-dom";
import Notice from "../components/Notice.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";

function SectionPage({ title }) {
  const { profile, user, supabase } = useAuth();
  const [supportWhatsapp, setSupportWhatsapp] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (title !== "Bantuan") return;
    let active = true;
    supabase.rpc("get_payment_instructions").then(({ data, error: resultError }) => {
      if (!active) return;
      if (resultError) setError("Informasi bantuan gagal dimuat. Coba muat ulang halaman.");
      else setSupportWhatsapp(data?.support_whatsapp || "");
    });
    return () => { active = false; };
  }, [supabase, title]);

  if (title === "Bantuan") {
    return (
      <>
        <div className="page-heading"><div><span className="eyebrow">PUSAT BANTUAN</span><h1>Bantuan</h1><p>Panduan singkat menggunakan Bantu Usaha.</p></div></div>
        {error && <Notice>{error}</Notice>}
        <section className="content-card help-faq">
          <details open><summary>Bagaimana pelanggan membuka menu?</summary><p>Bagikan tautan pada halaman QR Code. Menu dapat dibuka tanpa akun pelanggan.</p></details>
          <details><summary>Kapan pesanan masuk ke dashboard?</summary><p>Pesanan dicatat sebelum pelanggan membuka WhatsApp. Pelanggan tetap perlu menekan tombol Kirim sendiri untuk menghubungi usaha.</p></details>
          <details><summary>Bagaimana cara memperpanjang langganan?</summary><p>Buka halaman Langganan dan mulai chat WhatsApp dengan Super Admin. Bahas QR atau instruksi pembayaran langsung di chat. Layanan diperpanjang setelah pembayaran diterima dan dicatat Super Admin.</p></details>
          <details><summary>Apa yang terjadi saat langganan habis?</summary><p>Menu publik dan pengelolaan usaha dikunci, tetapi data usaha serta riwayat pesanan tetap disimpan. Akses kembali setelah pembayaran disetujui.</p></details>
        </section>
        {supportWhatsapp && (
          <a className="button button-primary" href={`https://wa.me/${supportWhatsapp}?text=${encodeURIComponent("Halo Admin Bantu Usaha, saya membutuhkan bantuan.")}`} rel="noopener noreferrer" target="_blank">
            Hubungi bantuan melalui WhatsApp <ExternalLink size={16} />
          </a>
        )}
      </>
    );
  }

  return (
    <>
      <div className="page-heading"><div><span className="eyebrow">AKUN USAHA</span><h1>Pengaturan</h1><p>Kelola informasi usaha dan keamanan akun Anda.</p></div></div>
      <section className="content-card">
        <h2>Informasi akun</h2>
        <p className="helper-copy">Nama pemilik: <strong>{profile?.display_name || "—"}</strong></p>
        <p className="helper-copy">Email login: <strong>{user?.email || "—"}</strong></p>
      </section>
      <section className="admin-quick-links owner-settings-links">
        <Link to="/dashboard/profil-usaha"><span><Store size={17} /> Profil dan kontak usaha</span></Link>
        <Link to="/dashboard/langganan"><span><CreditCard size={17} /> Status dan pembayaran</span></Link>
        <Link to="/reset-password"><span><KeyRound size={17} /> Atur ulang password</span></Link>
      </section>
      <p className="field-hint"><CircleHelp size={15} /> Perubahan email login dilakukan oleh Super Admin untuk menjaga keamanan akun.</p>
    </>
  );
}

export default SectionPage;
