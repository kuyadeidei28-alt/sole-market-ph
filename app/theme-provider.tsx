"use client";

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Site-wide pages keep their normal light theme. Manage Product has its own
  // self-contained dark styling in app/my-products/page.tsx.
  return <>{children}</>;
}
