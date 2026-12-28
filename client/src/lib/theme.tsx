import { createContext, useContext, useState, useEffect } from "react";

type Theme = "light" | "dark";
type ThemeContextType = {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
  calm: boolean;
  toggleCalm: () => void;
};

const ThemeContext = createContext<ThemeContextType | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // DNA v2.0 defaults to Archival Paper ("light"), with instant Midnight Studio ("dark") toggle.
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("sellisy-theme-v2");
      if (saved === "light" || saved === "dark") return saved;
    }
    return "light";
  });

  const [calm, setCalm] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("sellisy-calm-v2") === "1";
    }
    return false;
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("sellisy-theme-v2", theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.classList.toggle("calm", calm);
    localStorage.setItem("sellisy-calm-v2", calm ? "1" : "0");
  }, [calm]);

  const toggleTheme = () => setTheme((t) => (t === "light" ? "dark" : "light"));
  const toggleCalm = () => setCalm((c) => !c);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme, calm, toggleCalm }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
