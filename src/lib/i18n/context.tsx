"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { dictionaries, type Dictionary, type Locale } from "./dictionaries";

interface I18nValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  t: Dictionary;
}

const I18nContext = createContext<I18nValue>({
  locale: "en",
  setLocale: () => {},
  t: dictionaries.en
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    const saved = window.localStorage.getItem("campusnest_locale");
    if (saved === "bn" || saved === "en") {
      setLocaleState(saved);
      document.documentElement.lang = saved;
    }
  }, []);

  const setLocale = (loc: Locale) => {
    setLocaleState(loc);
    window.localStorage.setItem("campusnest_locale", loc);
    document.documentElement.lang = loc;
  };

  return (
    <I18nContext.Provider value={{ locale, setLocale, t: dictionaries[locale] }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nValue {
  return useContext(I18nContext);
}
