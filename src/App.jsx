import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "./layouts/AppLayout.jsx";
import AdminLayout from "./layouts/AdminLayout.jsx";
import DashboardLayout from "./layouts/DashboardLayout.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import LandingPage from "./pages/LandingPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import ActivationPage from "./pages/ActivationPage.jsx";
import PasswordResetPage from "./pages/PasswordResetPage.jsx";
import PublicMenuPage from "./pages/PublicMenuPage.jsx";
import SectionPage from "./pages/SectionPage.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import CategoriesPage from "./pages/CategoriesPage.jsx";
import ProductsPage from "./pages/ProductsPage.jsx";
import OrdersPage from "./pages/OrdersPage.jsx";
import NotificationsPage from "./pages/NotificationsPage.jsx";
import BusinessProfilePage from "./pages/BusinessProfilePage.jsx";
import QrCodePage from "./pages/QrCodePage.jsx";
import SubscriptionPage from "./pages/SubscriptionPage.jsx";
import {
  AdminActivityPage,
  AdminBusinessesPage,
  AdminCreateOwnerPage,
  AdminDashboardPage,
  AdminNotificationsPage,
  AdminOrdersPage,
  AdminOwnersPage,
  AdminPaymentsPage,
  AdminSettingsPage,
  AdminSubscriptionsPage,
} from "./pages/AdminPages.jsx";

const dashboardSections = [
  "Kelola Menu",
  "Kategori",
  "Pesanan Masuk",
  "Riwayat Pesanan",
  "Profil Usaha",
  "QR Code",
  "Langganan",
  "Notifikasi",
  "Bantuan",
  "Pengaturan",
];

const ownerPages = {
  "Kelola Menu": <ProductsPage />,
  Kategori: <CategoriesPage />,
  "Pesanan Masuk": <OrdersPage />,
  "Riwayat Pesanan": <OrdersPage historyOnly />,
  "Profil Usaha": <BusinessProfilePage />,
  "QR Code": <QrCodePage />,
  Langganan: <SubscriptionPage />,
  Notifikasi: <NotificationsPage />,
};

function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<LandingPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="activate" element={<ActivationPage />} />
        <Route path="reset-password" element={<PasswordResetPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route path="menu/:slug" element={<PublicMenuPage />} />
      <Route element={<ProtectedRoute role="owner" />}>
        <Route path="dashboard" element={<DashboardLayout />}>
          <Route index element={<DashboardPage />} />
          {dashboardSections.map((section) => (
            <Route
              key={section}
              path={section.toLowerCase().replaceAll(" ", "-")}
              element={ownerPages[section] || <SectionPage title={section} />}
            />
          ))}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Route>
      <Route element={<ProtectedRoute role="super_admin" />}>
        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="usaha" element={<AdminBusinessesPage />} />
          <Route path="tambah-usaha" element={<AdminCreateOwnerPage />} />
          <Route path="pemilik" element={<AdminOwnersPage />} />
          <Route path="pesanan" element={<AdminOrdersPage />} />
          <Route path="langganan" element={<AdminSubscriptionsPage />} />
          <Route path="pembayaran" element={<AdminPaymentsPage />} />
          <Route path="notifikasi" element={<AdminNotificationsPage />} />
          <Route path="aktivitas" element={<AdminActivityPage />} />
          <Route path="pengaturan" element={<AdminSettingsPage />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}

export default App;
