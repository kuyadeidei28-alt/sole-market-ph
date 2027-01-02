import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./post-product-typography.css";
import ThemeProvider from "./theme-provider";
import IOSInstallPrompt from "./ios-install-prompt";
import { SoleTalkPopupHost } from "./components/sole-talk-menu";

export const metadata: Metadata = {
  title: "SOLE MARKET PH",
  description: "Find shoes and connect directly with sellers across the Philippines.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/sole-market-logo.svg", type: "image/svg+xml" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }]
  },
  appleWebApp: {
    capable: true,
    title: "SOLE MARKET",
    statusBarStyle: "black-translucent"
  }
};

export const viewport: Viewport = {
  themeColor: "#000000"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><ThemeProvider>{children}<SoleTalkPopupHost /></ThemeProvider><IOSInstallPrompt /></body></html>;
}
