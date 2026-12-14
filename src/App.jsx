import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "./layouts/AppLayout.jsx";
import AdminLayout from "./layouts/AdminLayout.jsx";
import DashboardLayout from "./layouts/DashboardLayout.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";

const DashboardPage = lazy(() => import("./pages/DashboardPage.jsx"));
const LandingPage = lazy(() => import("./pages/LandingPage.jsx"));
const LoginPage = lazy(() => import("./pages/LoginPage.jsx"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage.jsx"));
const ActivationPage = lazy(() => import("./pages/ActivationPage.jsx"));
const PasswordResetPage = lazy(() => import("./pages/PasswordResetPage.jsx"));
const PublicMenuPage = lazy(() => import("./pages/PublicMenuPage.jsx"));
const SectionPage = lazy(() => import("./pages/SectionPage.jsx"));
const CategoriesPage = lazy(() => import("./pages/CategoriesPage.jsx"));
const ProductsPage = lazy(() => import("./pages/ProductsPage.jsx"));
const OrdersPage = lazy(() => import("./pages/OrdersPage.jsx"));
const NotificationsPage = lazy(() => import("./pages/NotificationsPage.jsx"));
const BusinessProfilePage = lazy(() => import("./pages/BusinessProfilePage.jsx"));
const QrCodePage = lazy(() => import("./pages/QrCodePage.jsx"));
const SubscriptionPage = lazy(() => import("./pages/SubscriptionPage.jsx"));
const AdminActivityPage = lazy(() => import("./pages/AdminPages.jsx").then((pages) => ({ default: pages.AdminActivityPage })));
const AdminBusinessesPage = lazy(() => import("./pages/AdminPages.jsx").then((pages) => ({ default: pages.AdminBusinessesPage })));
const AdminCreateOwnerPage = lazy(() => import("./pages/AdminPages.jsx").then((pages) => ({ default: pages.AdminCreateOwnerPage })));
const AdminDashboardPage = lazy(() => import("./pages/AdminPages.jsx").then((pages) => ({ default: pages.AdminDashboardPage })));
const AdminNotificationsPage = lazy(() => import("./pages/AdminPages.jsx").then((pages) => ({ default: pages.AdminNotificationsPage })));
const AdminOrdersPage = lazy(() => import("./pages/AdminPages.jsx").then((pages) => ({ default: pages.AdminOrdersPage })));
const AdminOwnersPage = lazy(() => import("./pages/AdminPages.jsx").then((pages) => ({ default: pages.AdminOwnersPage })));
const AdminPaymentsPage = lazy(() => import("./pages/AdminPages.jsx").then((pages) => ({ default: pages.AdminPaymentsPage })));
const AdminSettingsPage = lazy(() => import("./pages/AdminPages.jsx").then((pages) => ({ default: pages.AdminSettingsPage })));
const AdminSubscriptionsPage = lazy(() => import("./pages/AdminPages.jsx").then((pages) => ({ default: pages.AdminSubscriptionsPage })));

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
    <Suspense fallback={<main className="route-message"><p>Memuat halaman...</p></main>}>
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
    </Suspense>
  );
}

export default App;
