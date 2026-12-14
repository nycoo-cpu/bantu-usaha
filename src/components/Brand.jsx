import { Link } from "react-router-dom";
import { Utensils } from "lucide-react";

function Brand({ light = false }) {
  return (
    <Link className={`brand${light ? " brand-light" : ""}`} to="/" aria-label="Bantu Usaha, beranda">
      <span className="brand-mark" aria-hidden="true">
        <Utensils size={19} strokeWidth={2.2} />
      </span>
      <span>Bantu Usaha</span>
    </Link>
  );
}

export default Brand;
