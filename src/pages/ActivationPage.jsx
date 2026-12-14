import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, KeyRound } from "lucide-react";
import Brand from "../components/Brand.jsx";
import Notice from "../components/Notice.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";
import { getActivationDestination } from "../utils/activation.js";

function ActivationPage() {
  const { configured, supabase, reloadProfile } = useAuth();
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function verifyInvitation() {
      if (!configured) {
        setReady(true);
        return;
      }
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) {
        if (active) setMessage("Sesi aktivasi gagal diperiksa. Minta Super Admin mengirim undangan baru.");
        if (active) setReady(true);
        return;
      }
      if (sessionData.session) {
        if (active) setReady(true);
        return;
      }

      const tokenHash = new URLSearchParams(window.location.search).get("token_hash");
      const type = new URLSearchParams(window.location.search).get("type");
      if (!tokenHash || !["invite", "recovery"].includes(type)) {
        if (active) setMessage("Tautan aktivasi tidak valid atau sudah kedaluwarsa.");
        if (active) setReady(true);
        return;
      }
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
      if (active && error) setMessage("Tautan aktivasi tidak valid atau sudah kedaluwarsa.");
      if (active) setReady(true);
    }
    verifyInvitation();
    return () => { active = false; };
  }, [configured, supabase]);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") || "");
    const confirmPassword = String(formData.get("confirm_password") || "");
    if (password.length < 10) {
      setMessage("Password harus terdiri dari minimal 10 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      setMessage("Konfirmasi password tidak sama.");
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setMessage("Password gagal disimpan. Periksa tautan aktivasi lalu coba kembali.");
      setLoading(false);
      return;
    }
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !sessionData.session) {
      setMessage("Password tersimpan, tetapi sesi belum aktif. Masuk menggunakan email dan password baru.");
      setLoading(false);
      return;
    }
    const activatedProfile = await reloadProfile(sessionData.session);
    const destination = getActivationDestination(activatedProfile);
    if (!destination) {
      setMessage("Password tersimpan, tetapi profil usaha belum siap. Hubungi Super Admin.");
      setLoading(false);
      return;
    }
    navigate(destination, { replace: true });
  }

  return (
    <div className="login-page activation-page">
      <section className="login-panel">
        <Brand />
        <Link className="back-link" to="/"><ArrowLeft size={16} /> Kembali ke beranda</Link>
        <div className="login-heading">
          <span className="login-icon"><KeyRound size={21} /></span>
          <h1>Aktifkan akun</h1>
          <p>Buat password pribadi untuk ruang usaha Anda.</p>
        </div>
        {!configured && <Notice>Supabase belum dikonfigurasi. Aktivasi belum dapat dilakukan.</Notice>}
        {message && <p className="form-message" role="alert">{message}</p>}
        {configured && ready && !message && (
          <form className="login-form" onSubmit={handleSubmit} noValidate>
            <label htmlFor="password">Password baru</label>
            <input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required />
            <label htmlFor="confirm_password">Ulangi password</label>
            <input id="confirm_password" name="confirm_password" type="password" autoComplete="new-password" minLength={10} required />
            <p className="field-hint">Gunakan minimal 10 karakter dan jangan gunakan password dari akun lain.</p>
            <button className="button button-primary button-full" disabled={loading} type="submit">
              {loading ? "Menyimpan..." : "Simpan password dan aktifkan"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}

export default ActivationPage;
