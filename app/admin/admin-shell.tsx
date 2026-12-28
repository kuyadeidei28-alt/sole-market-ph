"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { supabase } from "@/lib/supabase";

const desktopGroups = [
  { label: "OVERVIEW", items: [
    { href: "/admin", label: "Dashboard", icon: "⌂" },
    { href: "/admin/analytics", label: "Marketplace Analytics", icon: "▥" },
    { href: "/admin/ai", label: "SOLE AI Assistant", icon: "✧" },
  ]},
  { label: "MARKETPLACE", items: [
    { href: "/admin#pending-products", label: "Product Reviews", icon: "▣" },
    { href: "/admin#subscription-control", label: "Subscription Control", icon: "♛" },
    { href: "/admin/verifications", label: "Seller Verification", icon: "✓" },
    { href: "/admin/referrals", label: "Partners & Referrals", icon: "↗" },
  ]},
  { label: "COMMUNITY & SUPPORT", items: [
    { href: "/admin/announcements", label: "Announcements", icon: "◉" },
    { href: "/admin/reports", label: "Reports & Bans", icon: "⚑" },
    { href: "/admin/support", label: "Support Inbox", icon: "✉" },
    { href: "/admin/deletion-requests", label: "Deletion Requests", icon: "⌫" },
  ]},
  { label: "SYSTEM & SECURITY", items: [
    { href: "/admin/activity-logs", label: "Activity Logs", icon: "≡" },
    { href: "/admin/roles", label: "Roles & Permissions", icon: "♙" },
    { href: "/admin/security", label: "Security Settings", icon: "◇" },
  ]},
];
const mobileItems = [
  { href: "/admin", label: "Dashboard", short: "Dashboard", icon: "⌂" },
  { href: "/admin/verifications", label: "Seller Verifications", short: "Verify", icon: "✓" },
  { href: "/admin#pending-products", label: "Product Reviews", short: "Listings", icon: "▣" },
  { href: "/admin/reports", label: "Reports & Activity", short: "Reports", icon: "⚑" },
  { href: "/admin/ai", label: "SOLE AI Assistant", short: "SOLE AI", icon: "✧" },
  { href: "/admin/roles", label: "More admin tools", short: "More", icon: "•••" },
];

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const activityItems = [
    { href: "/admin/reports", label: "Reports", icon: "⚑" },
    { href: "/admin/support", label: "Support", icon: "✉" },
    { href: "/admin/deletion-requests", label: "Requests", icon: "⌫" },
    { href: "/admin/announcements", label: "Updates", icon: "◉" },
  ];
  const showActivityTabs = activityItems.some((item) => pathname.startsWith(item.href));
  const [adminRole, setAdminRole] = useState<string>("loading");
  const visibleDesktopGroups = adminRole === "verification"
    ? [{ label: "SELLER OPERATIONS", items: [{ href: "/admin/verifications", label: "Seller Verification", icon: "✓" }] }]
    : desktopGroups;
  const visibleMobileItems = adminRole === "verification"
    ? [{ href: "/admin/verifications", label: "Seller Verifications", short: "Verify", icon: "✓" }]
    : mobileItems;
  const [isStandalone, setIsStandalone] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);

  useEffect(() => {
    if (pathname === "/admin/security") return;
    let active = true;
    async function enforceAdminMfa() {
      if (!supabase) { router.replace("/login"); return; }
      const { data: session } = await supabase.auth.getSession();
      if (!session.session?.user) { router.replace("/login"); return; }
      const { data: isAdmin, error } = await supabase.rpc("is_sole_market_admin_identity");
      if (!active) return;
      if (error || isAdmin !== true) { router.replace("/dashboard"); return; }
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (active && aal?.currentLevel !== "aal2") { router.replace("/admin/security"); return; }
      const { data: role } = await supabase.rpc("admin_get_current_role");
      if (!active) return;
      setAdminRole(typeof role === "string" ? role : "owner");
      if (role === "verification" && pathname !== "/admin/verifications") router.replace("/admin/verifications");
    }
    void enforceAdminMfa();
    return () => { active = false; };
  }, [pathname, router]);

  useEffect(() => {
    const standalone = () =>
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone());

    // Keep the admin PWA worker isolated from the marketplace service worker.
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/admin/sw.js", { scope: "/admin/" })
        .catch((error) => console.error("Admin app service worker registration failed:", error));
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      if (standalone() || window.localStorage.getItem("sole-admin-install-dismissed") === "1") return;
      setDeferredInstallPrompt(event as BeforeInstallPromptEvent);
      setShowInstallBanner(true);
    };
    const handleInstalled = () => {
      setIsStandalone(true);
      setShowInstallBanner(false);
      setDeferredInstallPrompt(null);
      window.localStorage.setItem("sole-admin-install-dismissed", "1");
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  return (
    <div className="admin-app">
      <aside className="admin-sidebar">
        <Link href="/admin" className="admin-brand">
          <span className="admin-brand-mark">SM</span>
          <span><strong>SOLE MARKET PH</strong><small>ADMIN WORKSPACE</small></span>
        </Link>
        <nav className="admin-nav" aria-label="Admin navigation">
          {visibleDesktopGroups.map((group) => <div className="admin-nav-group" key={group.label}>
            <div className="admin-nav-label">{group.label}</div>
            {group.items.map((item) => {
              const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
              return <Link key={item.href} href={item.href} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
                <span className="admin-nav-icon">{item.icon}</span><span>{item.label}</span>
                {active && <span className="admin-nav-indicator" />}
              </Link>;
            })}
          </div>)}
        </nav>
        <div className="admin-sidebar-footer">
          <div><span className="admin-status-dot" /> Secure admin workspace</div>
          <Link href="/dashboard">← Seller Dashboard</Link>
          <Link href="/">Open Marketplace ↗</Link>
        </div>
      </aside>
      {showInstallBanner && !isStandalone && (
        <div className="sole-admin-install-promo" role="dialog" aria-label="Install SOLE MARKET PH Admin">
          <div className="sole-admin-install-icon">SM</div>
          <div className="sole-admin-install-text">
            <strong>Install SOLE MARKET PH Admin</strong>
            <span>Install the admin app on this device</span>
          </div>
          <button type="button" onClick={async () => {
            if (!deferredInstallPrompt) return;
            await deferredInstallPrompt.prompt();
            const choice = await deferredInstallPrompt.userChoice;
            if (choice?.outcome === "accepted") {
              setShowInstallBanner(false);
              setDeferredInstallPrompt(null);
              window.localStorage.setItem("sole-admin-install-dismissed", "1");
            }
          }}>Install</button>
          <button type="button" className="sole-admin-install-close" aria-label="Dismiss install banner" onClick={() => {
            setShowInstallBanner(false);
            setDeferredInstallPrompt(null);
            window.localStorage.setItem("sole-admin-install-dismissed", "1");
          }}>×</button>
        </div>
      )}
      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-title"><span className="admin-topbar-mark">SM</span><span className="admin-topbar-copy"><span className="admin-topbar-eyebrow">SOLE MARKET PH</span><strong>Admin Workspace</strong></span></div>
          <div className="admin-topbar-actions"><span className="admin-secure-label"><i /> Secure admin access</span><Link href={adminRole === "verification" ? "/admin/verifications" : "/admin"}>{adminRole === "verification" ? "Seller Verification" : "Dashboard"}</Link></div>
        </header>
        {showActivityTabs && <nav className="admin-activity-tabs" aria-label="Activity sections">
          {activityItems.map((item) => {
            const active = pathname.startsWith(item.href);
            return <Link key={item.href} href={item.href} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
              <span>{item.icon}</span>{item.label}
            </Link>;
          })}
        </nav>}
        <main className="admin-content">{children}</main>
        <nav className="admin-mobile-nav" aria-label="Admin mobile navigation">
          {visibleMobileItems.map((item) => {
            const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
            return <Link key={item.href} href={item.href} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
              <span>{item.icon}</span><small>{item.short}</small>
            </Link>;
          })}
        </nav>
      </div>
      <style jsx global>{`
        .sole-admin-install-promo{position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top));transform:translateX(-50%);width:min(720px,calc(100vw - 28px));z-index:1000;display:flex;align-items:center;gap:14px;padding:14px 16px;background:#101827;color:#fff;border:1px solid #26354d;border-radius:20px;box-shadow:0 16px 45px #0005;box-sizing:border-box}
        .sole-admin-install-icon{width:58px;height:58px;flex:0 0 58px;border-radius:13px;background:#05070c;display:grid;place-items:center;color:#1685ff;font-size:19px;font-weight:950;letter-spacing:-1px}
        .sole-admin-install-text{min-width:0;flex:1}.sole-admin-install-text strong{display:block;font-size:clamp(13px,2.5vw,18px);line-height:1.25}.sole-admin-install-text span{display:block;margin-top:5px;color:#c4cedd;font-size:clamp(11px,2vw,15px)}
        .sole-admin-install-promo>button:not(.sole-admin-install-close){background:#087cf0;color:#fff;border:0;border-radius:12px;padding:13px 18px;font-size:15px;font-weight:850}
        .sole-admin-install-close{background:transparent;border:0;color:#dbe4f2;font-size:25px;line-height:1;padding:5px 3px}
        .admin-app{--admin-blue:#075ce5;--admin-ink:#172033;--admin-muted:#68768b;--admin-line:#e5eaf2;min-height:100vh;background:#f4f7fb;color:var(--admin-ink);font-family:Arial,Helvetica,sans-serif}
        .admin-sidebar{position:fixed;inset:0 auto 0 0;width:258px;background:#101b2e;color:#eaf1ff;padding:24px 16px;display:flex;flex-direction:column;z-index:30;box-sizing:border-box}
        .admin-brand{display:flex;align-items:center;gap:12px;padding:5px 8px 30px;color:#fff;text-decoration:none}
        .admin-brand-mark{width:43px;height:43px;border-radius:13px;background:linear-gradient(145deg,#1682ff,#0752c9);display:grid;place-items:center;font-weight:950;letter-spacing:-1px;box-shadow:0 8px 20px #0068df55}
        .admin-brand strong{display:block;font-size:14px;letter-spacing:.4px}.admin-brand small{display:block;color:#91a5c5;font-size:9px;letter-spacing:2px;margin-top:5px;font-weight:800}
        .admin-nav-group{display:grid;gap:6px;margin-bottom:16px}.admin-nav-label{font-size:10px;font-weight:900;letter-spacing:1.8px;color:#7186a8;padding:0 12px 11px}
        .admin-nav{display:grid;gap:6px}.admin-nav a{position:relative;display:flex;align-items:center;gap:12px;padding:12px;border-radius:11px;color:#b8c6dc;text-decoration:none;font-size:13px;font-weight:700;transition:background .16s,color .16s}
        .admin-nav a:hover{background:#1b2d49;color:#fff}.admin-nav a.active{background:linear-gradient(90deg,#075ce5,#1479f5);color:#fff;box-shadow:0 7px 18px #075ce544}
        .admin-nav-icon{width:20px;text-align:center;font-size:17px}.admin-nav-indicator{margin-left:auto;width:6px;height:6px;border-radius:50%;background:#fff}
        .admin-sidebar-footer{margin-top:auto;border-top:1px solid #293952;padding:18px 8px 4px;color:#a9bad3;font-size:11px;display:grid;gap:14px}.admin-sidebar-footer a{color:#d7e5fa;text-decoration:none;font-weight:700}
        .admin-status-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#29cc83;margin-right:7px}
        .admin-main{margin-left:258px;min-height:100vh}.admin-topbar{height:72px;position:sticky;top:0;z-index:20;background:#fff;border-bottom:1px solid var(--admin-line);display:flex;align-items:center;justify-content:space-between;padding:0 34px;box-sizing:border-box}
        .admin-topbar-eyebrow{display:block;color:var(--admin-blue);font-size:9px;font-weight:900;letter-spacing:1.8px;margin-bottom:4px}.admin-topbar strong{font-size:15px}.admin-topbar-actions{display:flex;align-items:center;gap:20px}.admin-secure-label{font-size:11px;color:#16865a;font-weight:800}.admin-secure-label i{display:inline-block;width:7px;height:7px;border-radius:50%;background:#20b978;margin-right:6px}.admin-topbar-actions a{font-size:12px;color:var(--admin-blue);text-decoration:none;font-weight:800}
        .admin-content{max-width:1440px;margin:0 auto;padding:30px 34px 64px;box-sizing:border-box}.admin-mobile-nav{display:none}
        .admin-activity-tabs{display:flex;gap:8px;padding:14px 34px 0;max-width:1440px;margin:0 auto;box-sizing:border-box;flex-wrap:wrap}
        .admin-activity-tabs a{display:inline-flex;align-items:center;gap:8px;padding:10px 16px;border:1px solid #dfe7f2;border-radius:11px;background:#fff;color:#64748b;text-decoration:none;font-size:13px;font-weight:800;transition:all .15s}
        .admin-activity-tabs a.active{background:#075ce5;border-color:#075ce5;color:#fff;box-shadow:0 5px 14px #075ce522}
        .admin-activity-tabs a span{font-size:15px}
        .admin-content .top{display:none!important}.admin-content>main{padding:0!important;background:transparent!important}
        .admin-content h1{font-size:28px;line-height:1.2;font-weight:850;letter-spacing:-.7px;color:#172033;margin:0 0 10px}
        .admin-content h2{font-size:19px;line-height:1.3;font-weight:800;letter-spacing:-.25px;color:#172033}
        .admin-content p{line-height:1.6}.admin-content .muted{color:var(--admin-muted)}
        .admin-content .panel,.admin-content .card,.admin-content section[style*="border-radius"]{background:#fff;border:1px solid var(--admin-line);border-radius:17px;box-shadow:0 8px 28px #14233b08}
        .admin-content article.card{padding:18px!important;margin-bottom:14px!important;border-radius:14px!important}
        .admin-content button{border:0;border-radius:10px;padding:10px 15px;font-weight:750;cursor:pointer;transition:filter .15s,transform .15s}
        .admin-content button:hover:not(:disabled){filter:brightness(.96);transform:translateY(-1px)}
        .admin-content button:disabled{opacity:.55;cursor:not-allowed}
        .admin-content input,.admin-content select,.admin-content textarea{max-width:100%;border:1px solid #d7dfeb;border-radius:9px;padding:10px 12px;background:#fff;color:#172033}
        .admin-content input:focus,.admin-content select:focus,.admin-content textarea:focus{outline:3px solid #dbeafe;border-color:#6aa5ff}
        .admin-content .notice,.admin-content [role="status"]{padding:12px 14px;border-radius:10px;background:#eff6ff;color:#174ea6}
        .admin-content a{color:#075ce5}.admin-content a:hover{text-decoration:underline}
        .admin-content button:focus-visible,.admin-content a:focus-visible{outline:3px solid #93c5fd;outline-offset:2px}
        @media(max-width:900px){.admin-sidebar{width:220px}.admin-main{margin-left:220px}.admin-content{padding:24px 20px 50px}.admin-topbar{padding:0 20px}}
        @media(max-width:680px){.admin-activity-tabs{padding:12px 12px 0;gap:7px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}.admin-activity-tabs a{justify-content:center;padding:11px 6px;font-size:12px;gap:6px;min-width:0}.admin-install-dock{left:12px;right:12px;bottom:calc(76px + env(safe-area-inset-bottom));justify-content:space-between;gap:10px;padding:11px 12px}.admin-install-copy strong{font-size:12px}.admin-install-copy small{font-size:10px}.admin-install-dock>button{padding:11px 13px}.admin-install-help{left:0;right:0;width:auto}.admin-sidebar{display:none}.admin-main{margin-left:0;padding-bottom:82px}.admin-topbar{height:62px;padding:0 16px}.admin-topbar-actions{gap:10px}.admin-secure-label{font-size:9px}.admin-topbar-actions a{font-size:11px}.admin-content{padding:18px 14px 28px}.admin-mobile-nav{position:fixed;display:flex;left:0;right:0;bottom:0;z-index:50;background:#fff;border-top:1px solid #e1e8f2;padding:7px 5px calc(7px + env(safe-area-inset-bottom));justify-content:flex-start;gap:4px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;box-shadow:0 -8px 24px #15243a12}.admin-mobile-nav::-webkit-scrollbar{display:none}.admin-mobile-nav a{min-width:74px;flex:0 0 74px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:6px 1px;color:#718096;text-decoration:none;border-radius:9px}.admin-mobile-nav a span{font-size:17px;line-height:20px}.admin-mobile-nav a small{font-size:8px;font-weight:800;white-space:nowrap}.admin-mobile-nav a.active{color:#075ce5;background:#edf5ff}.admin-content h1{font-size:24px}.admin-content h2{font-size:17px}.admin-content .panel,.admin-content section[style*="border-radius"]{padding:16px!important}.admin-content article.card{padding:14px!important}}

        /* Unified admin workspace polish */
        .admin-content{width:100%;min-width:0}
        .admin-content>main{width:100%;max-width:100%;min-width:0}
        .admin-content .panel{padding:clamp(18px,2.2vw,28px)!important;margin:0 0 20px!important;min-width:0}
        .admin-content h1{margin:0 0 8px!important;font-size:clamp(23px,2.2vw,30px)!important;line-height:1.2!important;letter-spacing:-.6px!important}
        .admin-content h2{margin:0 0 12px!important;font-size:clamp(17px,1.5vw,20px)!important;line-height:1.35!important}
        .admin-content h3,.admin-content h4{line-height:1.35}
        .admin-content p{margin-top:8px;margin-bottom:8px;overflow-wrap:anywhere}
        .admin-content .muted{font-size:13px;line-height:1.6}
        .admin-content .card{padding:18px!important;margin:14px 0!important;border:1px solid #e5eaf2!important;border-radius:14px!important;box-shadow:0 4px 16px rgba(15,35,65,.045)!important;min-width:0}
        .admin-content button{min-height:40px;padding:10px 15px;border-radius:10px;font-size:13px;line-height:1.25}
        .admin-content input,.admin-content select,.admin-content textarea{box-sizing:border-box;min-height:42px;width:100%;max-width:100%;font:inherit;font-size:14px}
        .admin-content textarea{min-height:100px;resize:vertical}
        .admin-content label{display:grid;gap:7px;font-size:13px;font-weight:700;line-height:1.4}
        .admin-content form{gap:14px}
        .admin-content img{max-width:100%;height:auto}
        .admin-content table{width:100%;border-collapse:collapse}
        .admin-content th,.admin-content td{padding:11px 12px;text-align:left;border-bottom:1px solid #e8edf4;vertical-align:top;font-size:13px}
        .admin-content [role="alert"]{padding:12px 14px;border:1px solid #fecaca;border-radius:10px;background:#fff1f2;color:#991b1b}
        .admin-content [role="status"]{padding:12px 14px;border:1px solid #bfdbfe;border-radius:10px;background:#eff6ff;color:#174ea6}
        .admin-content a{overflow-wrap:anywhere}
        .admin-content button:focus-visible,.admin-content a:focus-visible,.admin-content input:focus-visible,.admin-content select:focus-visible,.admin-content textarea:focus-visible{outline:3px solid #93c5fd;outline-offset:2px}
        @media(max-width:680px){
          .admin-content{padding:16px 12px 30px}
          .admin-content .panel{padding:16px!important;margin-bottom:14px!important;border-radius:14px!important}
          .admin-content .card{padding:14px!important;margin:10px 0!important}
          .admin-content h1{font-size:23px!important}
          .admin-content h2{font-size:17px!important}
          .admin-content button{min-height:42px;padding:10px 12px}
          .admin-mobile-nav a{min-width:76px;flex-basis:76px}
          .admin-mobile-nav a span{font-size:18px;line-height:22px}
          .admin-mobile-nav a small{font-size:10px;letter-spacing:-.1px}
          .admin-content table{display:block;overflow-x:auto;white-space:nowrap}
        }

        /* SOLE MARKET PH responsive purple admin refresh */
        .admin-app{--admin-purple:#5b21b6;--admin-purple-2:#7c3aed;--admin-purple-soft:#f2eaff;--admin-ink:#151b2e;background:#f5f6fb;color:var(--admin-ink);font-family:Inter,'DM Sans',Arial,sans-serif}
        .admin-sidebar{background:linear-gradient(180deg,#11172b 0%,#0c1223 100%);width:258px;padding:22px 14px}
        .admin-brand-mark{background:linear-gradient(145deg,#8b5cf6,#5b21b6);box-shadow:0 8px 20px #7c3aed44}
        .admin-nav-label{color:#9b8ac4}
        .admin-nav a{color:#d0cbe0;border-radius:10px;padding:11px 12px}
        .admin-nav a:hover{background:#292044;color:#fff}
        .admin-nav a.active{background:linear-gradient(100deg,#5b21b6,#7c3aed);box-shadow:0 8px 20px #5b21b644;color:#fff}
        .admin-topbar{height:76px;padding:0 32px}
        .admin-topbar-eyebrow{color:#6d28d9}
        .admin-topbar-actions a{color:#5b21b6}
        .admin-activity-tabs a.active{background:#6d28d9;border-color:#6d28d9;box-shadow:0 5px 14px #6d28d922}
        .admin-content{max-width:1600px;padding:30px 30px 72px}
        .admin-content h1{color:#171b2c}
        .admin-content a{color:#5b21b6}
        .admin-content button:focus-visible,.admin-content a:focus-visible,.admin-content input:focus-visible,.admin-content select:focus-visible,.admin-content textarea:focus-visible{outline-color:#c4b5fd}
        .admin-dashboard{min-height:100vh!important;background:transparent!important;padding:0!important;color:#171b2c!important}
        .admin-dashboard>div{max-width:none!important;margin:0!important}
        .admin-dashboard .dashboard-hero{display:flex;align-items:flex-end;justify-content:space-between;gap:22px;flex-wrap:wrap;padding:0 0 22px;border-bottom:1px solid #e6e8f0}
        .admin-dashboard .dashboard-hero>div:first-child{max-width:680px}
        .admin-dashboard .dashboard-hero h1{font-size:clamp(27px,3vw,38px)!important;letter-spacing:-1.1px!important;margin:0 0 8px!important}
        .admin-dashboard .dashboard-hero p{font-size:14px;color:#6c7487}
        .admin-dashboard .dashboard-panel{background:#fff!important;border:1px solid #e7e8f0!important;border-radius:19px!important;padding:22px!important;margin:18px 0!important;box-shadow:0 8px 28px #17203a0a!important}
        .admin-dashboard .subscription-panel{border-left:4px solid #7c3aed!important}
        .admin-dashboard .overviewGrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px}
        .admin-dashboard .overviewGrid>div{background:linear-gradient(145deg,#fff,#faf8ff)!important;border:1px solid #ece7f6!important;border-radius:15px!important;padding:18px!important;min-width:0}
        .admin-dashboard .overviewGrid strong{color:#171b2c!important;font-size:clamp(24px,2.2vw,32px)!important}
        .admin-dashboard .overviewGrid span:first-child{color:#7b8497!important}
        .admin-dashboard .actionGrid{grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
        .admin-dashboard .actionGrid a{background:#fbfaff!important;border:1px solid #e8ddff!important;border-radius:14px!important;padding:17px!important;transition:transform .18s,box-shadow .18s}
        .admin-dashboard .actionGrid a:hover{transform:translateY(-2px);box-shadow:0 10px 22px #5b21b61c;text-decoration:none}
        .admin-dashboard .actionGrid a strong{color:#6d28d9;font-size:22px}
        .admin-dashboard .dashboard-metrics{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px;margin:18px 0!important}
        .admin-dashboard .dashboard-metrics>div{border:1px solid #e8e4f1!important;border-radius:15px!important;background:#fff!important;padding:17px!important;box-shadow:0 5px 18px #17203a08}
        .admin-dashboard .dashboard-metrics h2{color:#6d28d9!important;font-size:26px!important}
        .admin-dashboard .dashboard-panel h2{display:flex;align-items:center;gap:8px}
        .admin-dashboard .productItem{border-color:#eceaf2}
        .admin-dashboard button{border-radius:10px!important}
        .admin-dashboard button[style*="22c55e"],.admin-dashboard button[style*="16834a"]{background:#16834a}
        .admin-dashboard .dashboard-panel img{border-radius:12px;object-fit:cover}
        @media(max-width:1100px){.admin-dashboard .overviewGrid,.admin-dashboard .dashboard-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.admin-dashboard .actionGrid{grid-template-columns:repeat(2,minmax(0,1fr))}}
        @media(max-width:680px){
          .admin-sidebar{display:none}.admin-main{margin-left:0;padding-bottom:84px}
          .admin-topbar{height:64px;padding:0 14px}.admin-topbar-title strong{font-size:14px}
          .admin-secure-label{font-size:9px}.admin-topbar-actions{gap:8px}
          .admin-content{padding:18px 12px 30px}
          .admin-dashboard .dashboard-hero{display:block;padding-bottom:14px}
          .admin-dashboard .dashboard-hero h1{font-size:25px!important}
          .admin-dashboard .dashboard-hero p{font-size:13px;line-height:1.55}
          .admin-dashboard .dashboard-panel{padding:16px!important;border-radius:15px!important;margin:12px 0!important}
          .admin-dashboard .overviewGrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
          .admin-dashboard .overviewGrid>div{padding:13px!important;min-height:108px}
          .admin-dashboard .overviewGrid strong{font-size:23px!important}
          .admin-dashboard .actionGrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
          .admin-dashboard .actionGrid a{padding:13px!important}
          .admin-dashboard .dashboard-metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
          .admin-dashboard .dashboard-metrics>div{padding:13px!important}
          .admin-dashboard .productItem{display:flex;flex-direction:column;gap:12px}
          .admin-dashboard .productDetails{min-width:0;width:100%}
          .admin-dashboard .productImage{width:100%!important;max-width:220px;height:180px!important}
          .admin-dashboard .dashboard-panel button{min-height:42px}
          .admin-mobile-nav{background:#fff;border-top:1px solid #e8e4f1;box-shadow:0 -8px 24px #20143b12}
          .admin-mobile-nav a.active{color:#6d28d9;background:#f2eaff}
        }


        /* Unified premium admin design across every admin route */
        .admin-app{background:#f6f4fa!important;color:#1d1730!important}
        .admin-sidebar{background:linear-gradient(180deg,#211034 0%,#130b22 100%)!important;border-right:1px solid #352047}
        .admin-brand{padding-bottom:24px!important}
        .admin-brand-mark{background:linear-gradient(145deg,#a855f7,#6d28d9)!important}
        .admin-nav-group{gap:5px!important;margin-bottom:19px!important}
        .admin-nav-label{font-size:9px!important;letter-spacing:1.5px!important;color:#a994c4!important}
        .admin-nav a{min-height:42px;border:1px solid transparent;transition:background .16s,border-color .16s,transform .16s}
        .admin-nav a.active{background:linear-gradient(100deg,#6d28d9,#9333ea)!important;border-color:#a855f744!important;box-shadow:0 8px 20px #7e22ce33!important}
        .admin-nav a.active .admin-nav-icon{color:#fff}
        .admin-sidebar-footer{border-color:#39294b!important}
        .admin-topbar{background:rgba(255,255,255,.96)!important;border-bottom:1px solid #e9e1f1!important;box-shadow:0 3px 14px #2d174508}
        .admin-topbar-eyebrow{color:#7c3aed!important}
        .admin-topbar-actions a{color:#6d28d9!important}
        .admin-secure-label{color:#16845a!important}
        .admin-activity-tabs{padding-top:13px!important}
        .admin-activity-tabs a{border-color:#e7dcef!important;background:#fff!important;color:#6d5a7e!important;border-radius:12px!important}
        .admin-activity-tabs a.active{background:linear-gradient(100deg,#6d28d9,#9333ea)!important;border-color:#7c3aed!important;color:#fff!important}
        .admin-content{max-width:1540px!important}
        .admin-content h1,.admin-content h2,.admin-content h3{color:#211632!important}
        .admin-content .panel,.admin-content .card,.admin-content section[style*="border-radius"]{border-color:#e9e1f1!important;box-shadow:0 6px 22px rgba(43,20,65,.045)!important}
        .admin-content button{border-radius:11px!important}
        .admin-content input,.admin-content select,.admin-content textarea{border-color:#ded5e9!important;border-radius:11px!important}
        .admin-content input:focus,.admin-content select:focus,.admin-content textarea:focus{outline:3px solid #f0e7ff!important;border-color:#a78bfa!important}
        .admin-content a{color:#6d28d9}
        .admin-mobile-nav{background:rgba(255,255,255,.97)!important;border-top:1px solid #e8e0f0!important;box-shadow:0 -8px 25px rgba(41,20,61,.08)!important;backdrop-filter:blur(14px)}
        .admin-mobile-nav a{border-radius:12px!important;transition:background .15s,color .15s}
        .admin-mobile-nav a.active{background:#f2eaff!important;color:#6d28d9!important}
        .admin-mobile-nav a.active span{font-weight:900}
        .sole-admin-install-promo{border:1px solid #50336c!important;background:linear-gradient(120deg,#211034,#3b1760)!important}
        @media(max-width:680px){
          .admin-topbar{height:68px!important;padding:0 13px!important}
          .admin-topbar-title strong{font-size:14px!important}
          .admin-content{padding:16px 12px 34px!important}
          .admin-activity-tabs{grid-template-columns:repeat(2,minmax(0,1fr))!important;padding:10px 12px 0!important}
          .admin-activity-tabs a{min-height:40px;font-size:11px!important}
          .admin-content .panel,.admin-content .card{border-radius:16px!important}
          .admin-content button{min-height:42px}
          .admin-mobile-nav{padding:7px 7px calc(7px + env(safe-area-inset-bottom))!important}
          .admin-mobile-nav a{min-width:70px!important;flex:1 1 0!important;padding:7px 2px!important}
          .admin-mobile-nav a small{font-size:9px!important}
        }

        .admin-app{--admin-purple:#7024ad;--admin-purple-deep:#2a1044;--admin-ink:#211632;--admin-muted:#756a82;--admin-line:#e9e1f1;background:#f7f5fa;color:var(--admin-ink)}
        .admin-sidebar{background:linear-gradient(180deg,#241039 0%,#170b25 100%);border-right:1px solid #3b2450}
        .admin-brand-mark{background:linear-gradient(145deg,#a855f7,#6d28d9);box-shadow:0 8px 20px #7e22ce55}
        .admin-nav-label{color:#a995bc}
        .admin-nav a.active{background:linear-gradient(100deg,#6d28d9,#9333ea);box-shadow:0 8px 20px #7e22ce33}
        .admin-topbar{background:rgba(255,255,255,.97);border-bottom-color:#e9e1f1}
        .admin-topbar-title{display:flex;align-items:center;gap:10px}
        .admin-topbar-mark{display:grid;place-items:center;width:36px;height:36px;border-radius:11px;background:linear-gradient(145deg,#a855f7,#6d28d9);color:white;font-size:12px;font-weight:950;letter-spacing:-.5px}
        .admin-topbar-copy{display:grid;gap:2px}
        .admin-topbar-eyebrow{color:#7c3aed}
        .admin-topbar-copy strong{font-size:15px;color:#241333}
        .admin-topbar-actions a{color:#6d28d9}
        .admin-mobile-nav{background:rgba(255,255,255,.97);border-top:1px solid #e9e1f1;box-shadow:0 -8px 25px rgba(41,20,61,.08);backdrop-filter:blur(14px)}
        .admin-mobile-nav a{min-width:0!important;flex:1 1 0!important;border-radius:12px;color:#7a7183}
        .admin-mobile-nav a.active{background:#f2eaff;color:#6d28d9}
        .admin-mobile-nav a span{font-size:18px}
        .admin-mobile-nav a small{font-size:9px;letter-spacing:.1px}
        .admin-content{max-width:1500px}
        .admin-content .panel,.admin-content .card{border-color:#e9e1f1;box-shadow:0 6px 22px rgba(43,20,65,.045)}
        .admin-content input:focus,.admin-content select:focus,.admin-content textarea:focus{outline:3px solid #f0e7ff;border-color:#a78bfa}
        .admin-content a{color:#6d28d9}
        .admin-content button:focus-visible,.admin-content a:focus-visible{outline:3px solid #c4a4ed;outline-offset:2px}
        @media(max-width:680px){
          .admin-topbar{height:68px;padding:0 13px}
          .admin-topbar-mark{width:35px;height:35px;flex:0 0 35px}
          .admin-topbar-copy strong{font-size:14px}
          .admin-secure-label{font-size:9px}
          .admin-topbar-actions{gap:8px}
          .admin-topbar-actions a{font-size:10px}
          .admin-content{padding:16px 12px 32px}
          .admin-mobile-nav{padding:7px 6px calc(7px + env(safe-area-inset-bottom))}
          .admin-mobile-nav a{min-width:0!important;flex:1 1 0!important;padding:7px 1px!important;gap:4px}
          .admin-mobile-nav a span{font-size:17px;line-height:20px}
          .admin-mobile-nav a small{font-size:9px!important}
        }

      `}</style>
    </div>
  );
}
