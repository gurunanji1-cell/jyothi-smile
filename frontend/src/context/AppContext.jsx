import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { STRINGS } from "@/lib/i18n";
import { http } from "@/lib/api";

const LangCtx = createContext(null);
const SiteCtx = createContext(null);

export function LangProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem("jdc_lang") || "en");
  useEffect(() => {
    localStorage.setItem("jdc_lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);
  const t = useCallback((k) => STRINGS[lang][k] ?? STRINGS.en[k] ?? k, [lang]);
  const pick = useCallback((obj, field) => {
    if (!obj) return "";
    return (lang === "kn" && obj[`${field}_kn`]) || obj[`${field}_en`] || "";
  }, [lang]);
  return <LangCtx.Provider value={{ lang, setLang, t, pick }}>{children}</LangCtx.Provider>;
}

export const useLang = () => useContext(LangCtx);

export function SiteProvider({ children }) {
  const [site, setSite] = useState(null);
  const reload = useCallback(async () => {
    const { data } = await http.get("/site");
    setSite(data);
  }, []);
  useEffect(() => {
    reload().catch(() => setSite({ settings: null, services: [] }));
  }, [reload]);
  return <SiteCtx.Provider value={{ settings: site?.settings, services: site?.services || [], loaded: !!site, reload }}>{children}</SiteCtx.Provider>;
}

export const useSite = () => useContext(SiteCtx);

export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | Trupti Dental Clinic, Kalaburagi` : "Trupti Dental Clinic, Kalaburagi | Dr. Nagaraj B Gurunanji";
  }, [title]);
}
