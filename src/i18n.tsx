import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";

export type Language = "en" | "zh";
const storageKey = "noahmp-language";

function urlLanguage(): Language | null {
  const value = new URLSearchParams(window.location.search).get("lang");
  return value === "zh" || value === "en" ? value : null;
}

function initialLanguage(): Language {
  const explicit = urlLanguage();
  if (explicit) return explicit;
  try {
    const saved=window.localStorage.getItem(storageKey);
    if(saved==="en"||saved==="zh")return saved;
  } catch { /* A private browser may disable storage. */ }
  return /^zh\b/i.test(navigator.language)?"zh":"en";
}

const LanguageContext = createContext({ language: "en" as Language, setLanguage: (_language: Language) => {} });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState(initialLanguage);
  useEffect(() => {
    document.documentElement.lang = language === "zh" ? "zh-CN" : "en";
    document.title = language === "zh" ? "Noah-MP 物理过程实验室" : "Noah-MP Process Lab";
  }, [language]);
  useEffect(() => {
    const followHistory = () => setLanguageState(initialLanguage());
    window.addEventListener("popstate", followHistory);
    return () => window.removeEventListener("popstate", followHistory);
  }, []);

  function setLanguage(next: Language) {
    setLanguageState(next);
    try {
      window.localStorage.setItem(storageKey, next);
    } catch {
      // The current session can still switch languages.
    }
    const url = new URL(window.location.href);
    url.searchParams.set("lang", next);
    window.history.replaceState(window.history.state, "", url);
  }

  return <LanguageContext.Provider value={{ language, setLanguage }}>{children}</LanguageContext.Provider>;
}

export function useTranslation() {
  const { language, setLanguage } = useContext(LanguageContext);
  const t = (english: string, chinese: string) => language === "zh" ? chinese : english;
  return { language, setLanguage, t };
}

export function localizeShareUrl(value: string, language: Language): string {
  const url = new URL(value);
  url.searchParams.set("lang", language);
  return url.href;
}
