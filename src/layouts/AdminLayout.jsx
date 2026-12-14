import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  Activity,
  Bell,
  Building2,
  CreditCard,
  LayoutDashboard,
  LogOut,
  ReceiptText,
  Settings,
  Store,
  Users,
} from "lucide-react";
import Brand from "../components/Brand.jsx";
import Notice from "../components/Notice.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";

const navigation = [
  { label: "Dashboard", path: "/admin", icon: LayoutDashboard, end: true },
  { label: "Data Usaha", path: "/admin/usaha", icon: Store },
  { label: "Tambah Usaha", path: "/admin/tambah-usaha", icon: Building2 },
  { label: "Data Pemilik", path: "/admin/pemilik", icon: Users },
  { label: "Semua Pesanan", path: "/admin/pesanan", icon: ReceiptText },
  { label: "Langganan", path: "/admin/langganan", icon: CreditCard },
  { label: "Pembayaran", path: "/admin/pembayaran", icon: CreditCard },
  { label: "Notifikasi", path: "/admin/notifikasi", icon: Bell },
  { label: "Aktivitas Sistem", path: "/admin/aktivitas", icon: Activity },
  { label: "Pengaturan", path: "/admin/pengaturan", icon: Settings },
];

function AdminLayout() {
  const { profile, signOut } = useAuth();
  const [logoutError, setLogoutError] = useState("");

  async function handleSignOut() {
    setLogoutError("");
    const { error } = await signOut();
    if (error) setLogoutError("Keluar gagal. Coba kembali.");
  }

  return (
    <div className="dashboard-shell admin-shell">
      <aside className="sidebar">
        <div className="sidebar-brand"><Brand /></div>
        <div className="sidebar-label">PENGELOLAAN</div>
        <nav className="sidebar-nav" aria-label="Menu Super Admin">
          {navigation.map(({ label, path, icon: Icon, end }) => (
            <NavLink className={({ isActive }) => `sidebar-link${isActive ? " active" : ""}`} end={end} key={path} to={path}>
              <Icon size={19} aria-hidden="true" /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className="sidebar-link sidebar-button" onClick={handleSignOut} type="button">
            <LogOut size={19} aria-hidden="true" /><span>Keluar</span>
          </button>
        </div>
      </aside>
      <div className="dashboard-main">
        <header className="dashboard-topbar">
          <div className="topbar-title">Panel Super Admin</div>
          <div className="topbar-account">
            <div className="owner-chip"><span className="avatar">SA</span><span>{profile?.display_name || "Super Admin"}</span></div>
            <button className="topbar-logout" aria-label="Keluar" onClick={handleSignOut} type="button"><LogOut size={18} /></button>
          </div>
        </header>
        <main className="dashboard-content">
          {logoutError && <Notice>{logoutError}</Notice>}
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
