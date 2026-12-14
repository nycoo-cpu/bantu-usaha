import { ArrowRight, Check, ClipboardCheck, Smartphone, Store } from "lucide-react";
import { Link } from "react-router-dom";

const benefits = [
  {
    icon: Store,
    title: "Etalase usaha online",
    description: "Tampilkan menu dan informasi usaha dalam satu halaman yang mudah dibuka.",
  },
  {
    icon: Smartphone,
    title: "Pesanan lebih praktis",
    description: "Pelanggan memilih menu, lalu meneruskan pesanan lewat WhatsApp.",
  },
  {
    icon: ClipboardCheck,
    title: "Kelola dari satu tempat",
    description: "Lihat pesanan dan atur menu usaha dari dashboard yang sederhana.",
  },
];

function LandingPage() {
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="eyebrow"><span className="eyebrow-dot" /> Untuk usaha lokal Indonesia</span>
            <h1>Biar usaha lebih mudah <span>dikenal dan dipesan.</span></h1>
            <p className="hero-description">
              Buat pelanggan lebih mudah melihat menu dan menghubungi usaha Anda. Sederhana
              untuk dimulai, nyaman digunakan setiap hari.
            </p>
            <div className="hero-actions">
              <Link className="button button-primary" to="/login">
                Mulai sekarang <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <a className="text-link" href="#cara-kerja">Pelajari cara kerja</a>
            </div>
            <div className="hero-points">
              <span><Check size={16} /> Tanpa aplikasi pelanggan</span>
              <span><Check size={16} /> Pesanan diteruskan ke WhatsApp</span>
            </div>
          </div>
          <div className="hero-art" aria-label="Ilustrasi tampilan menu usaha">
            <div className="art-glow" />
            <div className="menu-card">
              <div className="menu-card-top">
                <span className="mini-logo"><Store size={17} /></span>
                <div><strong>Menu usaha</strong><small>Halaman publik</small></div>
                <span className="live-dot" aria-label="Contoh tampilan" />
              </div>
              <div className="menu-cover">
                <div className="cover-sun" />
                <div className="cover-bowl"><span /></div>
              </div>
              <div className="menu-card-body">
                <div className="skeleton-line line-long" />
                <div className="skeleton-line line-short" />
                <div className="menu-item">
                  <div className="food-thumb food-one">🍜</div>
                  <div className="menu-item-info"><strong>Produk pilihan</strong><small>Deskripsi singkat menu</small></div>
                  <span className="price-placeholder">Rp —</span>
                </div>
                <div className="menu-item">
                  <div className="food-thumb food-two">🥤</div>
                  <div className="menu-item-info"><strong>Menu favorit</strong><small>Informasi produk</small></div>
                  <span className="price-placeholder">Rp —</span>
                </div>
                <div className="preview-button">Lihat keranjang <ArrowRight size={15} /></div>
              </div>
            </div>
            <div className="floating-note"><span className="note-icon"><Check size={15} /></span><span><strong>Mudah dibagikan</strong><small>Satu tautan untuk pelanggan</small></span></div>
          </div>
        </div>
      </section>

      <section className="trust-strip">
        <div className="container trust-inner">
          <span>Dibuat untuk keseharian usaha</span>
          <div><span>WARUNG</span><span>KEDAI</span><span>KAFE</span><span>UMKM</span></div>
        </div>
      </section>

      <section className="section" id="fitur">
        <div className="container">
          <div className="section-heading">
            <span className="eyebrow">Lebih ringkas, tetap lengkap</span>
            <h2>Hal penting untuk usaha, <span>dalam satu tempat.</span></h2>
            <p>Fondasi yang mudah dipahami untuk membantu pelanggan menemukan dan memesan produk Anda.</p>
          </div>
          <div className="benefit-grid">
            {benefits.map(({ icon: Icon, title, description }, index) => (
              <article className="benefit-card" key={title}>
                <div className={`benefit-icon benefit-icon-${index + 1}`}><Icon size={22} /></div>
                <h3>{title}</h3>
                <p>{description}</p>
                <span className="card-arrow"><ArrowRight size={18} /></span>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="how-section" id="cara-kerja">
        <div className="container how-grid">
          <div>
            <span className="eyebrow">Mulai dengan sederhana</span>
            <h2>Siapkan usaha Anda dalam beberapa langkah.</h2>
            <p className="muted-copy">Pemilik usaha akan mendapatkan akses melalui undangan, kemudian mengelola informasi tokonya sendiri.</p>
          </div>
          <ol className="steps-list">
            <li><span>01</span><div><strong>Lengkapi profil usaha</strong><p>Masukkan informasi dasar agar pelanggan mengenal usaha Anda.</p></div></li>
            <li><span>02</span><div><strong>Tambahkan kategori dan menu</strong><p>Atur produk, harga, foto, serta ketersediaannya.</p></div></li>
            <li><span>03</span><div><strong>Bagikan tautan menu</strong><p>Pelanggan memilih menu dan mengirim konfirmasi melalui WhatsApp.</p></div></li>
          </ol>
        </div>
      </section>

      <section className="final-cta">
        <div className="container final-cta-inner">
          <div><h2>Usaha Anda, lebih mudah ditemukan.</h2><p>Mulai dengan tampilan yang rapi dan proses pesanan yang jelas.</p></div>
          <Link className="button button-white" to="/login">Masuk ke akun <ArrowRight size={18} /></Link>
        </div>
      </section>
    </>
  );
}

export default LandingPage;
