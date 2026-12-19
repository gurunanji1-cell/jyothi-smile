import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Menu, X, MessageCircle } from "lucide-react";
import { WaLink } from "@/components/site/WhatsAppCta";
import { Logo } from "@/components/site/Logo";
import { useLang } from "@/context/AppContext";

const LINKS = [
  ["/", "nav_home"], ["/about", "nav_about"], ["/services", "nav_services"], ["/technology", "nav_tech"], ["/gallery", "nav_gallery"],
  ["/testimonials", "nav_testimonials"], ["/faq", "nav_faq"], ["/contact", "nav_contact"],
];

const LangToggle = () => {
  const { lang, setLang } = useLang();
  return (
    <div className="flex rounded-full border border-slate-200 bg-white p-1 font-accent text-xs" data-testid="lang-toggle">
      {[["en", "EN"], ["kn", "ಕನ್ನಡ"]].map(([code, label]) => (
        <button key={code} data-testid={`lang-${code}`} onClick={() => setLang(code)}
          className={`rounded-full px-3 py-1 transition-colors ${lang === code ? "bg-teal-700 text-white" : "text-slate-600 hover:text-teal-700"}`}>
          {label}
        </button>
      ))}
    </div>
  );
};

export default function Header() {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const linkCls = ({ isActive }) =>
    `text-sm font-medium transition-colors ${isActive ? "text-teal-700" : "text-slate-600 hover:text-teal-700"}`;
  return (
    <header className="sticky top-0 z-40 border-b border-white/40 bg-white/75 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 lg:px-8">
        <Logo />
        <nav className="hidden items-center gap-5 2xl:gap-7 xl:flex" aria-label="Main">
          {LINKS.map(([to, k]) => (
            <NavLink key={to} to={to} end={to === "/"} className={linkCls} data-testid={`nav-${k.slice(4)}`}>{t(k)}</NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <div className="hidden sm:block"><LangToggle /></div>
          <WaLink testid="header-whatsapp-btn"
            className="hidden items-center gap-2 rounded-full bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-[transform,background-color,box-shadow] hover:-translate-y-0.5 hover:bg-teal-800 hover:shadow-lg md:inline-flex">
            <MessageCircle className="h-4 w-4" /> {t("whatsapp")}
          </WaLink>
          <button className="rounded-full p-2 text-slate-700 xl:hidden" onClick={() => setOpen(!open)} data-testid="mobile-menu-btn" aria-label="Menu">
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>
      {open && (
        <div className="border-t border-slate-100 bg-white px-5 pb-6 pt-2 xl:hidden" data-testid="mobile-menu">
          <nav className="flex flex-col">
            {LINKS.map(([to, k]) => (
              <NavLink key={to} to={to} end={to === "/"} onClick={() => setOpen(false)}
                className={({ isActive }) => `border-b border-slate-100 py-3 text-base ${isActive ? "text-teal-700" : "text-slate-700"}`}
                data-testid={`mobile-nav-${k.slice(4)}`}>{t(k)}</NavLink>
            ))}
          </nav>
          <div className="mt-4 flex items-center justify-between gap-3">
            <LangToggle />
            <WaLink onClick={() => setOpen(false)} testid="mobile-whatsapp-btn"
              className="rounded-full bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white">{t("whatsapp")}</WaLink>
          </div>
        </div>
      )}
    </header>
  );
}
