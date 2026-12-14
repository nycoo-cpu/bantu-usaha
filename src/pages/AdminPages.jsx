import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  RefreshCw,
  Search,
  Store,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import Notice from "../components/Notice.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";

const pageSize = 20;
const currency = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

export function AdminDashboardPage() {
  const { supabase } = useAuth();
  const [metrics, setMetrics] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data, error: resultError } = await supabase.rpc("get_admin_dashboard_metrics");
    if (resultError) setError("Statistik admin gagal dimuat.");
    else setMetrics(data);
    setLoading(false);
  }, [supabase]);

  useEffect(() => { load(); }, [load]);
  return (
    <>
      <PageHeading eyebrow="RINGKASAN PLATFORM" title="Dashboard Super Admin" detail="Ringkasan usaha, pesanan, pembayaran, dan pendapatan terverifikasi." action={<button className="icon-button" onClick={load} type="button" aria-label="Muat ulang statistik"><RefreshCw size={17} /></button>} />
      {error && <Notice>{error}</Notice>}
      {loading ? <p className="loading-state">Memuat statistik...</p> : metrics && (
        <>
          <section className="admin-stats">
            <AdminStat label="Total usaha" value={metrics.total_businesses} icon={Store} />
            <AdminStat label="Usaha aktif" value={metrics.active_businesses} icon={Building2} />
            <AdminStat label="Usaha trial" value={metrics.trial_businesses} icon={Building2} />
            <AdminStat label="Usaha expired" value={metrics.expired_businesses} icon={Building2} />
            <AdminStat label="Semua pesanan" value={metrics.total_orders} icon={Building2} />
            <AdminStat label="Menunggu verifikasi" value={metrics.pending_payments} icon={Building2} />
            <AdminStat label="Pendapatan terverifikasi" value={currency.format(metrics.verified_revenue)} icon={Building2} />
          </section>
          <section className="admin-quick-links">
            <Link to="/admin/tambah-usaha"><span>Undang pemilik usaha</span><ArrowRight size={17} /></Link>
            <Link to="/admin/pembayaran"><span>Periksa pembayaran</span><ArrowRight size={17} /></Link>
            <Link to="/admin/usaha"><span>Kelola daftar usaha</span><ArrowRight size={17} /></Link>
          </section>
        </>
      )}
    </>
  );
}

export function AdminBusinessesPage() {
  const { supabase } = useAuth();
  const [businesses, setBusinesses] = useState([]);
  const [queryInput, setQueryInput] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => { setPage(0); setQuery(queryInput.trim()); }, 300);
    return () => window.clearTimeout(timer);
  }, [queryInput]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    let request = supabase.from("businesses")
      .select("id,name,owner_name,owner_email,slug,whatsapp,address,state,created_at,subscriptions!inner(status,trial_ends_at,current_period_end)", { count: "exact" })
      .order("created_at", { ascending: false });
    if (query) request = request.ilike("name", `%${query.replace(/[%_*]/g, "")}%`);
    if (filter === "pending" || filter === "suspended") request = request.eq("state", filter);
    if (["trialing", "active", "expired"].includes(filter)) request = request.eq("subscriptions.status", filter);
    const { data, error: loadError, count } = await request.range(page * pageSize, page * pageSize + pageSize - 1);
    if (loadError) {
      setError("Daftar usaha gagal dimuat.");
      setBusinesses([]);
      setTotal(0);
    } else {
      setBusinesses(data || []);
      setTotal(count || 0);
    }
    setLoading(false);
  }, [filter, page, query, supabase]);

  useEffect(() => { load(); }, [load]);

  async function changeBusinessState(business) {
    const nextState = business.state === "suspended" ? "active" : "suspended";
    const message = nextState === "suspended"
      ? `Nonaktifkan sementara ${business.name}? Data dan riwayat tetap disimpan.`
      : `Aktifkan kembali usaha ${business.name}? Status langganan tetap mengikuti masa aktifnya.`;
    if (!window.confirm(message)) return;
    const { error: updateError } = await supabase.from("businesses").update({ state: nextState }).eq("id", business.id);
    if (updateError) setError("Status usaha gagal diperbarui.");
    else {
      setSuccess(nextState === "suspended" ? "Usaha dinonaktifkan sementara." : "Usaha diaktifkan kembali.");
      await load();
    }
  }

  async function saveBusiness(event) {
    event.preventDefault();
    setError("");
    const values = new FormData(event.currentTarget);
    const patch = {
      name: String(values.get("name") || "").trim(),
      slug: String(values.get("slug") || "").trim().toLowerCase(),
      whatsapp: String(values.get("whatsapp") || "").replace(/\D/g, ""),
      address: String(values.get("address") || "").trim(),
    };
    if (!patch.name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(patch.slug)
      || patch.whatsapp.length < 8 || patch.whatsapp.length > 15
      || patch.address.length > 500) {
      setError("Data usaha tidak valid. Periksa nama, slug, nomor WhatsApp, dan alamat.");
      return;
    }
    const { error: updateError } = await supabase.from("businesses").update(patch).eq("id", editing.id);
    if (updateError) {
      setError(updateError.code === "23505" ? "Slug atau email pemilik sudah digunakan." : "Data usaha gagal diperbarui.");
      return;
    }
    setEditing(null);
    setSuccess("Data usaha berhasil diperbarui.");
    await load();
  }

  return (
    <>
      <PageHeading eyebrow="USAHA TERDAFTAR" title="Data usaha" detail="Cari, filter, dan kelola usaha yang terdaftar." />
      {error && <Notice>{error}</Notice>}{success && <p className="success-message" role="status">{success}</p>}
      <section className="content-card">
        <div className="toolbar">
          <label className="search-field"><Search size={16} /><input aria-label="Cari nama usaha" maxLength={100} onChange={(event) => setQueryInput(event.target.value)} placeholder="Cari nama usaha..." value={queryInput} /></label>
          <label className="filter-field"><span className="sr-only">Filter usaha</span>
            <select onChange={(event) => { setPage(0); setFilter(event.target.value); }} value={filter}>
              <option value="all">Semua status</option><option value="active">Langganan aktif</option>
              <option value="trialing">Trial</option><option value="expired">Expired</option>
              <option value="pending">Belum aktif</option><option value="suspended">Dinonaktifkan</option>
            </select>
          </label>
        </div>
        {loading ? <p className="loading-state">Memuat usaha...</p> : businesses.length === 0 ? <Empty label="Belum ada usaha yang sesuai." /> : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Usaha</th><th>Pemilik</th><th>Status</th><th>Dibuat</th><th>Aksi</th></tr></thead>
              <tbody>{businesses.map((business) => (
                <tr key={business.id}>
                  <td><strong>{business.name}</strong><small>/menu/{business.slug}</small></td>
                  <td>{business.owner_name}<small>{business.owner_email}</small></td>
                  <td><span className={`status-pill status-${business.state === "suspended" ? "ditolak" : business.subscriptions?.status || "baru"}`}>
                    {business.state === "suspended" ? "Dinonaktifkan" : statusLabel(business.subscriptions?.status)}
                  </span></td>
                  <td>{new Date(business.created_at).toLocaleDateString("id-ID")}</td>
                  <td><div className="row-actions">
                    <button className="text-button" onClick={() => setEditing(business)} type="button">Ubah</button>
                    {business.state !== "pending" && <button className="text-button" onClick={() => changeBusinessState(business)} type="button">{business.state === "suspended" ? "Aktifkan" : "Nonaktifkan"}</button>}
                  </div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
        <Pagination page={page} pageSize={pageSize} total={total} loading={loading} onPage={setPage} />
      </section>
      {editing && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(null); }}>
        <section className="modal-card" aria-labelledby="edit-business-title" aria-modal="true" role="dialog">
          <div className="section-title-row"><h2 id="edit-business-title">Ubah data usaha</h2><button className="text-button" onClick={() => setEditing(null)} type="button">Tutup</button></div>
          <form className="business-form" onSubmit={saveBusiness}>
            <label>Nama usaha<input defaultValue={editing.name} maxLength={120} name="name" required /></label>
            <div className="readonly-fields"><strong>Pemilik akun</strong><span>{editing.owner_name} · {editing.owner_email}</span><small>Email login tidak diubah dari formulir ini.</small></div>
            <label>Slug<input defaultValue={editing.slug} name="slug" required /></label>
            <label>WhatsApp<input defaultValue={editing.whatsapp} inputMode="tel" name="whatsapp" required /></label>
            <label>Alamat<textarea defaultValue={editing.address} maxLength={500} name="address" rows={2} /></label>
            <button className="button button-primary" type="submit">Simpan perubahan</button>
          </form>
        </section>
      </div>}
    </>
  );
}

export function AdminCreateOwnerPage() {
  const { supabase } = useAuth();
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setResult(null);
    setCopied(false);
    const values = new FormData(event.currentTarget);
    const formElement = event.currentTarget;
    const ownerName = String(values.get("owner_name") || "").trim();
    const businessName = String(values.get("business_name") || "").trim();
    const email = String(values.get("email") || "").trim();
    const whatsapp = String(values.get("whatsapp") || "").replace(/\D/g, "");
    const slug = String(values.get("slug") || "").trim();
    if (ownerName.length < 2 || businessName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      || whatsapp.length < 8 || whatsapp.length > 15
      || (slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))) {
      setError("Periksa nama, email, WhatsApp, dan slug.");
      return;
    }
    setLoading(true);
    const { data, error: functionError } = await supabase.functions.invoke("admin-create-owner", {
      body: {
        owner_name: ownerName,
        business_name: businessName,
        email,
        whatsapp,
        slug: slug || undefined,
        delivery: values.get("delivery"),
      },
    });
    if (functionError || data?.error) {
      let detail = data?.error;
      if (!detail && functionError?.context) {
        try { detail = (await functionError.context.json())?.error; }
        catch (readError) { console.error("Gagal membaca jawaban undangan owner.", readError); }
      }
      setError(detail || "Undangan gagal dibuat.");
    } else {
      setResult(data);
      formElement.reset();
    }
    setLoading(false);
  }

  async function copyActivationLink() {
    try {
      await navigator.clipboard.writeText(result.activation_link);
      setCopied(true);
    } catch (copyError) {
      console.error("Clipboard tidak tersedia.", copyError);
      setError("Browser tidak mengizinkan salin otomatis. Pilih tautan aktivasi lalu salin secara manual.");
    }
  }

  return (
    <>
      <PageHeading eyebrow="AKUN OWNER" title="Tambah usaha" detail="Undang pemilik untuk mengatur password sendiri. Tidak ada password default." />
      {error && <Notice>{error}</Notice>}
      {result && <div className="success-panel" role="status"><Check size={18} /><div><strong>{result.message}</strong><p>{result.business.name} · /menu/{result.business.slug}</p>
        {result.activation_link && <><label className="input-label" htmlFor="activation-link">Tautan aktivasi rahasia — berikan langsung kepada pemilik</label><textarea id="activation-link" readOnly rows={3} value={result.activation_link} /><button className="button button-outline" onClick={copyActivationLink} type="button"><Copy size={15} />{copied ? "Tersalin" : "Salin tautan"}</button></>}
      </div></div>}
      <section className="content-card admin-form-card">
        <form className="business-form" onSubmit={submit}>
          <label>Nama pemilik<input autoComplete="name" maxLength={120} name="owner_name" required /></label>
          <label>Nama usaha<input maxLength={120} name="business_name" required /></label>
          <label>Email pemilik<input autoComplete="email" maxLength={254} name="email" required type="email" /></label>
          <label>Nomor WhatsApp<input autoComplete="tel" inputMode="tel" maxLength={18} name="whatsapp" placeholder="6281234567890" required /></label>
          <label>Slug menu (opsional)<input maxLength={80} name="slug" placeholder="otomatis-dari-nama-usaha" /></label>
          <label>Metode undangan
            <select defaultValue="email" name="delivery">
              <option value="email">Email aktivasi (perlu SMTP Supabase)</option>
              <option value="manual">Tautan manual untuk diberikan langsung</option>
            </select>
          </label>
          <p className="field-wide helper-copy">Trial gratis 7 × 24 jam dimulai setelah pemilik mengaktifkan akun. Pemilik memilih password sendiri dari tautan aman.</p>
          <button className="button button-primary field-wide" disabled={loading} type="submit">{loading ? "Membuat undangan..." : "Buat undangan usaha"}</button>
        </form>
      </section>
    </>
  );
}

export function AdminOwnersPage() {
  const { supabase } = useAuth();
  const [owners, setOwners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    supabase.from("profiles")
      .select("id,display_name,created_at,businesses!profiles_business_id_fkey(id,name,owner_email,state)")
      .eq("role", "owner").order("created_at", { ascending: false }).range(0, 199)
      .then(({ data, error: loadError }) => {
        if (!active) return;
        if (loadError) setError("Daftar pemilik gagal dimuat.");
        else setOwners(data || []);
        setLoading(false);
      });
    return () => { active = false; };
  }, [supabase]);

  return (
    <>
      <PageHeading eyebrow="AKUN OWNER" title="Data pemilik" detail="Daftar akun pemilik yang diundang oleh Super Admin." />
      {error && <Notice>{error}</Notice>}
      <section className="content-card">
        {loading ? <p className="loading-state">Memuat pemilik...</p> : owners.length === 0 ? <Empty label="Belum ada akun pemilik." /> : (
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Pemilik</th><th>Email</th><th>Usaha</th><th>Status usaha</th></tr></thead>
            <tbody>{owners.map((owner) => {
              const business = Array.isArray(owner.businesses) ? owner.businesses[0] : owner.businesses;
              return <tr key={owner.id}><td><strong>{owner.display_name || "Belum diisi"}</strong></td><td>{business?.owner_email || "—"}</td><td>{business?.name || "—"}</td><td>{business?.state || "—"}</td></tr>;
            })}</tbody>
          </table></div>
        )}
      </section>
    </>
  );
}

export function AdminOrdersPage() {
  const { supabase } = useAuth();
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: loadError, count } = await supabase.from("orders")
      .select("id,order_number,business_id,customer_name,status,total,created_at,businesses(name)", { count: "exact" })
      .order("created_at", { ascending: false }).range(page * pageSize, page * pageSize + pageSize - 1);
    if (loadError) setError("Daftar pesanan gagal dimuat.");
    else { setOrders(data || []); setTotal(count || 0); setError(""); }
    setLoading(false);
  }, [page, supabase]);
  useEffect(() => { load(); }, [load]);

  return (
    <>
      <PageHeading eyebrow="TRANSAKSI PLATFORM" title="Semua pesanan" detail="Data pelanggan hanya tersedia untuk Super Admin dan pemilik usaha terkait." />
      {error && <Notice>{error}</Notice>}
      <section className="content-card">
        {loading ? <p className="loading-state">Memuat pesanan...</p> : orders.length === 0 ? <Empty label="Belum ada pesanan." /> : (
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>No.</th><th>Usaha</th><th>Pelanggan</th><th>Status</th><th>Total</th><th>Waktu</th></tr></thead>
            <tbody>{orders.map((order) => <tr key={order.id}><td>#{order.order_number}</td><td>{order.businesses?.name || "—"}</td><td>{order.customer_name}</td><td><span className={`status-pill status-${order.status}`}>{order.status}</span></td><td>{currency.format(order.total)}</td><td>{new Date(order.created_at).toLocaleString("id-ID")}</td></tr>)}</tbody>
          </table></div>
        )}
        <Pagination page={page} pageSize={pageSize} total={total} loading={loading} onPage={setPage} />
      </section>
    </>
  );
}

export function AdminSubscriptionsPage() {
  const { supabase } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [selectedBusiness, setSelectedBusiness] = useState(null);
  const [note, setNote] = useState("Pembayaran diterima dan dikonfirmasi melalui WhatsApp.");
  const requestIds = useRef(new Map());
  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: loadError } = await supabase.from("subscriptions")
      .select("business_id,status,trial_started_at,trial_ends_at,current_period_start,current_period_end,updated_at,businesses(name,slug,owner_email,state)")
      .order("updated_at", { ascending: false }).range(0, 199);
    if (loadError) setError("Data langganan gagal dimuat.");
    else { setRows(data || []); setError(""); }
    setLoading(false);
  }, [supabase]);
  useEffect(() => { load(); }, [load]);

  async function recordManualPayment(event) {
    event.preventDefault();
    if (!selectedBusiness || note.trim().length < 3 || note.trim().length > 500) {
      setError("Catatan verifikasi harus berisi 3 sampai 500 karakter.");
      return;
    }
    setSaving(true);
    setError("");
    setSuccess("");
    const { data, error: invokeError } = await supabase.functions.invoke("record-manual-payment", {
      body: {
        business_id: selectedBusiness.business_id,
        request_id: selectedBusiness.requestId,
        note: note.trim(),
      },
    });
    if (invokeError || data?.error) {
      let detail = data?.error;
      if (!detail && invokeError?.context) {
        try { detail = (await invokeError.context.json())?.error; }
        catch (readError) { console.error("Gagal membaca jawaban record-manual-payment.", readError); }
      }
      setError(detail || "Pembayaran manual gagal dicatat.");
    } else {
      setSuccess(`Pembayaran ${selectedBusiness.businesses?.name || ""} tercatat dan langganan diperpanjang 30 hari.`);
      requestIds.current.delete(selectedBusiness.business_id);
      setSelectedBusiness(null);
      await load();
    }
    setSaving(false);
  }

  return (
    <>
      <PageHeading eyebrow="MASA AKTIF" title="Langganan" detail="Periksa status trial, masa aktif, dan catat pembayaran WhatsApp yang telah dikonfirmasi." />
      {error && <Notice>{error}</Notice>}{success && <p className="success-message" role="status">{success}</p>}
      <section className="content-card">
        {loading ? <p className="loading-state">Memuat langganan...</p> : rows.length === 0 ? <Empty label="Belum ada data langganan." /> : (
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Usaha</th><th>Pemilik</th><th>Status</th><th>Mulai</th><th>Berakhir</th><th>Pembayaran manual</th></tr></thead>
            <tbody>{rows.map((row) => {
              const end = row.status === "trialing" ? row.trial_ends_at : row.current_period_end;
              return <tr key={row.business_id}><td><strong>{row.businesses?.name}</strong><small>/menu/{row.businesses?.slug}</small></td><td>{row.businesses?.owner_email}</td><td><span className={`status-pill status-${row.status}`}>{statusLabel(row.status)}</span></td><td>{(row.status === "trialing" ? row.trial_started_at : row.current_period_start) ? new Date(row.status === "trialing" ? row.trial_started_at : row.current_period_start).toLocaleDateString("id-ID") : "—"}</td><td>{end ? new Date(end).toLocaleString("id-ID") : "—"}</td><td>{row.businesses?.state === "active" ? <button className="text-button success-text" onClick={() => { const requestId = requestIds.current.get(row.business_id) || crypto.randomUUID(); requestIds.current.set(row.business_id, requestId); setSelectedBusiness({ ...row, requestId }); setNote("Pembayaran diterima dan dikonfirmasi melalui WhatsApp."); setError(""); }} type="button"><MessageCircle size={15} /> Catat pembayaran</button> : <span className="muted-label">Usaha belum aktif</span>}</td></tr>;
            })}</tbody>
          </table></div>
        )}
      </section>
      {selectedBusiness && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setSelectedBusiness(null); }}>
        <section className="modal-card" aria-labelledby="manual-payment-title" aria-modal="true" role="dialog">
          <div className="section-title-row"><h2 id="manual-payment-title">Catat pembayaran WhatsApp?</h2><button className="text-button" disabled={saving} onClick={() => setSelectedBusiness(null)} type="button">Tutup</button></div>
          <p className="helper-copy">Hanya lanjutkan setelah pembayaran usaha <strong>{selectedBusiness.businesses?.name}</strong> benar-benar diterima. Sistem akan mencatat pembayaran terverifikasi dan menambah masa aktif 30 hari.</p>
          <form className="business-form" onSubmit={recordManualPayment}>
            <label className="field-wide">Catatan verifikasi
              <textarea maxLength={500} minLength={3} onChange={(event) => setNote(event.target.value)} required rows={3} value={note} />
            </label>
            <button className="button button-primary" disabled={saving} type="submit">{saving ? "Mencatat pembayaran..." : "Ya, pembayaran diterima"}</button>
          </form>
        </section>
      </div>}
    </>
  );
}

export function AdminPaymentsPage() {
  const { supabase } = useAuth();
  const [payments, setPayments] = useState([]);
  const [proofLinks, setProofLinks] = useState({});
  const [loadingProof, setLoadingProof] = useState("");
  const [decision, setDecision] = useState(null);
  const [note, setNote] = useState("");
  const [filter, setFilter] = useState("pending");
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    let request = supabase.from("payments")
      .select("id,business_id,amount,payment_method,payment_status,proof_path,verification_note,verified_at,created_at,businesses(name,slug,owner_email)", { count: "exact" })
      .order("created_at", { ascending: false });
    if (filter !== "all") request = request.eq("payment_status", filter);
    const { data, error: loadError, count } = await request.range(page * pageSize, page * pageSize + pageSize - 1);
    if (loadError) {
      setError("Daftar pembayaran gagal dimuat.");
      setPayments([]);
      setTotal(0);
    } else {
      setPayments(data || []);
      setTotal(count || 0);
    }
    setLoading(false);
  }, [filter, page, supabase]);

  useEffect(() => { load(); }, [load]);

  async function prepareProof(payment) {
    setLoadingProof(payment.id);
    const { data, error: signedError } = await supabase.storage
      .from("payment-proofs").createSignedUrl(payment.proof_path, 300);
    if (signedError) setError("Bukti transfer gagal dibuka. Periksa akses penyimpanan.");
    else setProofLinks((links) => ({ ...links, [payment.id]: data.signedUrl }));
    setLoadingProof("");
  }

  async function verify(event) {
    event.preventDefault();
    if (!decision) return;
    const choice = decision.choice;
    if (choice === "rejected" && note.trim().length < 3) {
      setError("Tulis alasan penolakan, minimal 3 karakter.");
      return;
    }
    setSaving(true);
    setError("");
    const { data, error: invokeError } = await supabase.functions.invoke("verify-payment", {
      body: { payment_id: decision.id, decision: choice, note: note.trim() },
    });
    if (invokeError || data?.error) {
      let detail = data?.error;
      if (!detail && invokeError?.context) {
        try { detail = (await invokeError.context.json())?.error; }
        catch (readError) { console.error("Gagal membaca jawaban verify-payment.", readError); }
      }
      setError(detail || "Keputusan pembayaran gagal disimpan.");
    } else {
      setSuccess(choice === "approved"
        ? "Pembayaran disetujui; langganan aktif selama 30 hari."
        : "Pembayaran ditolak dan alasan dicatat.");
      setDecision(null);
      setNote("");
      await load();
    }
    setSaving(false);
  }

  return (
    <>
      <PageHeading eyebrow="HISTORI PEMBAYARAN" title="Pembayaran" detail="Periksa pembayaran terverifikasi dan histori keputusan Super Admin." />
      {error && <Notice>{error}</Notice>}{success && <p className="success-message" role="status">{success}</p>}
      <section className="content-card">
        <div className="toolbar">
          <label className="filter-field"><span className="sr-only">Filter pembayaran</span>
            <select onChange={(event) => { setPage(0); setFilter(event.target.value); }} value={filter}>
              <option value="pending">Menunggu verifikasi</option><option value="approved">Diterima</option>
              <option value="rejected">Ditolak</option><option value="all">Semua status</option>
            </select>
          </label>
        </div>
        {loading ? <p className="loading-state">Memuat pembayaran...</p> : payments.length === 0 ? <Empty label="Tidak ada pembayaran untuk filter ini." /> : (
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Usaha</th><th>Jumlah</th><th>Status</th><th>Dicatat</th><th>Bukti / metode</th><th>Aksi</th></tr></thead>
            <tbody>{payments.map((payment) => <tr key={payment.id}>
              <td><strong>{payment.businesses?.name}</strong><small>{payment.businesses?.owner_email}</small></td>
              <td>{currency.format(payment.amount)}</td>
              <td><span className={`status-pill status-${payment.payment_status}`}>{({ pending: "Menunggu", approved: "Diterima", rejected: "Ditolak" })[payment.payment_status]}</span></td>
              <td>{new Date(payment.created_at).toLocaleString("id-ID")}</td>
              <td>{payment.payment_method === "whatsapp_manual" ? <span>Pembayaran dicatat via WhatsApp</span> : proofLinks[payment.id]
                ? <a className="text-button" href={proofLinks[payment.id]} rel="noreferrer" target="_blank">Buka bukti <ExternalLink size={14} /></a>
                : payment.proof_path ? <button className="text-button" disabled={loadingProof === payment.id} onClick={() => prepareProof(payment)} type="button">{loadingProof === payment.id ? "Menyiapkan..." : "Lihat bukti"}</button> : <span>—</span>}</td>
              <td>{payment.payment_status === "pending" && <div className="row-actions">
                <button className="text-button success-text" onClick={() => { setDecision({ id: payment.id, choice: "approved" }); setNote(""); setError(""); }} type="button">Setujui</button>
                <button className="text-button danger-text" onClick={() => { setDecision({ id: payment.id, choice: "rejected" }); setNote(""); setError(""); }} type="button">Tolak</button>
              </div>}</td>
            </tr>)}</tbody>
          </table></div>
        )}
        <Pagination page={page} pageSize={pageSize} total={total} loading={loading} onPage={setPage} />
      </section>
      {decision && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDecision(null); }}>
        <section className="modal-card" aria-labelledby="verify-payment-title" aria-modal="true" role="dialog">
          <div className="section-title-row"><h2 id="verify-payment-title">{decision.choice === "approved" ? "Setujui pembayaran?" : "Tolak pembayaran?"}</h2><button className="text-button" onClick={() => setDecision(null)} type="button">Tutup</button></div>
          <p className="helper-copy">{decision.choice === "approved"
            ? "Pastikan transfer pada rekening benar-benar diterima. Setelah disetujui, layanan aktif 30 hari sejak waktu verifikasi."
            : "Jelaskan alasan penolakan agar pemilik usaha dapat memperbaiki konfirmasi."}</p>
          <form className="business-form" onSubmit={verify}>
            <label className="field-wide">Catatan {decision.choice === "rejected" ? "(wajib)" : "(opsional)"}
              <textarea maxLength={500} onChange={(event) => setNote(event.target.value)} required={decision.choice === "rejected"} rows={3} value={note} />
            </label>
            <button className={`button ${decision.choice === "approved" ? "button-primary" : "button-danger"}`} disabled={saving} type="submit">
              {saving ? "Menyimpan keputusan..." : decision.choice === "approved" ? "Ya, setujui pembayaran" : "Tolak pembayaran"}
            </button>
          </form>
        </section>
      </div>}
    </>
  );
}

export function AdminNotificationsPage() {
  const { supabase } = useAuth();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    supabase.from("notifications")
      .select("id,business_id,title,message,kind,created_at,businesses(name)")
      .order("created_at", { ascending: false }).range(0, 199)
      .then(({ data, error: loadError }) => {
        if (!active) return;
        if (loadError) setError("Notifikasi sistem gagal dimuat.");
        else setRows(data || []);
        setLoading(false);
      });
    return () => { active = false; };
  }, [supabase]);
  return (
    <>
      <PageHeading eyebrow="PEMBERITAHUAN" title="Notifikasi" detail="Notifikasi otomatis trial, expired, pesanan, dan pembayaran." />
      {error && <Notice>{error}</Notice>}
      <section className="content-card">{loading ? <p className="loading-state">Memuat notifikasi...</p> : rows.length === 0 ? <Empty label="Belum ada notifikasi." /> : <div className="notification-list">{rows.map((row) => <article className="notification-row" key={row.id}><span className="notification-dot" /><div className="notification-content"><strong>{row.title} · {row.businesses?.name || "Usaha"}</strong><p>{row.message}</p><small>{new Date(row.created_at).toLocaleString("id-ID")}</small></div></article>)}</div>}</section>
    </>
  );
}

export function AdminActivityPage() {
  const { supabase } = useAuth();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    supabase.from("activity_logs")
      .select("id,business_id,actor_id,action,entity_type,entity_id,details,created_at,businesses(name)")
      .order("created_at", { ascending: false }).range(0, 199)
      .then(({ data, error: loadError }) => {
        if (!active) return;
        if (loadError) setError("Aktivitas sistem gagal dimuat.");
        else setRows(data || []);
        setLoading(false);
      });
    return () => { active = false; };
  }, [supabase]);
  return (
    <>
      <PageHeading eyebrow="AUDIT" title="Aktivitas sistem" detail="Log aktivitas tidak menyimpan password atau kredensial." />
      {error && <Notice>{error}</Notice>}
      <section className="content-card">{loading ? <p className="loading-state">Memuat aktivitas...</p> : rows.length === 0 ? <Empty label="Belum ada aktivitas tercatat." /> : (
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Aktivitas</th><th>Usaha</th><th>Jenis data</th><th>Waktu</th></tr></thead>
          <tbody>{rows.map((row) => <tr key={row.id}><td><strong>{row.action}</strong><small>{row.actor_id ? `Akun ${row.actor_id}` : "Sistem"}</small></td><td>{row.businesses?.name || "—"}</td><td>{row.entity_type}</td><td>{new Date(row.created_at).toLocaleString("id-ID")}</td></tr>)}</tbody>
        </table></div>
      )}</section>
    </>
  );
}

export function AdminSettingsPage() {
  const { supabase } = useAuth();
  const [form, setForm] = useState({
    support_whatsapp: "",
    subscription_amount: "50000",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  useEffect(() => {
    let active = true;
    supabase.from("app_settings").select("support_whatsapp,subscription_amount").eq("id", 1).single()
      .then(({ data, error: loadError }) => {
        if (!active) return;
        if (loadError) setError("Pengaturan pembayaran gagal dimuat.");
        else setForm({ ...data, subscription_amount: String(data.subscription_amount) });
        setLoading(false);
      });
    return () => { active = false; };
  }, [supabase]);

  async function save(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    const amount = Number(form.subscription_amount);
    const supportWhatsapp = form.support_whatsapp.replace(/\D/g, "");
    if (!/^[0-9]{8,15}$/.test(supportWhatsapp)
      || !Number.isInteger(amount) || amount < 1000 || amount > 100000000) {
      setError("Masukkan nomor WhatsApp internasional 8–15 digit dan harga paket yang valid.");
      return;
    }
    setSaving(true);
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      setError("Sesi Super Admin tidak valid. Masuk kembali lalu coba lagi.");
      setSaving(false);
      return;
    }
    const { error: saveError } = await supabase.from("app_settings").update({
      support_whatsapp: supportWhatsapp,
      subscription_amount: amount,
      updated_by: userData.user.id,
      updated_at: new Date().toISOString(),
    }).eq("id", 1);
    if (saveError) setError("Pengaturan gagal disimpan.");
    else setSuccess("Pengaturan pembayaran berhasil disimpan.");
    setSaving(false);
  }

  return (
    <>
      <PageHeading eyebrow="KONFIGURASI PLATFORM" title="Pengaturan" detail="Atur kontak WhatsApp dan harga paket tunggal." />
      {error && <Notice>{error}</Notice>}{success && <p className="success-message" role="status">{success}</p>}
      <section className="content-card">
        {loading ? <p className="loading-state">Memuat pengaturan...</p> : (
          <form className="business-form" onSubmit={save}>
            <label>Nomor WhatsApp admin<input inputMode="numeric" maxLength={15} onChange={(event) => setForm({ ...form, support_whatsapp: event.target.value })} required value={form.support_whatsapp} /></label>
            <label>Harga paket (Rp)<input inputMode="numeric" min="1000" onChange={(event) => setForm({ ...form, subscription_amount: event.target.value })} required type="number" value={form.subscription_amount} /></label>
            <p className="field-wide helper-copy">Masukkan nomor WhatsApp format internasional tanpa tanda + atau spasi, misalnya 6281234567890. Diskusi pembayaran dilakukan langsung oleh Owner dan Super Admin di WhatsApp. Catat perpanjangan hanya setelah pembayaran diterima.</p>
            <button className="button button-primary field-wide" disabled={saving} type="submit">{saving ? "Menyimpan..." : "Simpan pengaturan"}</button>
          </form>
        )}
      </section>
    </>
  );
}

function PageHeading({ eyebrow, title, detail, action }) {
  return <div className="page-heading"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{detail}</p></div>{action}</div>;
}

function AdminStat({ label, value, icon: Icon }) {
  return <article className="admin-stat"><span className="stat-icon stat-blue"><Icon size={19} /></span><div><p>{label}</p><strong>{value ?? "—"}</strong></div></article>;
}

function Empty({ label }) {
  return <div className="simple-empty"><span className="empty-symbol"><Users size={21} /></span><p>{label}</p></div>;
}

function Pagination({ page, pageSize: size, total, loading, onPage }) {
  return <div className="pagination"><span>Menampilkan {total ? page * size + 1 : 0}–{Math.min((page + 1) * size, total)} dari {total}</span><div>
    <button className="button button-outline" disabled={page === 0 || loading} onClick={() => onPage((value) => Math.max(0, value - 1))} type="button"><ArrowLeft size={15} /> Sebelumnya</button>
    <button className="button button-outline" disabled={(page + 1) * size >= total || loading} onClick={() => onPage((value) => value + 1)} type="button">Berikutnya <ArrowRight size={15} /></button>
  </div></div>;
}

function statusLabel(status) {
  return ({ pending: "Menunggu aktivasi", trialing: "Trial", active: "Aktif", expired: "Expired" })[status] || "—";
}
