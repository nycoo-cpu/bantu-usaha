import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, ClipboardList, RefreshCw } from "lucide-react";
import Notice from "../components/Notice.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";

const pageSize = 20;
const statusNames = {
  baru: "Baru",
  dikonfirmasi: "Dikonfirmasi",
  diproses: "Diproses",
  siap: "Siap",
  selesai: "Selesai",
  ditolak: "Ditolak",
};
const nextStates = {
  baru: ["dikonfirmasi", "ditolak"],
  dikonfirmasi: ["diproses", "ditolak"],
  diproses: ["siap", "ditolak"],
  siap: ["selesai", "ditolak"],
  selesai: [],
  ditolak: [],
};
const orderTypes = { dine_in: "Makan di tempat", pickup: "Ambil sendiri", delivery: "Diantar" };
const currency = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

function OrdersPage({ historyOnly = false }) {
  const { profile, supabase } = useAuth();
  const [orders, setOrders] = useState([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(historyOnly ? "selesai" : "baru");
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyOrder, setBusyOrder] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    let request = supabase.from("orders")
      .select("id,order_number,customer_name,customer_phone,order_type,customer_note,status,total,created_at", { count: "exact" })
      .eq("business_id", profile.business_id)
      .order("created_at", { ascending: false });

    if (historyOnly) request = request.in("status", ["selesai", "ditolak"]);
    else if (filter !== "semua") request = request.eq("status", filter);
    const term = query.trim().replace(/[%_*]/g, "");
    if (term) request = request.ilike("customer_name", `%${term}%`);
    const { data, error: loadError, count } = await request.range(page * pageSize, page * pageSize + pageSize - 1);
    if (loadError) {
      setError("Daftar pesanan gagal dimuat.");
      setOrders([]);
      setTotal(0);
      setLoading(false);
      return;
    }

    const ids = (data || []).map((order) => order.id);
    let itemMap = {};
    if (ids.length) {
      const { data: itemData, error: itemError } = await supabase.from("order_items")
        .select("order_id,product_name,unit_price,quantity,line_total")
        .eq("business_id", profile.business_id).in("order_id", ids);
      if (itemError) {
        setError("Rincian produk pesanan gagal dimuat.");
        setLoading(false);
        return;
      }
      itemMap = (itemData || []).reduce((result, item) => {
        result[item.order_id] ||= [];
        result[item.order_id].push(item);
        return result;
      }, {});
    }
    setOrders((data || []).map((order) => ({ ...order, items: itemMap[order.id] || [] })));
    setTotal(count || 0);
    setLoading(false);
  }, [filter, historyOnly, page, profile.business_id, query, supabase]);

  useEffect(() => { load(); }, [load]);

  async function changeStatus(order, status) {
    setBusyOrder(order.id);
    setError("");
    setSuccess("");
    const { error: updateError } = await supabase.from("orders")
      .update({ status }).eq("id", order.id).eq("business_id", profile.business_id);
    if (updateError) setError("Status gagal diperbarui. Periksa apakah langganan usaha masih aktif.");
    else {
      setSuccess(`Pesanan #${order.order_number} diubah menjadi ${statusNames[status]}.`);
      await load();
    }
    setBusyOrder("");
  }

  return (
    <>
      <div className="page-heading">
        <div><span className="eyebrow">TRANSAKSI USAHA</span><h1>{historyOnly ? "Riwayat pesanan" : "Pesanan masuk"}</h1><p>Lihat detail pesanan dan perbarui statusnya.</p></div>
        <button className="icon-button" aria-label="Muat ulang pesanan" onClick={load} type="button"><RefreshCw size={17} /></button>
      </div>
      {error && <Notice>{error}</Notice>}
      {success && <p className="success-message" role="status">{success}</p>}
      <section className="content-card">
        <div className="toolbar">
          <label className="search-field"><ClipboardList size={16} /><input aria-label="Cari nama pelanggan" maxLength={60} onChange={(event) => { setPage(0); setQuery(event.target.value); }} placeholder="Cari nama pelanggan..." value={query} /></label>
          {!historyOnly && (
            <label className="filter-field">
              <span className="sr-only">Filter status</span>
              <select onChange={(event) => { setPage(0); setFilter(event.target.value); }} value={filter}>
                <option value="semua">Semua status</option>
                {Object.entries(statusNames).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
              </select>
            </label>
          )}
        </div>
        {loading ? <p className="inline-empty">Memuat pesanan...</p> : orders.length === 0 ? (
          <div className="simple-empty"><span className="empty-symbol"><ClipboardList size={22} /></span><p>{historyOnly ? "Belum ada riwayat pesanan." : "Belum ada pesanan untuk filter ini."}</p></div>
        ) : (
          <div className="orders-list">
            {orders.map((order) => (
              <article className="order-card" key={order.id}>
                <div className="order-card-head">
                  <div><strong>Pesanan #{order.order_number}</strong><small>{new Date(order.created_at).toLocaleString("id-ID")}</small></div>
                  <span className={`status-pill status-${order.status}`}>{statusNames[order.status]}</span>
                </div>
                <div className="order-customer">
                  <strong>{order.customer_name}</strong>
                  <a href={`tel:${order.customer_phone}`}>{order.customer_phone}</a>
                  <span>{orderTypes[order.order_type]}</span>
                </div>
                {order.items.map((item, index) => (
                  <div className="order-item-line" key={`${order.id}-${index}`}>
                    <span>{item.quantity} × {item.product_name}</span>
                    <span>{currency.format(item.line_total)}</span>
                  </div>
                ))}
                {order.customer_note && <p className="order-note">Catatan: {order.customer_note}</p>}
                <div className="order-card-bottom">
                  <strong>Total {currency.format(order.total)}</strong>
                  {!historyOnly && nextStates[order.status]?.length > 0 && (
                    <label className="status-control">
                      <span className="sr-only">Ubah status pesanan {order.order_number}</span>
                      <select disabled={busyOrder === order.id} onChange={(event) => {
                        if (event.target.value) changeStatus(order, event.target.value);
                        event.target.value = "";
                      }} defaultValue="">
                        <option value="" disabled>Ubah status...</option>
                        {nextStates[order.status].map((state) => <option key={state} value={state}>{statusNames[state]}</option>)}
                      </select>
                    </label>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
        <div className="pagination">
          <span>Menampilkan {total ? page * pageSize + 1 : 0}–{Math.min((page + 1) * pageSize, total)} dari {total}</span>
          <div>
            <button className="button button-outline" disabled={page === 0 || loading} onClick={() => setPage((value) => Math.max(0, value - 1))} type="button"><ArrowLeft size={15} /> Sebelumnya</button>
            <button className="button button-outline" disabled={(page + 1) * pageSize >= total || loading} onClick={() => setPage((value) => value + 1)} type="button">Berikutnya <ArrowRight size={15} /></button>
          </div>
        </div>
      </section>
    </>
  );
}

export default OrdersPage;
