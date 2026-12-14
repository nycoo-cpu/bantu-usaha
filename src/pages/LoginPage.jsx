import { useState } from "react";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import Brand from "../components/Brand.jsx";
import Notice from "../components/Notice.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";

function LoginPage() {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const { configured, signIn, supabase } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setMessage("Masukkan alamat email yang valid.");
      return;
    }
    if (password.length < 8) {
      setMessage("Password harus terdiri dari minimal 8 karakter.");
      return;
    }
    if (!configured) {
      setMessage("Supabase belum dikonfigurasi. Isi pengaturan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.");
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await signIn(email, password);
      if (error) {
        setMessage("Email atau password salah, atau akun belum diaktifkan.");
        return;
      }
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle();
      if (profileError || !profile) {
        setMessage("Akun masuk, tetapi profil belum tersedia. Hubungi Super Admin.");
        return;
      }
      navigate(profile.role === "super_admin" ? "/admin" : "/dashboard", { replace: true });
    } catch {
      setMessage("Login gagal karena gangguan koneksi. Coba kembali.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-panel">
        <Brand />
        <Link className="back-link" to="/"><ArrowLeft size={16} /> Kembali ke beranda</Link>
        <div className="login-heading">
          <span className="login-icon"><LockKeyhole size={21} /></span>
          <h1>Selamat datang</h1>
          <p>Masuk ke ruang usaha Anda.</p>
        </div>
        <Notice>
          {configured
            ? "Akun owner hanya dapat dibuat oleh Super Admin melalui undangan."
            : "Login menunggu konfigurasi Supabase. Belum ada akun yang dapat masuk."}
        </Notice>
        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <label htmlFor="email">Email</label>
          <input autoComplete="email" id="email" name="email" placeholder="nama@email.com" type="email" required />
          <label htmlFor="password">Password</label>
          <input autoComplete="current-password" id="password" name="password" placeholder="Minimal 8 karakter" type="password" required minLength={8} />
          {message && <p className="form-message" role="alert">{message}</p>}
          <button className="button button-primary button-full" disabled={loading} type="submit">
            {loading ? "Memeriksa akun..." : "Masuk"}
          </button>
        </form>
        <Link className="reset-link" to="/reset-password">Lupa password?</Link>
        <p className="login-footnote">Akses pemilik usaha hanya diberikan melalui undangan Super Admin.</p>
      </div>
      <div className="login-aside">
        <div className="aside-orb" />
        <div className="aside-content">
          <span className="eyebrow eyebrow-light">BANTU USAHA</span>
          <h2>Lebih mudah mengelola usaha, setiap hari.</h2>
          <p>Atur menu dan pantau pesanan dalam satu ruang yang dibuat untuk bisnis lokal.</p>
        </div>
        <span className="aside-caption">Biar usaha lebih mudah dikenal dan dipesan.</span>
      </div>
    </div>
  );
}

export default LoginPage;
