import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { CalendarCheck, MessageCircle, Award, ArrowUpRight, ShieldCheck, MessagesSquare, Layers, Users, Smartphone, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { useLang, useSite, usePageTitle } from "@/context/AppContext";
import { http, imageUrl, waLink } from "@/lib/api";
import { ServiceIcon } from "@/components/site/ServiceIcon";
import ContactBlock from "@/components/site/ContactBlock";
import DentistCard, { TeamGrid } from "@/components/site/DentistCard";
import { TechSection } from "@/pages/TechSafety";

const WHY_ICONS = [Award, MessagesSquare, Layers, Users, Smartphone];

const Hero = () => {
  const { t, pick } = useLang();
  const { settings: s } = useSite();
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-sky-50 via-white to-teal-50/60">
      <div className="pointer-events-none absolute -left-32 top-20 h-96 w-96 rounded-full bg-sky-100/70 blur-3xl" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-12 lg:grid-cols-12 lg:px-8 lg:pb-28 lg:pt-20">
        <div className="lg:col-span-6">
          <p className="rise font-accent text-xs uppercase tracking-[0.28em] text-teal-700">{t("hero_over")}</p>
          <h1 data-testid="hero-headline" className="rise mt-5 font-display text-5xl font-medium leading-[1.02] tracking-tight text-slate-900 sm:text-6xl lg:text-7xl" style={{ animationDelay: "80ms" }}>
            {s ? pick(s, "tagline") : t("nav_home")}
          </h1>
          <p className="rise mt-6 max-w-lg text-base text-slate-600 md:text-lg" style={{ animationDelay: "160ms" }}>
            {t("hero_sub")} <span className="font-semibold text-slate-900">{s?.dentist_name}</span>.
          </p>
          <div className="rise mt-9 flex flex-wrap gap-3" style={{ animationDelay: "240ms" }}>
            <Link to="/book" data-testid="hero-book-btn"
              className="inline-flex items-center gap-2 rounded-full bg-teal-700 px-7 py-4 text-base font-semibold text-white shadow-[0_14px_30px_-12px_rgba(15,118,110,0.8)] transition-[transform,background-color] hover:-translate-y-1 hover:bg-teal-800">
              <CalendarCheck className="h-5 w-5" /> {t("book")}
            </Link>
            <a href={waLink(s?.whatsapp, "Hello Trupti Dental Clinic, I would like to book an appointment.")} target="_blank" rel="noreferrer" data-testid="hero-whatsapp-btn"
              className="inline-flex items-center gap-2 rounded-full border-2 border-[#25D366] bg-white px-7 py-4 text-base font-semibold text-[#128C7E] transition-[transform,background-color] hover:-translate-y-1 hover:bg-[#25D366]/10">
              <MessageCircle className="h-5 w-5" /> {t("whatsapp")}
            </a>
          </div>
        </div>
        <div className="relative lg:col-span-6">
          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8 }}
            className="relative overflow-hidden rounded-[2.5rem] shadow-2xl shadow-sky-900/10">
            <img src="/images/hero-dentist.webp" alt="Dr. Nagaraj B Gurunanji at Trupti Dental Clinic, Kalaburagi" width="1920" height="1080" className="h-[420px] w-full object-cover object-[50%_30%] lg:h-[540px]" fetchpriority="high" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-black/5 to-transparent" />
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.6 }}
            data-testid="hero-experience-badge"
            className="absolute -bottom-8 left-4 flex items-center gap-4 rounded-3xl border border-white/60 bg-white/85 p-5 shadow-xl backdrop-blur-xl sm:left-[-2rem]">
            <span className="font-display text-6xl font-semibold leading-none text-teal-700">{s?.dentist_experience || "20"}</span>
            <span className="max-w-[10rem] text-sm leading-snug text-slate-700"><span className="block font-semibold text-slate-900">{s?.dentist_name}</span>{t("years_exp")}</span>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

const Treatments = () => {
  const { t, pick } = useLang();
  const { services } = useSite();
  return (
    <section className="mx-auto max-w-7xl px-5 py-24 lg:px-8" data-testid="home-treatments">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="font-accent text-xs uppercase tracking-[0.25em] text-teal-700">{t("nav_services")}</p>
          <h2 className="mt-3 font-display text-4xl font-medium tracking-tight text-slate-900 sm:text-5xl">{t("treatments")}</h2>
          <p className="mt-4 max-w-xl text-slate-600">{t("treatments_sub")}</p>
        </div>
        <Link to="/services" data-testid="view-all-services-link" className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:gap-2 transition-[gap]">{t("view_all")} <ArrowUpRight className="h-4 w-4" /></Link>
      </div>
      <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {services.slice(0, 10).map((s, i) => (
          <motion.div key={s.id} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }}
            className={i === 0 || i === 5 ? "sm:col-span-2" : ""}>
            <Link to={`/services#${s.slug}`} data-testid={`home-service-${s.slug}`}
              className={`group flex h-full flex-col justify-between rounded-3xl border border-slate-200 p-7 transition-[transform,box-shadow,border-color] hover:-translate-y-1 hover:border-teal-200 hover:shadow-xl hover:shadow-teal-900/5 ${i === 0 ? "bg-teal-700 text-white" : i === 5 ? "bg-sky-50" : "bg-white"}`}>
              <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${i === 0 ? "bg-white/15 text-white" : "bg-teal-50 text-teal-700"}`}><ServiceIcon name={s.icon} /></span>
              <div className="mt-10">
                <h3 className={`font-display text-2xl font-semibold leading-tight ${i === 0 ? "text-white" : "text-slate-900"}`}>{pick(s, "title")}</h3>
                {(i === 0 || i === 5) && <p className={`mt-3 text-sm ${i === 0 ? "text-teal-50" : "text-slate-600"}`}>{pick(s, "desc")}</p>}
              </div>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
};

const WhyUs = () => {
  const { t } = useLang();
  const items = t("why");
  return (
    <section className="relative overflow-hidden bg-slate-950 py-24 text-white grain">
      <div className="relative mx-auto grid max-w-7xl gap-14 px-5 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-5">
          <p className="font-accent text-xs uppercase tracking-[0.25em] text-teal-300">Trupti Dental Clinic</p>
          <h2 className="mt-3 font-display text-4xl font-medium tracking-tight sm:text-5xl">{t("why_title")}</h2>
          <img src="/images/patient.jpg" alt="Smiling patient after dental care" loading="lazy" className="mt-10 hidden h-72 w-full rounded-3xl object-cover lg:block" />
        </div>
        <div className="grid gap-px overflow-hidden rounded-3xl bg-white/10 sm:grid-cols-2 lg:col-span-7" data-testid="why-choose-us">
          {items.map(([title, body], i) => {
            const Icon = WHY_ICONS[i] || ShieldCheck;
            return (
              <div key={title} className={`bg-slate-950 p-8 transition-colors hover:bg-slate-900 ${i === items.length - 1 ? "sm:col-span-2" : ""}`}>
                <Icon className="h-7 w-7 text-teal-300" strokeWidth={1.5} />
                <h3 className="mt-5 font-display text-2xl">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{body}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

const TestimonialStrip = () => {
  const { t } = useLang();
  const [items, setItems] = useState([]);
  useEffect(() => {
    http.get("/testimonials").then((r) => setItems(r.data.slice(0, 3))).catch(() => {});
  }, []);
  if (!items.length) return null;
  return (
    <section className="mx-auto max-w-7xl px-5 py-24 lg:px-8">
      <h2 className="font-display text-4xl font-medium tracking-tight text-slate-900 sm:text-5xl">{t("testimonials_title")}</h2>
      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {items.map((x) => (
          <figure key={x.id} className="rounded-3xl border border-slate-200 bg-white p-8" data-testid="home-testimonial">
            <div className="flex gap-1 text-amber-400">{Array.from({ length: x.rating }).map((_, i) => <Star key={i} className="h-4 w-4 fill-current" />)}</div>
            <blockquote className="mt-4 text-slate-700">"{x.text}"</blockquote>
            <figcaption className="mt-5 font-semibold text-slate-900">{x.name}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
};

const GalleryStrip = () => {
  const { t } = useLang();
  const [items, setItems] = useState([]);
  useEffect(() => {
    http.get("/gallery").then((r) => setItems(r.data.slice(0, 3))).catch(() => {});
  }, []);
  if (!items.length) return null;
  return (
    <section className="mx-auto max-w-7xl px-5 py-24 lg:px-8" data-testid="home-gallery-strip">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="font-accent text-xs uppercase tracking-[0.25em] text-teal-700">{t("nav_gallery")}</p>
          <h2 className="mt-3 font-display text-4xl font-medium tracking-tight text-slate-900 sm:text-5xl">{t("gallery_title")}</h2>
        </div>
        <Link to="/gallery" data-testid="home-gallery-link" className="inline-flex items-center gap-1 font-semibold text-teal-700 transition-[gap] hover:gap-2">{t("gallery_view_all")} <ArrowUpRight className="h-4 w-4" /></Link>
      </div>
      <div className="mt-12 grid grid-cols-3 gap-2 sm:gap-5">
        {items.map((g) => (
          <Link key={g.id} to="/gallery" data-testid="home-gallery-photo" className="group block overflow-hidden rounded-xl bg-slate-100 shadow-sm ring-1 ring-slate-200 transition-shadow duration-300 hover:shadow-xl sm:rounded-3xl">
            <img src={g.src || imageUrl(g.image_id)} alt={g.caption || "Trupti Dental Clinic"} loading="lazy" decoding="async"
              className="aspect-[4/3] w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
          </Link>
        ))}
      </div>
    </section>
  );
};

export default function Home() {
  const { t } = useLang();
  usePageTitle("");
  return (
    <>
      <Hero />
      <Treatments />
      <TechSection />
      <section className="bg-gradient-to-b from-white to-sky-50/70 py-24">
        <div className="mx-auto max-w-7xl px-5 lg:px-8"><DentistCard /><TeamGrid /></div>
      </section>
      <GalleryStrip />
      <WhyUs />
      <TestimonialStrip />
      <section className="mx-auto max-w-7xl px-5 py-24 lg:px-8" data-testid="home-location">
        <p className="font-accent text-xs uppercase tracking-[0.25em] text-teal-700">Kalaburagi, Karnataka</p>
        <h2 className="mb-12 mt-3 font-display text-4xl font-medium tracking-tight text-slate-900 sm:text-5xl">{t("visit")}</h2>
        <ContactBlock />
      </section>
    </>
  );
}
