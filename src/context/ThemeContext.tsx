/**
 * ThemeContext
 *
 * Provides a small, app-wide theme manager that supports three named
 * palettes (dark teal, light, sunset). The selected theme is applied to
 * the document root via a `data-theme` attribute and persisted in
 * localStorage so the user's preference survives reloads, browser
 * restarts, and device shutdowns.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

/** Identifier of every supported visual theme. */
export type ThemeId = "dark" | "light" | "sunset";

/** Human readable metadata used by the theme switcher UI. */
export interface ThemeMeta {
  id: ThemeId;
  label: string;
  description: string;
}

export const THEMES: ThemeMeta[] = [
  {
    id: "dark",
    label: "الوضع الداكن",
    description: "النمط الأساسي بألوان تركواز هادئة",
  },
  {
    id: "light",
    label: "الوضع الفاتح",
    description: "خلفية بيضاء ناعمة لراحة العين نهارا",
  },
  {
    id: "sunset",
    label: "الغروب",
    description: "برتقالي دافئ على خلفية سوداء",
  },
];

const STORAGE_KEY = "studentai.theme";
const DEFAULT_THEME: ThemeId = "dark";

interface ThemeContextValue {
  theme: ThemeId;
  setTheme: (next: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

/**
 * Apply the chosen theme to <html> by setting a data attribute. The
 * matching CSS variables are defined in `src/styles/index.css`.
 */
function applyTheme(theme: ThemeId) {
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  // Keep Tailwind's `.dark` class in sync for components that rely on it.
  if (theme === "light") {
    root.classList.remove("dark");
  } else {
    root.classList.add("dark");
  }
}

/** Read the saved preference, falling back to the default theme. */
function readStoredTheme(): ThemeId {
  if (typeof window === "undefined") return DEFAULT_THEME;
  const saved = window.localStorage.getItem(STORAGE_KEY) as ThemeId | null;
  if (saved === "dark" || saved === "light" || saved === "sunset") {
    return saved;
  }
  return DEFAULT_THEME;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(() => readStoredTheme());

  // Apply on mount and whenever the user picks a new theme.
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = useCallback((next: ThemeId) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage quota errors are ignored; the user simply loses persistence.
    }
  }, []);

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}