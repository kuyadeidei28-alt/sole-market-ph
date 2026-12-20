"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  ChartColumn,
  Crown,
  Ellipsis,
  Flag,
  Handshake,
  Inbox,
  KeyRound,
  LayoutDashboard,
  Megaphone,
  PackageSearch,
  ScrollText,
  ShieldCheck,
  UserX,
  X,
  type LucideIcon,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

type NavItem = { href: string; label: string; icon: LucideIcon };

const desktopGroups: { label: string; items: NavItem[] }[] = [
  { label: "Overview", items: [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
    { href: "/admin/analytics", label: "Marketplace Analytics", icon: ChartColumn },
  ]},
  { label: "Marketplace", items: [
    { href: "/admin#pending-products", label: "Product Reviews", icon: PackageSearch },
    { href: "/admin#subscription-control", label: "Subscription Control", icon: Crown },
    { href: "/admin/verifications", label: "Seller Verification", icon: BadgeCheck },
    { href: "/admin/referrals", label: "Partners & Referrals", icon: Handshake },
  ]},
  { label: "Community & Support", items: [
    { href: "/admin/announcements", label: "Announcements", icon: Megaphone },
    { href: "/admin/reports", label: "Reports & Bans", icon: Flag },
    { href: "/admin/support", label: "Support Inbox", icon: Inbox },
    { href: "/admin/deletion-requests", label: "Deletion Requests", icon: UserX },
  ]},
  { label: "System & Security", items: [
    { href: "/admin/activity-logs", label: "Activity Logs", icon: ScrollText },
    { href: "/admin/roles", label: "Roles & Permissions", icon: KeyRound },
    { href: "/admin/security", label: "Security Settings", icon: ShieldCheck },
  ]},
];
const mobileItems: (NavItem & { short: string })[] = [
  { href: "/admin", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { href: "/admin/verifications", label: "Seller Verifications", short: "Verify", icon: BadgeCheck },
  { href: "/admin#pending-products", label: "Product Reviews", short: "Listings", icon: PackageSearch },
  { href: "/admin/reports", label: "Reports & Activity", short: "Reports", icon: Flag },
  { href: "/admin/roles", label: "More admin tools", short: "More", icon: Ellipsis },
];
const activityItems: NavItem[] = [
  { href: "/admin/reports", label: "Reports", icon: Flag },
  { href: "/admin/support", label: "Support", icon: Inbox },
  { href: "/admin/deletion-requests", label: "Requests", icon: UserX },
  { href: "/admin/announcements", label: "Updates", icon: Megaphone },
];

function findPageTitle(pathname: string) {
  for (const group of desktopGroups) {
    for (const item of group.items) {
      if (item.href.includes("#")) continue;
      if (item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href)) return item.label;
    }
  }
  return "Admin Workspace";
}

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const showActivityTabs = activityItems.some((item) => pathname.startsWith(item.href));
  const [adminRole, setAdminRole] = useState<string>("loading");
  const visibleDesktopGroups = adminRole === "verification"
    ? [{ label: "Seller Operations", items: [{ href: "/admin/verifications", label: "Seller Verification", icon: BadgeCheck }] }]
    : desktopGroups;
  const visibleMobileItems = adminRole === "verification"
    ? [{ href: "/admin/verifications", label: "Seller Verifications", short: "Verify", icon: BadgeCheck }]
    : mobileItems;
  const [isStandalone, setIsStandalone] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const pageTitle = findPageTitle(pathname);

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
          <span className="admin-brand-copy"><strong>Sole Market PH</strong><small>Admin Workspace</small></span>
        </Link>
        <nav className="admin-nav" aria-label="Admin navigation">
          {visibleDesktopGroups.map((group) => <div className="admin-nav-group" key={group.label}>
            <div className="admin-nav-label">{group.label}</div>
            {group.items.map((item) => {
              const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
              const Icon = item.icon;
              return <Link key={item.href} href={item.href} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
                <Icon className="admin-nav-icon" aria-hidden="true" size={18} strokeWidth={1.9} /><span>{item.label}</span>
              </Link>;
            })}
          </div>)}
        </nav>
        <div className="admin-sidebar-footer">
          <div className="admin-sidebar-status"><span className="admin-status-dot" /> Secure session · MFA</div>
          <Link href="/dashboard"><ArrowLeft size={15} aria-hidden="true" /> Seller Dashboard</Link>
          <Link href="/">Open Marketplace <ArrowUpRight size={15} aria-hidden="true" /></Link>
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
          }}><X size={20} aria-hidden="true" /></button>
        </div>
      )}
      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-title">
            <span className="admin-topbar-mark">SM</span>
            <span className="admin-topbar-copy"><span className="admin-topbar-eyebrow">Sole Market PH</span><strong>{pageTitle}</strong></span>
          </div>
          <div className="admin-topbar-actions">
            <span className="admin-secure-label"><i aria-hidden="true" /> Secure admin access</span>
            <Link href={adminRole === "verification" ? "/admin/verifications" : "/admin"} className="admin-topbar-link">
              {adminRole === "verification" ? "Seller Verification" : "Dashboard"}
            </Link>
          </div>
        </header>
        {showActivityTabs && <nav className="admin-activity-tabs" aria-label="Activity sections">
          {activityItems.map((item) => {
            const active = pathname.startsWith(item.href);
            const Icon = item.icon;
            return <Link key={item.href} href={item.href} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
              <Icon size={16} aria-hidden="true" />{item.label}
            </Link>;
          })}
        </nav>}
        <main className="admin-content">{children}</main>
        <nav className="admin-mobile-nav" aria-label="Admin mobile navigation">
          {visibleMobileItems.map((item) => {
            const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
            const Icon = item.icon;
            return <Link key={item.href} href={item.href} className={active ? "active" : ""} aria-current={active ? "page" : undefined} aria-label={item.label}>
              <Icon size={20} aria-hidden="true" strokeWidth={active ? 2.3 : 1.9} /><small>{item.short}</small>
            </Link>;
          })}
        </nav>
      </div>
      <style jsx global>{`
        .admin-app{
          --a-primary:#6d28d9;--a-primary-strong:#5b21b6;--a-primary-soft:#f1eafd;
          --a-sidebar:#1a1025;--a-sidebar-line:#2e2140;--a-sidebar-text:#b9adc9;
          --a-bg:#f6f5f9;--a-surface:#ffffff;--a-ink:#1c1528;--a-muted:#6f6680;--a-line:#e8e4ef;
          --a-success:#15803d;--a-success-soft:#e8f6ee;--a-danger:#c62828;--a-danger-soft:#fdecec;--a-warn:#a15c07;--a-warn-soft:#fdf3e1;
          --a-radius:14px;--a-head:Manrope,'DM Sans',system-ui,sans-serif;--a-body:'DM Sans',system-ui,sans-serif;
          min-height:100vh;background:var(--a-bg);color:var(--a-ink);font-family:var(--a-body);-webkit-font-smoothing:antialiased
        }

        /* Sidebar */
        .admin-sidebar{position:fixed;inset:0 auto 0 0;width:264px;background:var(--a-sidebar);color:#f3eefa;padding:20px 14px;display:flex;flex-direction:column;z-index:30;box-sizing:border-box;border-right:1px solid var(--a-sidebar-line);overflow-y:auto;scrollbar-width:thin;scrollbar-color:#3a2b4e transparent}
        .admin-brand{display:flex;align-items:center;gap:12px;padding:6px 10px 22px;color:#fff;text-decoration:none}
        .admin-brand-mark,.admin-topbar-mark,.sole-admin-install-icon{display:grid;place-items:center;border-radius:11px;background:var(--a-primary);color:#fff;font-family:var(--a-head);font-weight:800;letter-spacing:-.5px}
        .admin-brand-mark{width:40px;height:40px;flex:0 0 40px;font-size:14px;box-shadow:inset 0 0 0 1px #ffffff26}
        .admin-brand-copy strong{display:block;font-family:var(--a-head);font-size:15px;font-weight:800;letter-spacing:-.2px}
        .admin-brand-copy small{display:block;margin-top:2px;color:var(--a-sidebar-text);font-size:12px}
        .admin-nav{display:grid;gap:4px}
        .admin-nav-group{display:grid;gap:2px;margin-bottom:14px}
        .admin-nav-label{padding:0 12px 6px;color:#867a98;font-size:11px;font-weight:700;letter-spacing:.9px;text-transform:uppercase}
        .admin-nav a{position:relative;display:flex;align-items:center;gap:11px;min-height:40px;padding:0 12px;border-radius:10px;color:var(--a-sidebar-text);text-decoration:none;font-size:14px;font-weight:500;transition:background .15s,color .15s}
        .admin-nav a:hover{background:#ffffff0d;color:#fff}
        .admin-nav a.active{background:#ffffff14;color:#fff;font-weight:600}
        .admin-nav a.active::before{content:"";position:absolute;left:-14px;top:9px;bottom:9px;width:3px;border-radius:0 3px 3px 0;background:#a78bfa}
        .admin-nav a.active .admin-nav-icon{color:#c4b5fd}
        .admin-nav-icon{flex:0 0 18px;color:#8f84a3}
        .admin-nav a:focus-visible,.admin-sidebar-footer a:focus-visible,.admin-brand:focus-visible{outline:2px solid #a78bfa;outline-offset:2px}
        .admin-sidebar-footer{margin-top:auto;display:grid;gap:4px;padding:14px 4px 2px;border-top:1px solid var(--a-sidebar-line);font-size:13px}
        .admin-sidebar-status{display:flex;align-items:center;gap:8px;padding:4px 8px 8px;color:#8f84a3;font-size:12px}
        .admin-sidebar-footer a{display:flex;align-items:center;gap:8px;padding:8px;border-radius:8px;color:#ddd4ea;text-decoration:none;font-weight:500}
        .admin-sidebar-footer a:hover{background:#ffffff0d;color:#fff}
        .admin-status-dot{width:7px;height:7px;border-radius:50%;background:#34d399;box-shadow:0 0 0 3px #34d39926}

        /* Topbar */
        .admin-main{margin-left:264px;min-height:100vh}
        .admin-topbar{position:sticky;top:0;z-index:20;height:68px;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 32px;box-sizing:border-box;background:#ffffffe6;backdrop-filter:saturate(1.4) blur(12px);border-bottom:1px solid var(--a-line)}
        .admin-topbar-title{display:flex;align-items:center;gap:12px;min-width:0}
        .admin-topbar-mark{display:none;width:34px;height:34px;flex:0 0 34px;font-size:12px}
        .admin-topbar-copy{display:grid;gap:1px;min-width:0}
        .admin-topbar-eyebrow{color:var(--a-muted);font-size:12px;font-weight:500}
        .admin-topbar-copy strong{font-family:var(--a-head);font-size:17px;font-weight:700;letter-spacing:-.2px;color:var(--a-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .admin-topbar-actions{display:flex;align-items:center;gap:14px}
        .admin-secure-label{display:inline-flex;align-items:center;gap:7px;padding:6px 11px;border-radius:999px;background:var(--a-success-soft);color:var(--a-success);font-size:12px;font-weight:600}
        .admin-secure-label i{width:6px;height:6px;border-radius:50%;background:currentColor}
        .admin-topbar-link{display:inline-flex;align-items:center;min-height:36px;padding:0 14px;border:1px solid var(--a-line);border-radius:10px;background:var(--a-surface);color:var(--a-ink)!important;font-size:13px;font-weight:600;text-decoration:none}
        .admin-topbar-link:hover{border-color:#d3cbe0;background:#faf9fc}

        /* Activity tabs */
        .admin-activity-tabs{display:flex;flex-wrap:wrap;gap:6px;max-width:1440px;margin:0 auto;padding:18px 32px 0;box-sizing:border-box}
        .admin-activity-tabs a{display:inline-flex;align-items:center;gap:8px;min-height:38px;padding:0 14px;border:1px solid var(--a-line);border-radius:999px;background:var(--a-surface);color:var(--a-muted);font-size:13px;font-weight:600;text-decoration:none;transition:border-color .15s,color .15s}
        .admin-activity-tabs a:hover{color:var(--a-ink);border-color:#d3cbe0}
        .admin-activity-tabs a.active{background:var(--a-ink);border-color:var(--a-ink);color:#fff}

        /* Content baseline shared by every admin page */
        .admin-content{width:100%;min-width:0;max-width:1440px;margin:0 auto;padding:28px 32px 72px;box-sizing:border-box}
        .admin-content>main{width:100%;max-width:100%;min-width:0;padding:0!important;background:transparent!important}
        .admin-content .top{display:none!important}
        .admin-content h1,.admin-content h2,.admin-content h3{font-family:var(--a-head);color:var(--a-ink)}
        .admin-content h1{margin:0 0 6px!important;font-size:clamp(24px,2.3vw,30px)!important;font-weight:800!important;line-height:1.2!important;letter-spacing:-.6px!important}
        .admin-content h2{margin:0 0 10px!important;font-size:clamp(17px,1.5vw,19px)!important;font-weight:700!important;line-height:1.35!important;letter-spacing:-.2px!important}
        .admin-content h3,.admin-content h4{line-height:1.35}
        .admin-content p{margin-top:6px;margin-bottom:6px;line-height:1.55;overflow-wrap:anywhere}
        .admin-content .muted{color:var(--a-muted);font-size:14px;line-height:1.55}
        .admin-content .panel,.admin-content .card,.admin-content section[style*="border-radius"]{background:var(--a-surface);border:1px solid var(--a-line)!important;border-radius:var(--a-radius)!important;box-shadow:0 1px 2px #1c15280a!important;min-width:0}
        .admin-content .panel{padding:clamp(18px,2vw,24px)!important;margin:0 0 18px!important}
        .admin-content .card{padding:18px!important;margin:12px 0!important}
        .admin-content article.card{padding:18px!important;margin-bottom:12px!important}
        .admin-content button{min-height:40px;padding:9px 16px;border:0;border-radius:10px!important;font:inherit;font-size:14px;font-weight:600!important;line-height:1.25;cursor:pointer;transition:filter .15s,background .15s,box-shadow .15s}
        .admin-content button:hover:not(:disabled){filter:brightness(.95)}
        .admin-content button:disabled{opacity:.5;cursor:not-allowed}
        .admin-content input,.admin-content select,.admin-content textarea{box-sizing:border-box;width:100%;max-width:100%;min-height:42px;padding:10px 12px;border:1px solid #dcd6e5!important;border-radius:10px!important;background:var(--a-surface);color:var(--a-ink);font:inherit;font-size:14px;transition:border-color .15s,box-shadow .15s}
        .admin-content input:focus,.admin-content select:focus,.admin-content textarea:focus{outline:0!important;border-color:var(--a-primary)!important;box-shadow:0 0 0 3px #6d28d926}
        .admin-content textarea{min-height:100px;resize:vertical}
        .admin-content label{display:grid;gap:6px;font-size:13px;font-weight:600;line-height:1.4}
        .admin-content form{gap:14px}
        .admin-content img{max-width:100%;height:auto}
        .admin-content table{width:100%;border-collapse:collapse}
        .admin-content th{padding:10px 12px;text-align:left;border-bottom:1px solid var(--a-line);color:var(--a-muted);font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.5px}
        .admin-content td{padding:12px;text-align:left;border-bottom:1px solid #f0edf4;vertical-align:top;font-size:14px}
        .admin-content a{color:var(--a-primary);overflow-wrap:anywhere}
        .admin-content a:hover{text-decoration:underline}
        .admin-content .notice,.admin-content [role="status"]{padding:12px 14px;border:1px solid #ddd0f7;border-radius:10px;background:var(--a-primary-soft);color:var(--a-primary-strong)}
        .admin-content [role="alert"]{padding:12px 14px;border:1px solid #f6c9c9;border-radius:10px;background:var(--a-danger-soft);color:var(--a-danger)}
        .admin-content button:focus-visible,.admin-content a:focus-visible,.admin-content input:focus-visible,.admin-content select:focus-visible,.admin-content textarea:focus-visible{outline:2px solid var(--a-primary)!important;outline-offset:2px}

        /* Mobile navigation */
        .admin-mobile-nav{display:none}

        /* Install promo */
        .sole-admin-install-promo{position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top));transform:translateX(-50%);width:min(640px,calc(100vw - 28px));z-index:1000;display:flex;align-items:center;gap:14px;padding:12px 14px;box-sizing:border-box;background:var(--a-sidebar);color:#fff;border:1px solid var(--a-sidebar-line);border-radius:16px;box-shadow:0 16px 40px #1c152840}
        .sole-admin-install-icon{width:48px;height:48px;flex:0 0 48px;font-size:16px}
        .sole-admin-install-text{min-width:0;flex:1}
        .sole-admin-install-text strong{display:block;font-family:var(--a-head);font-size:15px;line-height:1.3}
        .sole-admin-install-text span{display:block;margin-top:3px;color:var(--a-sidebar-text);font-size:13px}
        .sole-admin-install-promo>button:not(.sole-admin-install-close){min-height:40px;padding:0 18px;border:0;border-radius:10px;background:var(--a-primary);color:#fff;font:inherit;font-size:14px;font-weight:700;cursor:pointer}
        .sole-admin-install-close{display:grid;place-items:center;width:36px;height:36px;border:0;border-radius:9px;background:transparent;color:#ddd4ea;cursor:pointer}
        .sole-admin-install-close:hover{background:#ffffff14}

        @media(max-width:1024px){
          .admin-sidebar{width:232px}.admin-main{margin-left:232px}
          .admin-topbar{padding:0 22px}.admin-content{padding:24px 22px 56px}.admin-activity-tabs{padding:16px 22px 0}
        }
        @media(max-width:680px){
          .admin-sidebar{display:none}
          .admin-main{margin-left:0;padding-bottom:calc(76px + env(safe-area-inset-bottom))}
          .admin-topbar{height:60px;padding:0 14px}
          .admin-topbar-mark{display:grid}
          .admin-topbar-copy strong{font-size:15px}
          .admin-topbar-eyebrow{font-size:11px}
          .admin-topbar-link{display:none}
          .admin-secure-label{padding:5px 9px;font-size:11px}
          .admin-content{padding:16px 12px 32px}
          .admin-activity-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:12px 12px 0}
          .admin-activity-tabs a{justify-content:center;min-width:0;padding:0 6px;font-size:12px;gap:5px}
          .admin-content .panel{padding:16px!important;margin-bottom:12px!important}
          .admin-content .card,.admin-content article.card{padding:14px!important;margin:10px 0!important}
          .admin-content h1{font-size:23px!important}
          .admin-content h2{font-size:17px!important}
          .admin-content button{min-height:44px}
          .admin-content table{display:block;overflow-x:auto;white-space:nowrap}
          .admin-mobile-nav{position:fixed;left:0;right:0;bottom:0;z-index:50;display:flex;gap:2px;padding:6px 6px calc(6px + env(safe-area-inset-bottom));background:#ffffffeb;backdrop-filter:saturate(1.4) blur(14px);border-top:1px solid var(--a-line)}
          .admin-mobile-nav a{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:52px;border-radius:12px;color:#7a7189;text-decoration:none;transition:color .15s,background .15s}
          .admin-mobile-nav a small{font-size:11px;font-weight:600;white-space:nowrap}
          .admin-mobile-nav a.active{color:var(--a-primary);background:var(--a-primary-soft)}
        }
        @media(max-width:380px){.admin-secure-label{display:none}}
      `}</style>
    </div>
  );
}
