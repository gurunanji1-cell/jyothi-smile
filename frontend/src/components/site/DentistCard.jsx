import { Link } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { WaLink } from "@/components/site/WhatsAppCta";
import { useLang, useSite } from "@/context/AppContext";
import { imageUrl } from "@/lib/api";

const initialsOf = (name) => {
  const w = name.replace(/^Dr\.?\s*/i, "").split(/\s+/).filter(Boolean);
  return `${w[0]?.[0] || ""}${w.length > 1 ? w[w.length - 1][0] : ""}`;
};

export function TeamGrid() {
  const { t } = useLang();
  const { settings: s } = useSite();
  if (!s) return null;
  const team = [{ name: s.dentist_name, qualification: s.dentist_qualification, sub: `${s.dentist_experience} ${t("years_exp")}` }, ...(s.team_members || [])];
  return (
    <div className="mt-24" data-testid="doctors-team">
      <p className="font-accent text-xs uppercase tracking-[0.25em] text-teal-700">{t("our_doctors")}</p>
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {team.map((d, i) => (
          <div key={d.name} data-testid={`doctor-card-${i}`}
            className="flex items-center gap-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_10px_40px_-24px_rgba(15,23,42,0.3)] transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_20px_50px_-24px_rgba(15,118,110,0.35)]">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-teal-700 font-display text-2xl font-semibold text-white">{initialsOf(d.name)}</span>
            <div>
              <p className="font-display text-2xl font-semibold leading-tight text-slate-900" data-testid={`doctor-name-${i}`}>{d.name}</p>
              {d.qualification && <p className="mt-1 text-sm font-medium text-teal-700" data-testid={`doctor-qualification-${i}`}>{d.qualification}</p>}
              <p className="mt-1 text-sm text-slate-500">{d.sub || s.clinic_name}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function DentistCard() {
  const { t, pick } = useLang();
  const { settings: s } = useSite();
  if (!s) return null;
  const words = s.dentist_name.replace(/^Dr\.?\s*/i, "").split(/\s+/).filter(Boolean);
  const initials = `${words[0]?.[0] || ""}${words.length > 1 ? words[words.length - 1][0] : ""}`;
  return (
    <div className="grid items-center gap-12 lg:grid-cols-12" data-testid="dentist-profile">
      <div className="relative lg:col-span-5">
        {s.dentist_photo_id ? (
          <img src={imageUrl(s.dentist_photo_id)} alt={s.dentist_name} className="h-[440px] w-full rounded-[2.5rem] object-cover shadow-xl" loading="lazy" />
        ) : (
          <div className="relative flex h-[440px] w-full items-center justify-center overflow-hidden rounded-[2.5rem] bg-teal-700 grain">
            <div className="absolute -right-10 -top-10 h-56 w-56 rounded-full bg-sky-300/30 blur-2xl" />
            <span className="relative font-display text-[9rem] font-light leading-none text-white/90">{initials}</span>
          </div>
        )}
        <div className="absolute -bottom-6 right-6 rounded-2xl bg-white px-6 py-4 shadow-xl">
          <p className="font-display text-4xl font-semibold text-teal-700">{s.dentist_experience}</p>
          <p className="font-accent text-[10px] uppercase tracking-[0.2em] text-slate-500">Years</p>
        </div>
      </div>
      <div className="lg:col-span-7 lg:pl-8">
        <p className="font-accent text-xs uppercase tracking-[0.25em] text-teal-700">{t("meet")}</p>
        <h2 className="mt-3 font-display text-4xl font-medium tracking-tight text-slate-900 sm:text-5xl" data-testid="dentist-name">{s.dentist_name}</h2>
        <p className="mt-2 text-base font-medium text-sky-700">{s.dentist_qualification && <span className="block text-teal-700" data-testid="dentist-qualification">{s.dentist_qualification}</span>}{s.dentist_experience} {t("years_exp")}</p>
        <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-600 md:text-lg">{pick(s, "dentist_bio")}</p>
        <WaLink testid="dentist-whatsapp-btn"
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition-[transform,background-color] hover:-translate-y-0.5 hover:bg-teal-800">
          <MessageCircle className="h-4 w-4" /> {t("enquire_wa")}
        </WaLink>
      </div>
    </div>
  );
}
