import { NavLink, Outlet } from "react-router-dom";
import { useState } from "react";
import {
  ClipboardList,
  CircleHelp,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Bell,
  Menu as MenuIcon,
  QrCode,
  Settings,
  Tags,
  Store,
} from "lucide-react";
import Brand from "../components/Brand.jsx";
import Notice from "../components/Notice.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";

const navigation = [
  { label: "Beranda", path: "/dashboard", icon: LayoutDashboard, end: true },
  { label: "Kelola Menu", path: "/dashboard/kelola-menu", icon: MenuIcon },
  { label: "Kategori", path: "/dashboard/kategori", icon: Tags },
  { label: "Pesanan Masuk", path: "/dashboard/pesanan-masuk", icon: ClipboardList },
  { label: "Riwayat Pesanan", path: "/dashboard/riwayat-pesanan", icon: ClipboardList },
  { label: "Profil Usaha", path: "/dashboard/profil-usaha", icon: Store },
  { label: "QR Code", path: "/dashboard/qr-code", icon: QrCode },
  { label: "Langganan", path: "/dashboard/langganan", icon: CreditCard },
  { label: "Notifikasi", path: "/dashboard/notifikasi", icon: Bell },
  { label: "Bantuan", path: "/dashboard/bantuan", icon: CircleHelp },
];

function DashboardLayout() {
  const { profile, signOut } = useAuth();
  const [logoutError, setLogoutError] = useState("");

  async function handleSignOut() {
    setLogoutError("");
    const { error } = await signOut();
    if (error) setLogoutError("Keluar gagal. Periksa koneksi lalu coba kembali.");
  }

  return (
    <div className="dashboard-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <Brand />
        </div>
        <div className="sidebar-label">MENU USAHA</div>
        <nav className="sidebar-nav" aria-label="Menu dashboard">
          {navigation.map(({ label, path, icon: Icon, end }) => (
            <NavLink
              className={({ isActive }) => `sidebar-link${isActive ? " active" : ""}`}
              end={end}
              key={path}
              to={path}
            >
              <Icon size={19} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <NavLink className="sidebar-link" to="/dashboard/pengaturan">
            <Settings size={19} aria-hidden="true" />
            <span>Pengaturan</span>
          </NavLink>
          <button className="sidebar-link sidebar-button" onClick={handleSignOut} type="button">
            <LogOut size={19} aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>
      <div className="dashboard-main">
        <header className="dashboard-topbar">
          <div className="topbar-title">Ruang usaha</div>
          <div className="topbar-account">
            <div className="owner-chip">
              <span className="avatar">BU</span>
              <span>{profile?.display_name || "Pemilik usaha"}</span>
            </div>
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

export default DashboardLayout;
