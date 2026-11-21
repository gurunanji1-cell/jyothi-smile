import { Link } from "react-router-dom";
import { MapPin, Phone, Mail, Clock } from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { useLang, useSite } from "@/context/AppContext";
import { telLink } from "@/lib/api";

export default function Footer() {
  const { t } = useLang();
  const { settings: s } = useSite();
  return (
    <footer className="relative overflow-hidden bg-slate-950 text-slate-300">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 md:grid-cols-4 lg:px-8">
        <div className="md:col-span-2">
          <Logo light />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-slate-400">{t("footer_note")}</p>
          {s && <p className="mt-3 text-sm text-slate-400">{s.dentist_name} · {s.dentist_experience} {t("years_exp")}</p>}
        </div>
        <div>
          <h3 className="font-accent text-xs uppercase tracking-[0.2em] text-teal-300">{t("nav_contact")}</h3>
          {s && (
            <ul className="mt-4 space-y-3 text-sm">
              <li className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" />{s.address}</li>
              <li className="flex gap-2"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" /><a href={telLink(s.phone)} className="hover:text-white" data-testid="footer-phone">{s.phone}</a></li>
              <li className="flex gap-2"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" />{s.email}</li>
            </ul>
          )}
        </div>
        <div>
          <h3 className="font-accent text-xs uppercase tracking-[0.2em] text-teal-300">{t("timings")}</h3>
          <ul className="mt-4 space-y-3 text-sm">
            {s?.timings?.map((x, i) => (
              <li key={i} className="flex gap-2"><Clock className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" /><span><span className="block text-white">{x.days}</span>{x.hours}</span></li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 px-5 py-6 text-xs text-slate-500 sm:flex-row lg:px-8">
          <span>© {new Date().getFullYear()} Trupti Dental Clinic, Kalaburagi</span>
          <div className="flex gap-5">
            <Link to="/privacy" className="hover:text-white" data-testid="footer-privacy-link">{t("nav_privacy")}</Link>
            <Link to="/admin" className="hover:text-white" data-testid="footer-admin-link">Staff login</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
