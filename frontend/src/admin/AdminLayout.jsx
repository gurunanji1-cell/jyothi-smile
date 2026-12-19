import { useCallback, useEffect, useState } from "react";
import { Navigate, NavLink, Outlet, Link } from "react-router-dom";
import { Show, UserButton } from "@clerk/react";
import { Settings, Image, MessageSquareQuote, ShieldCheck, ExternalLink, Menu, X, MessageCircle } from "lucide-react";
import { useAdminApi } from "@/admin/shared";
import TwoFactorGate, { useIdleLogout } from "@/admin/TwoFactor";
import { LOCAL_AUTH, LocalAccountButton, LocalAdminGate, useLocalIdleLogout } from "@/admin/LocalAuth";

const ALL_NAV = [
  ["/admin", "WhatsApp Enquiries", MessageCircle, "whatsapp"], ["/admin/website", "Website Content", Settings, "website"],
  ["/admin/gallery", "Gallery", Image, "gallery"], ["/admin/testimonials", "Testimonials", MessageSquareQuote, "testimonials"],
  ["/admin/users", "Staff Access", ShieldCheck, "users"],
];
const NAV = LOCAL_AUTH ? ALL_NAV.filter((n) => n[3] !== "users") : ALL_NAV;

const Sidebar = ({ onNav }) => (
  <nav className="flex flex-col gap-1 p-3">
    {NAV.map(([to, label, Icon, id]) => (
      <NavLink key={to} to={to} end={to === "/admin"} onClick={onNav} data-testid={`admin-nav-${id}`}
        className={({ isActive }) => `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${isActive ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-100"}`}>
        <Icon className="h-4 w-4" /> {label}
      </NavLink>
    ))}
  </nav>
);

const Pending = ({ email }) => (
  <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6" data-testid="admin-access-pending">
    <div className="max-w-md rounded-lg border border-slate-200 bg-white p-8 text-center">
      <ShieldCheck className="mx-auto h-10 w-10 text-slate-400" />
      <h1 className="mt-4 text-xl font-bold text-slate-900">Access pending</h1>
      <p className="mt-2 text-sm text-slate-600">You are signed in as {email || "a staff user"}, but this account does not have admin access yet. Ask the clinic admin to grant access from Staff Access.</p>
      <div className="mt-6 flex items-center justify-center gap-4"><UserButton /><Link to="/" className="text-sm font-medium text-blue-700">Back to website</Link></div>
    </div>
  </div>
);

function ClerkAdmin() {
  const api = useAdminApi();
  const [me, setMe] = useState(null);
  const [verified, setVerified] = useState(false);
  const onVerified = useCallback(() => setVerified(true), []);
  useIdleLogout();
  useEffect(() => {
    api("get", "/me").then(setMe).catch(() => setMe({ role: "error" }));
  }, [api]);
  useEffect(() => {
    const h = () => setVerified(false);
    window.addEventListener("admin-auth", h);
    return () => window.removeEventListener("admin-auth", h);
  }, []);
  if (!me) return <div className="flex min-h-screen items-center justify-center text-sm text-slate-500" data-testid="admin-loading">Loading dashboard…</div>;
  if (me.role !== "admin") return <Pending email={me.email} />;
  if (!verified) return <TwoFactorGate onVerified={onVerified} />;
  return <Dashboard account={<UserButton />} />;
}

function Dashboard({ account }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-slate-50 font-body text-slate-800" data-testid="admin-dashboard">
      <aside className="fixed inset-y-0 left-0 hidden w-60 border-r border-slate-200 bg-white lg:block">
        <div className="border-b border-slate-200 px-5 py-4">
          <p className="text-sm font-bold text-slate-900">Trupti Dental Clinic</p>
          <p className="text-xs text-slate-500">Admin Dashboard</p>
        </div>
        <Sidebar />
      </aside>
      <div className="lg:pl-60">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:px-6">
          <button className="lg:hidden" onClick={() => setOpen(!open)} data-testid="admin-mobile-menu-btn">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
          <span className="text-sm font-semibold text-slate-900 lg:hidden">Trupti Admin</span>
          <div className="ml-auto flex items-center gap-4">
            <Link to="/" target="_blank" className="hidden items-center gap-1 text-sm text-slate-600 hover:text-blue-700 sm:flex" data-testid="admin-view-site-link">View website <ExternalLink className="h-3.5 w-3.5" /></Link>
            {account}
          </div>
        </header>
        {open && <div className="border-b border-slate-200 bg-white lg:hidden"><Sidebar onNav={() => setOpen(false)} /></div>}
        <main className="p-4 lg:p-6"><Outlet /></main>
      </div>
    </div>
  );
}

function LocalAdmin() {
  useLocalIdleLogout();
  return <LocalAdminGate><Dashboard account={<LocalAccountButton />} /></LocalAdminGate>;
}

export default function AdminLayout() {
  if (LOCAL_AUTH) return <LocalAdmin />;
  return (
    <>
      <Show when="signed-in"><ClerkAdmin /></Show>
      <Show when="signed-out"><Navigate to="/sign-in" replace /></Show>
    </>
  );
}
