import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, KeyRound } from "lucide-react";
import Brand from "../components/Brand.jsx";
import Notice from "../components/Notice.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";

function PasswordResetPage() {
  const { configured, supabase } = useAuth();
  const hasRecoveryToken = new URLSearchParams(window.location.search).has("code") ||
    window.location.hash.includes("access_token");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    const values = new FormData(event.currentTarget);
    setLoading(true);
    if (hasRecoveryToken) {
      const password = String(values.get("password") || "");
      const confirm = String(values.get("confirm_password") || "");
      if (password.length < 10 || password !== confirm) {
        setMessage(password.length < 10 ? "Password harus terdiri dari minimal 10 karakter." : "Konfirmasi password tidak sama.");
        setLoading(false);
        return;
      }
      const { error } = await supabase.auth.updateUser({ password });
      setMessage(error ? "Password gagal diperbarui. Minta tautan reset baru." : "Password berhasil diperbarui. Silakan masuk.");
      setLoading(false);
      return;
    }

    const email = String(values.get("email") || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setMessage("Masukkan alamat email yang valid.");
      setLoading(false);
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setMessage(error
      ? "Tautan reset tidak dapat dikirim. Periksa konfigurasi email Supabase."
      : "Jika email terdaftar, tautan reset resmi akan dikirim ke alamat tersebut.");
    setLoading(false);
  }

  return (
    <div className="login-page activation-page">
      <section className="login-panel">
        <Brand />
        <Link className="back-link" to="/login"><ArrowLeft size={16} /> Kembali ke login</Link>
        <div className="login-heading">
          <span className="login-icon"><KeyRound size={21} /></span>
          <h1>{hasRecoveryToken ? "Atur password baru" : "Reset password"}</h1>
          <p>{hasRecoveryToken ? "Pilih password baru untuk akun Anda." : "Kami mengirim tautan reset resmi melalui Supabase Auth."}</p>
        </div>
        {!configured && <Notice>Supabase belum dikonfigurasi. Reset password belum tersedia.</Notice>}
        {configured && (
          <form className="login-form" onSubmit={handleSubmit} noValidate>
            {hasRecoveryToken ? (
              <>
                <label htmlFor="password">Password baru</label>
                <input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required />
                <label htmlFor="confirm_password">Ulangi password</label>
                <input id="confirm_password" name="confirm_password" type="password" autoComplete="new-password" minLength={10} required />
              </>
            ) : (
              <>
                <label htmlFor="email">Email akun</label>
                <input id="email" name="email" type="email" autoComplete="email" required />
              </>
            )}
            {message && <p className="form-message" role="status">{message}</p>}
            <button className="button button-primary button-full" disabled={loading} type="submit">
              {loading ? "Memproses..." : hasRecoveryToken ? "Simpan password" : "Kirim tautan reset"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}

export default PasswordResetPage;
