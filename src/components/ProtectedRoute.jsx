import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";

function ProtectedRoute({ role }) {
  const { configured, loading, user, profile, error } = useAuth();

  if (!configured) return <RouteMessage title="Supabase belum dikonfigurasi" detail="Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY dari proyek Supabase Anda." />;
  if (loading) return <RouteMessage title="Memeriksa sesi" detail="Mohon tunggu sebentar." />;
  if (!user) return <Navigate to="/login" replace />;
  if (error) return <RouteMessage title="Sesi belum siap" detail={error} />;
  if (profile?.role !== role) {
    return <Navigate to={profile?.role === "super_admin" ? "/admin" : "/dashboard"} replace />;
  }
  return <Outlet />;
}

function RouteMessage({ title, detail }) {
  return (
    <main className="route-message">
      <div className="empty-symbol">!</div>
      <h1>{title}</h1>
      <p>{detail}</p>
    </main>
  );
}

export default ProtectedRoute;
