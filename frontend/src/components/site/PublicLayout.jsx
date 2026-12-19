import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Header from "@/components/site/Header";
import Footer from "@/components/site/Footer";
import { FloatingWhatsApp, Announcement } from "@/components/site/WhatsAppCta";

export default function PublicLayout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <div className="font-body flex min-h-screen flex-col bg-white">
      <Announcement />
      <Header />
      <main className="flex-1"><Outlet /></main>
      <Footer />
      <FloatingWhatsApp />
    </div>
  );
}

export const PageHero = ({ over, title, sub, testid }) => (
  <section className="relative overflow-hidden bg-gradient-to-b from-sky-50 to-white">
    <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-teal-100/60 blur-3xl" />
    <div className="relative mx-auto max-w-7xl px-5 pb-14 pt-16 lg:px-8 lg:pt-24">
      {over && <p className="rise font-accent text-xs uppercase tracking-[0.25em] text-teal-700">{over}</p>}
      <h1 data-testid={testid} className="rise mt-4 max-w-3xl font-display text-4xl font-medium tracking-tight text-slate-900 sm:text-5xl lg:text-6xl" style={{ animationDelay: "80ms" }}>{title}</h1>
      {sub && <p className="rise mt-5 max-w-2xl text-base text-slate-600 md:text-lg" style={{ animationDelay: "160ms" }}>{sub}</p>}
    </div>
  </section>
);
