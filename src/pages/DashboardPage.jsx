import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Bell, Package, RefreshCw, ShoppingBag, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import Notice from "../components/Notice.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";

const money = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

function DashboardPage() {
  const { profile, supabase } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [business, setBusiness] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    if (!profile?.business_id) return;
    setLoading(true);
    setError("");
    const [metrics, businessResult, notificationResult] = await Promise.all([
      supabase.rpc("get_owner_dashboard_metrics"),
      supabase.from("businesses").select("name,slug,state").eq("id", profile.business_id).single(),
      supabase.from("notifications").select("id,title,message,created_at,read_at")
        .eq("business_id", profile.business_id).order("created_at", { ascending: false }).limit(5),
    ]);
    const firstError = metrics.error || businessResult.error || notificationResult.error;
    if (firstError) {
      setError("Ringkasan usaha gagal dimuat. Periksa koneksi, kebijakan akses, lalu coba muat ulang.");
      setLoading(false);
      return;
    }
    setDashboard(metrics.data);
    setBusiness(businessResult.data);
    setNotifications(notificationResult.data || []);
    setLoading(false);
  }, [profile?.business_id, supabase]);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  if (loading) return <PageState title="Memuat ringkasan usaha" />;
  if (error) {
    return (
      <>
        <PageHeading />
        <Notice>{error}</Notice>
        <button className="button button-outline refresh-button" onClick={loadDashboard} type="button">
          <RefreshCw size={16} /> Coba lagi
        </button>
      </>
    );
  }

  const subscriptionStatus = dashboard?.subscription_status;
  const expiry = subscriptionStatus === "trialing"
    ? dashboard.trial_ends_at
    : dashboard.current_period_end;
  const expired = subscriptionStatus === "expired" || (expiry && new Date(expiry) <= new Date());

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">DASHBOARD</span>
          <h1>Halo, {profile?.display_name || "Pemilik usaha"}</h1>
          <p>{business?.name || "Usaha Anda"} · Ringkasan aktivitas terbaru.</p>
        </div>
        <button className="icon-button" aria-label="Muat ulang dashboard" onClick={loadDashboard} type="button">
          <RefreshCw size={17} />
        </button>
      </div>
      {expired && (
        <div className="subscription-alert" role="alert">
          <strong>Akses usaha sedang terkunci.</strong>
          <span>Data tetap tersimpan. Ajukan pembayaran untuk memulihkan layanan.</span>
          <Link to="/dashboard/langganan">Buka langganan <ArrowRight size={14} /></Link>
        </div>
      )}
      {!expired && (
        <section className="setup-card">
          <div className="setup-icon"><Sparkles size={21} /></div>
          <div className="setup-copy">
            <span className="setup-kicker">{business?.slug ? `MENU / ${business.slug}` : "USAHA ANDA"}</span>
            <h2>{business?.name || "Usaha Anda"} siap menerima pesanan</h2>
            <p>
              Status langganan: <strong>{subscriptionStatus === "trialing" ? "Trial aktif" : "Aktif"}</strong>
              {expiry ? ` · berakhir ${new Date(expiry).toLocaleDateString("id-ID")}` : ""}
            </p>
            {business?.slug && <a className="inline-link" href={`/menu/${business.slug}`} target="_blank" rel="noreferrer">Buka halaman menu <ArrowRight size={16} /></a>}
          </div>
          <div className="setup-illustration" aria-hidden="true"><div className="setup-shop"><Package size={31} /></div></div>
        </section>
      )}
      <div className="section-title-row"><h2>Ringkasan aktivitas</h2><span className="muted-label">Hari ini</span></div>
      <section className="stat-grid" aria-label="Ringkasan aktivitas">
        <StatCard icon={ShoppingBag} label="Pesanan hari ini" value={dashboard.orders_today} tone="blue" />
        <StatCard icon={Bell} label="Pesanan baru" value={dashboard.new_orders} tone="orange" />
        <StatCard icon={Package} label="Produk tersedia" value={dashboard.available_products} tone="green" />
      </section>
      <section className="dashboard-lower-grid">
        <div className="recent-panel">
          <div className="section-title-row"><h2>Pesanan terbaru</h2><Link to="/dashboard/pesanan-masuk">Lihat pesanan <ArrowRight size={14} /></Link></div>
          <RecentOrders supabase={supabase} businessId={profile.business_id} />
        </div>
        <div className="recent-panel notifications-panel">
          <div className="section-title-row"><h2>Notifikasi</h2><Link to="/dashboard/notifikasi">Semua <ArrowRight size={14} /></Link></div>
          {notifications.length === 0
            ? <p className="inline-empty">Belum ada notifikasi.</p>
            : notifications.map((item) => (
              <article className={`notification-row${item.read_at ? "" : " unread"}`} key={item.id}>
                <span className="notification-dot" />
                <div><strong>{item.title}</strong><p>{item.message}</p><small>{new Date(item.created_at).toLocaleString("id-ID")}</small></div>
              </article>
            ))}
        </div>
      </section>
      {dashboard.completed_orders > 0 && (
        <p className="subtle-summary">
          Pesanan diproses: {dashboard.processing_orders} · Selesai: {dashboard.completed_orders}
        </p>
      )}
    </>
  );
}

function RecentOrders({ supabase, businessId }) {
  const [orders, setOrders] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    supabase.from("orders")
      .select("id,order_number,customer_name,total,status,created_at")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false })
      .limit(4)
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setFailed(true);
        else setOrders(data || []);
      });
    return () => { active = false; };
  }, [businessId, supabase]);

  if (failed) return <Notice>Pesanan gagal dimuat. Coba muat ulang dashboard.</Notice>;
  if (orders === null) return <p className="inline-empty">Memuat pesanan...</p>;
  if (orders.length === 0) return <p className="inline-empty">Belum ada pesanan masuk.</p>;
  return orders.map((order) => (
    <article className="order-row" key={order.id}>
      <div><strong>#{order.order_number} · {order.customer_name}</strong><small>{new Date(order.created_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</small></div>
      <span className={`status-pill status-${order.status}`}>{order.status}</span>
      <strong className="order-total">{money.format(order.total)}</strong>
    </article>
  ));
}

function StatCard({ icon: Icon, label, value, tone }) {
  return (
    <article className="stat-card">
      <span className={`stat-icon stat-${tone}`}><Icon size={19} /></span>
      <div><p>{label}</p><strong>{value ?? "—"}</strong></div>
    </article>
  );
}

function PageHeading() {
  return <div className="page-heading"><div><span className="eyebrow">DASHBOARD</span><h1>Ringkasan usaha</h1></div></div>;
}

function PageState({ title }) {
  return <div className="loading-state" role="status"><span className="loading-spinner" />{title}</div>;
}

export default DashboardPage;
