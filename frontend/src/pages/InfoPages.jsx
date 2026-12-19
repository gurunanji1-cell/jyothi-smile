import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useLang, usePageTitle } from "@/context/AppContext";
import { PageHero } from "@/components/site/PublicLayout";
import ContactBlock from "@/components/site/ContactBlock";
import { FAQS } from "@/lib/i18n";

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

const PRIVACY = [
  ["Information we collect", "This website does not collect or store your personal or medical information. There are no online forms or chat on this website."],
  ["WhatsApp enquiries", "When you tap a WhatsApp button, WhatsApp opens on your device so you can message the clinic. Your messages are handled by WhatsApp under its own privacy policy, and the clinic replies from its registered WhatsApp number."],
  ["How we use it", "Any details you share with us by WhatsApp, phone or in person are used only to respond to your enquiry and arrange your dental care. We do not sell or rent your personal information."],
  ["Third-party services", "Our website uses Google Maps to show our location and WhatsApp links to let you message us. These services have their own privacy policies."],
  ["Your choices", "You may ask us to update or delete your information at any time by contacting the clinic by phone, WhatsApp or email."],
  ["Contact", "For any privacy question, please contact Trupti Dental Clinic using the details on our Contact page."],
];

export function Privacy() {
  const { t } = useLang();
  usePageTitle(t("privacy_title"));
  return (
    <>
      <PageHero over="Trupti Dental Clinic" title={t("privacy_title")} testid="privacy-title" />
      <section className="mx-auto max-w-3xl space-y-10 px-5 pb-24 lg:px-8">
        {PRIVACY.map(([h, p]) => (
          <div key={h}><h2 className="font-display text-2xl font-semibold text-slate-900">{h}</h2><p className="mt-3 leading-relaxed text-slate-600">{p}</p></div>
        ))}
      </section>
    </>
  );
}
