import { Link } from "react-router-dom";

function NotFoundPage() {
  return (
    <section className="not-found container">
      <span className="eyebrow">404 · HALAMAN TIDAK DITEMUKAN</span>
      <h1>Sepertinya halaman ini tidak ada.</h1>
      <p>Periksa kembali alamat yang Anda buka atau kembali ke beranda.</p>
      <Link className="button button-primary" to="/">Kembali ke beranda</Link>
    </section>
  );
}

export default NotFoundPage;
