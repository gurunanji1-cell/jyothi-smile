import { MessageCircle } from "lucide-react";
import { useSite } from "@/context/AppContext";
import { waLink } from "@/lib/api";

export const WA_MESSAGE = "Hello Trupti Dental Clinic, I visited your website and would like to enquire about your dental services. Please assist me.";

export const useWaHref = () => {
  const { settings } = useSite();
  return waLink(settings?.whatsapp || "+919743373007", WA_MESSAGE);
};

export const WaLink = ({ className, testid, children, onClick }) => (
  <a href={useWaHref()} target="_blank" rel="noopener noreferrer" data-testid={testid} className={className} onClick={onClick}>{children}</a>
);

export const FloatingWhatsApp = () => (
  <WaLink testid="floating-whatsapp-btn"
    className="fixed bottom-5 right-5 z-50 flex h-16 w-16 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_12px_40px_-8px_rgba(37,211,102,0.8)] transition-transform hover:scale-105">
    <MessageCircle className="h-8 w-8" aria-hidden="true" /><span className="sr-only">Chat with us on WhatsApp</span>
  </WaLink>
);

export const Announcement = () => {
  const { settings } = useSite();
  const lang = document.documentElement.lang;
  const text = (lang === "kn" && settings?.announcement_kn) || settings?.announcement_en;
  if (!text) return null;
  return <div className="bg-teal-800 px-5 py-2.5 text-center text-sm font-medium text-white" data-testid="site-announcement">{text}</div>;
};
