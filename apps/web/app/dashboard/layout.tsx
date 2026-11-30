import { Prepaint, Sidebar } from "@/components/Sidebar";
import "./dashboard.css";

// The dashboard app frame: sidebar (bottom bar on phones) plus the page. Styles in ./dashboard.css, scoped to .dash.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="dash">
      <Prepaint />
      <Sidebar />
      <div className="main">{children}</div>
    </div>
  );
}
