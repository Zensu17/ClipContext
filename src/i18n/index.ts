import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { en } from "./locales/en";
import { id } from "./locales/id";

function readInitialLanguage(): "id" | "en" {
  try {
    const saved = localStorage.getItem("clipcontext-lang");
    return saved === "en" ? "en" : "id";
  } catch {
    return "id";
  }
}

void i18n.use(initReactI18next).init({
  resources: {
    id: { translation: id },
    en: { translation: en },
  },
  lng: readInitialLanguage(),
  fallbackLng: "id",
  interpolation: {
    escapeValue: false,
  },
});

export function setAppLanguage(lang: "id" | "en") {
  void i18n.changeLanguage(lang);
  try {
    localStorage.setItem("clipcontext-lang", lang);
  } catch {
    // ignore storage errors
  }
}

export default i18n;
