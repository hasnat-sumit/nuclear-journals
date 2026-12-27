import type { Language } from "./types";

// Each language's own name, so readers recognise theirs.
export const LANGUAGE_NAMES: Record<Language, string> = { en: "English", bn: "বাংলা" };

// For labels in the English interface.
export const LANGUAGE_LABELS: Record<Language, string> = { en: "English", bn: "Bangla" };

export const otherLanguage = (language: Language): Language => (language === "en" ? "bn" : "en");
