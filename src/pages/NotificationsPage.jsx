import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import Notice from "../components/Notice.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";

function NotificationsPage() {
  const { profile, supabase } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data, error: loadError } = await supabase.from("notifications")
      .select("id,kind,title,message,created_at,read_at")
      .eq("business_id", profile.business_id)
      .order("created_at", { ascending: false })
      .range(0, 49);
    if (loadError) setError("Notifikasi gagal dimuat.");
    else setNotifications(data || []);
    setLoading(false);
  }, [profile.business_id, supabase]);

  useEffect(() => { load(); }, [load]);

  async function markAsRead(notification) {
    const { error: updateError } = await supabase.from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", notification.id).eq("business_id", profile.business_id);
    if (updateError) setError("Notifikasi gagal ditandai sudah dibaca.");
    else await load();
  }

  return (
    <>
      <div className="page-heading"><div><span className="eyebrow">PEMBERITAHUAN</span><h1>Notifikasi</h1><p>Pembaruan trial, langganan, pembayaran, dan pesanan usaha Anda.</p></div></div>
      {error && <Notice>{error}</Notice>}
      <section className="content-card">
        {loading ? <p className="inline-empty">Memuat notifikasi...</p> : notifications.length === 0 ? (
          <div className="simple-empty"><span className="empty-symbol"><Bell size={22} /></span><p>Belum ada notifikasi.</p></div>
        ) : (
          <div className="notification-list">
            {notifications.map((item) => (
              <article className={`notification-row${item.read_at ? "" : " unread"}`} key={item.id}>
                <span className="notification-dot" />
                <div className="notification-content">
                  <strong>{item.title}</strong><p>{item.message}</p>
                  <small>{new Date(item.created_at).toLocaleString("id-ID")}</small>
                </div>
                {!item.read_at && <button className="text-button" onClick={() => markAsRead(item)} type="button"><CheckCheck size={16} /> Tandai dibaca</button>}
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export default NotificationsPage;
