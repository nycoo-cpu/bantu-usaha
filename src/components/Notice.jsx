import { Info } from "lucide-react";

function Notice({ children }) {
  return (
    <div className="notice" role="status">
      <Info size={18} aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}

export default Notice;
