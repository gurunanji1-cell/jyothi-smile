import { useSearchParams } from "react-router-dom";
import { Phone, MessageCircle } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useLang, useSite, usePageTitle } from "@/context/AppContext";
import { PageHero } from "@/components/site/PublicLayout";
import ContactBlock from "@/components/site/ContactBlock";
import AppointmentForm from "@/components/site/AppointmentForm";
import { FAQS } from "@/lib/i18n";
import { telLink, waLink } from "@/lib/api";

export function FAQ() {
  const { t, lang } = useLang();
  usePageTitle(t("faq_title"));
  return (
    <>
      <PageHero over={t("nav_faq")} title={t("faq_title")} testid="faq-title" />
      <section className="mx-auto max-w-4xl px-5 pb-24 lg:px-8">
        <Accordion type="single" collapsible className="space-y-3" data-testid="faq-list">
          {FAQS[lang].map(([q, a], i) => (
            <AccordionItem key={i} value={`q${i}`} className="rounded-2xl border border-slate-200 px-6" data-testid={`faq-item-${i}`}>
              <AccordionTrigger className="text-left font-display text-xl font-semibold text-slate-900 hover:no-underline">{q}</AccordionTrigger>
              <AccordionContent className="text-base leading-relaxed text-slate-600">{a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
    </>
  );
}

export function Contact() {
  const { t } = useLang();
  usePageTitle(t("contact_title"));
  return (
    <>
      <PageHero over={t("nav_contact")} title={t("contact_title")} testid="contact-title" />
      <section className="mx-auto max-w-7xl px-5 pb-24 lg:px-8"><ContactBlock /></section>
    </>
  );
}

export function Book() {
  const { t } = useLang();
  const { settings: s } = useSite();
  const [params] = useSearchParams();
  usePageTitle(t("book_title"));
  return (
    <>
      <PageHero over={t("book")} title={t("book_title")} sub={t("book_sub")} testid="book-title" />
      <section className="mx-auto grid max-w-7xl gap-12 px-5 pb-24 lg:grid-cols-12 lg:px-8">
        <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm sm:p-10 lg:col-span-8">
          <AppointmentForm initialTreatment={params.get("treatment") || ""} />
        </div>
        <aside className="space-y-5 lg:col-span-4">
          <div className="rounded-[2rem] bg-teal-700 p-8 text-white">
            <p className="font-display text-2xl">{t("timings")}</p>
            <ul className="mt-4 space-y-2 text-sm text-teal-50">{s?.timings.map((x, i) => <li key={i}><span className="font-semibold text-white">{x.days}</span><br />{x.hours}</li>)}</ul>
          </div>
          <a href={waLink(s?.whatsapp, "Hello, I would like to book an appointment.")} target="_blank" rel="noreferrer" data-testid="book-whatsapp-btn"
            className="flex items-center gap-3 rounded-[2rem] border border-slate-200 p-6 font-semibold text-slate-800 transition-colors hover:border-[#25D366]"><MessageCircle className="h-6 w-6 text-[#25D366]" />{t("whatsapp")}</a>
          <a href={telLink(s?.phone)} data-testid="book-call-btn"
            className="flex items-center gap-3 rounded-[2rem] border border-slate-200 p-6 font-semibold text-slate-800 transition-colors hover:border-teal-700"><Phone className="h-6 w-6 text-teal-700" />{s?.phone}</a>
        </aside>
      </section>
    </>
  );
}

const PRIVACY = [
  ["Information we collect", "When you book an appointment, use our chat assistant or contact us, we collect the details you provide: your name, mobile number, email (optional), preferred appointment date and time, the treatment you are interested in and any message you share. Chat messages are stored to help us respond to your enquiry."],
  ["How we use it", "We use this information only to respond to your enquiry, arrange and confirm appointments and contact you about your dental care. We do not sell or rent your personal information."],
  ["Who can access it", "Your details are accessible only to authorised Jyothi Dental Clinic staff through a password-protected dashboard."],
  ["Chat assistant", "Our website chat assistant provides general clinic information only. It does not provide medical diagnosis or advice. Messages are processed by an AI service provider to generate replies."],
  ["Third-party services", "Our website uses Google Maps to show our location and WhatsApp links to let you message us. These services have their own privacy policies."],
  ["Your choices", "You may ask us to update or delete your information at any time by contacting the clinic by phone, WhatsApp or email."],
  ["Contact", "For any privacy question, please contact Jyothi Dental Clinic using the details on our Contact page."],
];

export function Privacy() {
  const { t } = useLang();
  usePageTitle(t("privacy_title"));
  return (
    <>
      <PageHero over="Jyothi Dental Clinic" title={t("privacy_title")} testid="privacy-title" />
      <section className="mx-auto max-w-3xl space-y-10 px-5 pb-24 lg:px-8">
        {PRIVACY.map(([h, p]) => (
          <div key={h}><h2 className="font-display text-2xl font-semibold text-slate-900">{h}</h2><p className="mt-3 leading-relaxed text-slate-600">{p}</p></div>
        ))}
      </section>
    </>
  );
}
