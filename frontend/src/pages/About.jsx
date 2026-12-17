import { Check } from "lucide-react";
import { useLang, useSite, usePageTitle } from "@/context/AppContext";
import { PageHero } from "@/components/site/PublicLayout";
import DentistCard, { TeamGrid } from "@/components/site/DentistCard";

export default function About() {
  const { t, pick } = useLang();
  const { settings: s } = useSite();
  usePageTitle(t("nav_about"));
  return (
    <>
      <PageHero over={t("nav_about")} title={t("about_title")} testid="about-title" />
      <section className="mx-auto grid max-w-7xl gap-14 px-5 pb-24 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-7">
          <p className="text-lg leading-relaxed text-slate-700 md:text-xl" data-testid="about-intro">{s && pick(s, "about")}</p>
          <h2 className="mt-14 font-display text-3xl font-medium text-slate-900">{t("our_approach")}</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {t("approach").map((x) => (
              <li key={x} className="flex gap-3 rounded-2xl border border-slate-200 p-5 text-slate-700">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-700 text-white"><Check className="h-3.5 w-3.5" /></span>{x}
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:col-span-5">
          <img src="/images/exam.jpg" alt="Patient during a dental checkup" className="h-full max-h-[520px] w-full rounded-[2rem] object-cover" loading="lazy" />
        </div>
      </section>
      <section className="bg-sky-50/70 py-24">
        <div className="mx-auto max-w-7xl px-5 lg:px-8"><DentistCard /><TeamGrid /></div>
      </section>
    </>
  );
}
