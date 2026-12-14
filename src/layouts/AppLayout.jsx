import { Link, Outlet } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import Brand from "../components/Brand.jsx";

function AppLayout() {
  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <Brand />
          <nav className="public-nav" aria-label="Navigasi utama">
            <a href="/#fitur">Fitur</a>
            <a href="/#cara-kerja">Cara kerja</a>
            <Link className="button button-small button-outline" to="/login">
              Masuk
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container footer-inner">
          <Brand />
          <p>Biar usaha lebih mudah dikenal dan dipesan.</p>
          <span>© {new Date().getFullYear()} Bantu Usaha</span>
        </div>
      </footer>
    </>
  );
}

export default AppLayout;
