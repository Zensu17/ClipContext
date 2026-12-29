import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { en } from "./locales/en";
import { id } from "./locales/id";

function readInitialLanguage(): "en" | "id" {
  try {
    const saved = localStorage.getItem("clipcontext-lang");
    return saved === "id" ? "id" : "en";
  } catch {
    return "en";
  }
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    id: { translation: id },
  },
  lng: readInitialLanguage(),
  fallbackLng: "en",
  interpolation: {
    escapeValue: false,
  },
});

export function setAppLanguage(lang: "en" | "id") {
  void i18n.changeLanguage(lang);
  try {
    localStorage.setItem("clipcontext-lang", lang);
  } catch {
    // ignore storage errors
  }
}

export default i18n;
