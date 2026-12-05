import { MapPin, Phone, Mail, Clock, Navigation, MessageCircle } from "lucide-react";
import { useLang, useSite } from "@/context/AppContext";
import { mapEmbed, mapLink, telLink, waLink } from "@/lib/api";

const Row = ({ icon: Icon, label, children }) => (
  <div className="flex gap-4">
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-teal-700"><Icon className="h-5 w-5" /></span>
    <div>
      <p className="font-accent text-[11px] uppercase tracking-[0.2em] text-slate-500">{label}</p>
      <div className="mt-1 text-slate-800">{children}</div>
    </div>
  </div>
);

export default function ContactBlock() {
  const { t } = useLang();
  const { settings: s } = useSite();
  if (!s) return null;
  return (
    <div className="grid gap-10 lg:grid-cols-5">
      <div className="space-y-7 lg:col-span-2" data-testid="contact-details">
        <Row icon={MapPin} label={t("address")}><span data-testid="contact-address">{s.address}</span></Row>
        <Row icon={Phone} label={t("phone")}><a href={telLink(s.phone)} className="hover:text-teal-700" data-testid="contact-phone">{s.phone}</a></Row>
        <Row icon={Mail} label={t("email")}><span data-testid="contact-email">{s.email}</span></Row>
        <Row icon={Clock} label={t("timings")}>
          <ul className="space-y-1" data-testid="contact-timings">
            {s.timings.map((x, i) => <li key={i}><span className="font-medium">{x.days}:</span> {x.hours}</li>)}
          </ul>
        </Row>
        <div className="flex flex-wrap gap-3 pt-2">
          <a href={waLink(s.whatsapp, "Hello Trupti Dental Clinic, I would like to enquire about an appointment.")} target="_blank" rel="noreferrer"
            data-testid="contact-whatsapp-btn"
            className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5">
            <MessageCircle className="h-4 w-4" /> {t("whatsapp")}
          </a>
          <a href={mapLink(s.map_query)} target="_blank" rel="noreferrer" data-testid="contact-directions-btn"
            className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:border-teal-700 hover:text-teal-700">
            <Navigation className="h-4 w-4" /> {t("directions")}
          </a>
        </div>
      </div>
      <div className="overflow-hidden self-start rounded-3xl border border-slate-200 shadow-sm lg:col-span-3">
        <iframe title="Clinic location map" src={mapEmbed(s.map_query)} className="h-[380px] w-full" loading="lazy"
          referrerPolicy="no-referrer-when-downgrade" data-testid="google-map" />
      </div>
    </div>
  );
}
