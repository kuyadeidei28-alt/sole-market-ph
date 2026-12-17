"use client";

import { useEffect } from "react";

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    document.documentElement.dataset.theme = "dark";
    window.localStorage.setItem("sole-market-theme", "dark");
  }, []);

  return <>{children}</>;
}
