import { useEffect, useState } from "react";
import { Download, ExternalLink, QrCode } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import Notice from "../components/Notice.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";

function QrCodePage() {
  const { profile, supabase } = useAuth();
  const [slug, setSlug] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const url = slug ? `${window.location.origin}/menu/${slug}` : "";

  useEffect(() => {
    let active = true;
    supabase.from("businesses").select("slug").eq("id", profile.business_id).single()
      .then(({ data, error: loadError }) => {
        if (!active) return;
        if (loadError) setError("Tautan menu gagal dimuat.");
        else setSlug(data.slug);
        setLoading(false);
      });
    return () => { active = false; };
  }, [profile.business_id, supabase]);

  function downloadQr() {
    const svg = document.querySelector("#business-qr svg");
    if (!svg) {
      setError("QR Code belum siap diunduh.");
      return;
    }
    const source = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = `qr-menu-${slug}.svg`;
    anchor.click();
    URL.revokeObjectURL(objectUrl);
  }

  return (
    <>
      <div className="page-heading"><div><span className="eyebrow">BAGIKAN MENU</span><h1>QR Code usaha</h1><p>Pelanggan dapat memindai QR Code untuk membuka menu online.</p></div></div>
      {error && <Notice>{error}</Notice>}
      <section className="content-card qr-card">
        {loading ? <p className="loading-state">Memuat tautan menu...</p> : slug ? (
          <>
            <div className="qr-preview" id="business-qr"><QRCodeSVG value={url} size={220} level="M" includeMargin /></div>
            <div className="qr-copy">
              <span className="empty-symbol"><QrCode size={22} /></span>
              <h2>QR Code menu Anda</h2>
              <p>Unduh dan cetak QR Code ini untuk meja, etalase, atau kemasan usaha.</p>
              <a className="public-url" href={url} target="_blank" rel="noreferrer">{url} <ExternalLink size={14} /></a>
              <div className="qr-actions">
                <button className="button button-primary" onClick={downloadQr} type="button"><Download size={17} /> Unduh QR Code (SVG)</button>
                <a className="button button-outline" href={url} target="_blank" rel="noreferrer">Buka halaman menu</a>
              </div>
            </div>
          </>
        ) : <p className="inline-empty">Tautan menu belum tersedia.</p>}
      </section>
    </>
  );
}

export default QrCodePage;
