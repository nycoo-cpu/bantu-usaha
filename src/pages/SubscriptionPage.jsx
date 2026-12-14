import { useCallback, useEffect, useState } from "react";
import { Clock3, ExternalLink, MessageCircle } from "lucide-react";
import Notice from "../components/Notice.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";

const currency = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const paymentLabels = { pending: "Menunggu verifikasi", approved: "Diterima", rejected: "Ditolak" };

function SubscriptionPage() {
  const { profile, supabase } = useAuth();
  const [subscription, setSubscription] = useState(null);
  const [businessName, setBusinessName] = useState("");
  const [instructions, setInstructions] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [proofLinks, setProofLinks] = useState({});
  const [proofLoading, setProofLoading] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const [businessResult, subscriptionResult, instructionsResult, paymentResult] = await Promise.all([
      supabase.from("businesses").select("name").eq("id", profile.business_id).single(),
      supabase.from("subscriptions")
        .select("status,trial_started_at,trial_ends_at,current_period_start,current_period_end")
        .eq("business_id", profile.business_id).single(),
      supabase.rpc("get_payment_instructions"),
      supabase.from("payments")
        .select("id,amount,payment_method,payment_status,verification_note,verified_at,created_at,proof_path")
        .eq("business_id", profile.business_id).order("created_at", { ascending: false }).limit(20),
    ]);
    const firstError = businessResult.error || subscriptionResult.error || instructionsResult.error || paymentResult.error;
    if (firstError) setError("Informasi langganan gagal dimuat.");
    else {
      setBusinessName(businessResult.data.name);
      setSubscription(subscriptionResult.data);
      setInstructions(instructionsResult.data);
      setPayments(paymentResult.data || []);
    }
    setLoading(false);
  }, [profile.business_id, supabase]);

  async function prepareProof(payment) {
    setProofLoading(payment.id);
    const { data, error: signedError } = await supabase.storage
      .from("payment-proofs").createSignedUrl(payment.proof_path, 300);
    if (signedError) setError("Bukti pembayaran gagal disiapkan.");
    else setProofLinks((links) => ({ ...links, [payment.id]: data.signedUrl }));
    setProofLoading("");
  }

  useEffect(() => { load(); }, [load]);

  if (loading) return <p className="loading-state">Memuat informasi langganan...</p>;

  const hasPendingPayment = payments.some((payment) => payment.payment_status === "pending");
  const expiry = subscription?.status === "trialing"
    ? subscription.trial_ends_at
    : subscription?.current_period_end;
  const expired = subscription?.status === "expired" || (expiry && new Date(expiry) <= new Date());

  return (
    <>
      <div className="page-heading"><div><span className="eyebrow">PAKET USAHA</span><h1>Langganan</h1><p>Periksa masa aktif dan hubungi Super Admin melalui WhatsApp.</p></div></div>
      {error && <Notice>{error}</Notice>}
      {expired && <div className="subscription-alert" role="alert"><strong>Layanan sedang terkunci.</strong><span>Data usaha dan riwayat pesanan tetap disimpan. Akses pulih setelah pembayaran disetujui.</span></div>}
      <section className="subscription-card">
        <div className="subscription-card-head">
          <div className="setup-icon"><MessageCircle size={21} /></div>
          <div><span className="setup-kicker">SATU PAKET</span><h2>Bantu Usaha</h2></div>
          <span className={`availability-pill ${expired ? "unavailable" : "available"}`}>{expired ? "Expired" : subscription?.status === "trialing" ? "Trial aktif" : "Aktif"}</span>
        </div>
        <div className="subscription-price">{currency.format(instructions?.subscription_amount || 50000)} <span>/ 30 hari</span></div>
        {subscription?.status === "trialing" && subscription.trial_started_at && (
          <p className="trial-detail">Trial gratis 7 × 24 jam dimulai {new Date(subscription.trial_started_at).toLocaleString("id-ID")}.</p>
        )}
        {expiry && <p className="expiry-line"><Clock3 size={15} />{expired ? "Berakhir pada " : "Masa aktif sampai "}{new Date(expiry).toLocaleString("id-ID")}</p>}
      </section>

      <section className="content-card">
        <h2>Berlangganan melalui WhatsApp</h2>
        <p className="payment-reminder">Klik untuk membuka chat dengan Super Admin dan menyampaikan minat berlangganan satu bulan. WhatsApp tidak mengirim pesan otomatis: periksa pesan lalu tekan Kirim. Anda dan Super Admin akan membahas QR atau instruksi pembayaran di WhatsApp. Masa aktif baru diperpanjang setelah pembayaran diterima dan dicatat oleh Super Admin.</p>
        {hasPendingPayment ? (
          <div className="pending-payment"><Clock3 size={18} /><div><strong>Pembayaran menunggu verifikasi</strong><p>Super Admin sedang memeriksa konfirmasi pembayaran yang sebelumnya dikirim.</p></div></div>
        ) : instructions?.support_whatsapp ? (
          <a
            className="button button-primary"
            href={`https://wa.me/${instructions.support_whatsapp}?text=${encodeURIComponent(`Halo Admin Bantu Usaha, saya ${businessName} ingin berlangganan paket Bantu Usaha selama 1 bulan (${currency.format(instructions.subscription_amount)}). Mohon kirimkan QR atau instruksi pembayaran. Saya memahami langganan aktif setelah pembayaran diterima dan dicatat oleh Super Admin.`)}`}
            rel="noopener noreferrer"
            target="_blank"
          >
            <MessageCircle size={17} />Minta informasi langganan via WhatsApp
          </a>
        ) : (
          <Notice>Nomor WhatsApp Super Admin belum diatur. Hubungi pengelola aplikasi.</Notice>
        )}
      </section>

      <section className="content-card">
        <div className="section-title-row"><h2>Riwayat pembayaran</h2><span className="muted-label">Data tidak dihapus saat langganan berakhir</span></div>
        {payments.length === 0 ? <p className="inline-empty">Belum ada konfirmasi pembayaran.</p> : (
          <div className="payment-history">
            {payments.map((payment) => (
              <article className="payment-history-row" key={payment.id}>
                <div><strong>{currency.format(payment.amount)}</strong><small>{new Date(payment.created_at).toLocaleString("id-ID")}</small>{payment.verification_note && <p>{payment.verification_note}</p>}</div>
                <span className={`status-pill status-${payment.payment_status}`}>{paymentLabels[payment.payment_status]}</span>
                {!payment.proof_path && <small>Pembayaran dicatat langsung oleh Super Admin</small>}
                {proofLinks[payment.id]
                  ? <a className="text-button" href={proofLinks[payment.id]} rel="noreferrer" target="_blank">Buka bukti <ExternalLink size={14} /></a>
                  : payment.proof_path && <button className="text-button" disabled={proofLoading === payment.id} onClick={() => prepareProof(payment)} type="button">{proofLoading === payment.id ? "Menyiapkan..." : "Lihat bukti"}</button>}
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export default SubscriptionPage;
