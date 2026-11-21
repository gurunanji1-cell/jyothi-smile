import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useLang, useSite, usePageTitle } from "@/context/AppContext";
import { PageHero } from "@/components/site/PublicLayout";
import { ServiceIcon } from "@/components/site/ServiceIcon";

export default function Services() {
  const { t, pick } = useLang();
  const { services } = useSite();
  const { hash } = useLocation();
  usePageTitle(t("services_title"));
  useEffect(() => {
    if (hash && services.length) {
      setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "center" }), 100);
    }
  }, [hash, services.length]);
  return (
    <>
      <PageHero over={t("nav_services")} title={t("services_title")} sub={t("treatments_sub")} testid="services-title" />
      <section className="mx-auto max-w-7xl px-5 pb-24 lg:px-8">
        <div className="grid gap-px overflow-hidden rounded-[2rem] border border-slate-200 bg-slate-200 md:grid-cols-2 lg:grid-cols-3" data-testid="services-list">
          {services.map((s, i) => (
            <article key={s.id} id={s.slug} data-testid={`service-card-${s.slug}`}
              className="group flex flex-col bg-white p-8 transition-colors hover:bg-sky-50/60 lg:p-10">
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 transition-colors group-hover:bg-teal-700 group-hover:text-white"><ServiceIcon name={s.icon} /></span>
                <span className="font-accent text-xs text-slate-300">{String(i + 1).padStart(2, "0")}</span>
              </div>
              <h2 className="mt-8 font-display text-2xl font-semibold leading-tight text-slate-900">{pick(s, "title")}</h2>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-600">{pick(s, "desc")}</p>
              <Link to={`/book?treatment=${encodeURIComponent(s.title_en)}`} data-testid={`service-book-${s.slug}`}
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 transition-[gap] hover:gap-2.5">{t("learn_more")} <ArrowRight className="h-4 w-4" /></Link>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
