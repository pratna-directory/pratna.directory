"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type Lang = "bn" | "en";

const STORAGE_KEY = "pratnakosha-lang";

const LanguageContext = createContext<{ lang: Lang; setLang: (lang: Lang) => void }>({
  lang: "bn",
  setLang: () => {},
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>("bn");

  useEffect(() => {
    if (localStorage.getItem(STORAGE_KEY) === "en") setLangState("en");
  }, []);

  const setLang = (next: Lang) => {
    setLangState(next);
    localStorage.setItem(STORAGE_KEY, next);
    document.documentElement.dataset.lang = next;
    document.documentElement.lang = next;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang }}>{children}</LanguageContext.Provider>
  );
};

export const useLang = () => useContext(LanguageContext);
