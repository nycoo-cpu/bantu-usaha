import { ArrowLeft, CircleHelp, CreditCard, Image, Menu as MenuIcon, QrCode, Store, Tags } from "lucide-react";
import { Link } from "react-router-dom";

const sectionInfo = {
  "Kelola Menu": { icon: MenuIcon, description: "Tambah dan atur produk, harga, foto, deskripsi, serta ketersediaan menu." },
  Kategori: { icon: Tags, description: "Kelompokkan produk agar pelanggan lebih mudah menemukan menu." },
  "Pesanan Masuk": { icon: Store, description: "Pantau pesanan baru dan kelola status pesanan usaha Anda." },
  "Riwayat Pesanan": { icon: Store, description: "Lihat kembali pesanan yang pernah masuk ke usaha Anda." },
  "Profil Usaha": { icon: Store, description: "Atur nama, alamat, kontak, jam operasional, dan informasi usaha." },
  "QR Code": { icon: QrCode, description: "Buka dan bagikan halaman menu publik usaha Anda." },
  Langganan: { icon: CreditCard, description: "Lihat masa trial, status akses, dan informasi pembayaran." },
  Bantuan: { icon: CircleHelp, description: "Temukan panduan dasar untuk menggunakan Bantu Usaha." },
  Pengaturan: { icon: Image, description: "Pengaturan akun dan preferensi usaha akan tersedia di sini." },
};

function SectionPage({ title }) {
  const { icon: Icon, description } = sectionInfo[title] || sectionInfo.Bantuan;

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">RUANG USAHA</span>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </div>
      <section className="empty-panel section-empty">
        <div className="empty-symbol"><Icon size={23} /></div>
        <h2>Fitur belum diaktifkan</h2>
        <p>Bagian ini akan tersambung ke data usaha Anda pada tahap pembangunan berikutnya. Tidak ada perubahan data yang dilakukan.</p>
        <Link className="button button-outline" to="/dashboard"><ArrowLeft size={16} /> Kembali ke dashboard</Link>
      </section>
    </>
  );
}

export default SectionPage;
