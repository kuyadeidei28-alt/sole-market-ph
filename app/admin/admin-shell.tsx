"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const items = [
  { href: "/admin", label: "Overview", icon: "⌂" },
  { href: "/admin/verifications", label: "Seller Verifications", icon: "✓" },
  { href: "/admin/reports", label: "Reports", icon: "⚑" },
  { href: "/admin/referrals", label: "Referrals", icon: "↗" },
  { href: "/admin/announcements", label: "Announcements", icon: "◉" },
  { href: "/admin/support", label: "Support Inbox", icon: "✉" },
  { href: "/admin/deletion-requests", label: "Deletion Requests", icon: "⌫" },
];

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="admin-app">
      <aside className="admin-sidebar">
        <Link href="/admin" className="admin-brand">
          <span className="admin-brand-mark">SM</span>
          <span><strong>SOLE MARKET PH</strong><small>ADMIN WORKSPACE</small></span>
        </Link>
        <div className="admin-nav-label">WORKSPACE</div>
        <nav className="admin-nav" aria-label="Admin navigation">
          {items.map((item) => {
            const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
            return <Link key={item.href} href={item.href} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
              <span className="admin-nav-icon">{item.icon}</span><span>{item.label}</span>
              {active && <span className="admin-nav-indicator" />}
            </Link>;
          })}
        </nav>
        <div className="admin-sidebar-footer">
          <span className="admin-status-dot" /> Admin workspace
          <Link href="/dashboard">← Back to Seller Dashboard</Link>
          <Link href="/">Open Marketplace ↗</Link>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <div><span className="admin-topbar-eyebrow">SOLE MARKET PH</span><strong>Management Console</strong></div>
          <div className="admin-topbar-actions"><span className="admin-secure-label">● Secure admin access</span><a href="/admin" aria-label="Admin home">Dashboard</a></div>
        </header>
        <main className="admin-content">{children}</main>
        <nav className="admin-mobile-nav" aria-label="Admin mobile navigation">
          {items.map((item) => {
            const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
            return <Link key={item.href} href={item.href} className={active ? "active" : ""}><span>{item.icon}</span><small>{item.label === "Seller Verifications" ? "Verify" : item.label === "Announcements" ? "Updates" : item.label === "Deletion Requests" ? "Delete" : item.label === "Support Inbox" ? "Support" : item.label}</small></Link>;
          })}
        </nav>
      </div>
      <style jsx global>{`
        .admin-app{min-height:100vh;background:#f3f6fb;color:#172033;font-family:Arial,Helvetica,sans-serif}
        .admin-sidebar{position:fixed;inset:0 auto 0 0;width:258px;background:#101b2e;color:#eaf1ff;padding:24px 16px;display:flex;flex-direction:column;z-index:30;box-sizing:border-box}
        .admin-brand{display:flex;align-items:center;gap:12px;padding:5px 8px 28px;color:#fff;text-decoration:none}
        .admin-brand-mark{width:42px;height:42px;border-radius:13px;background:linear-gradient(145deg,#1682ff,#0752c9);display:grid;place-items:center;font-weight:950;letter-spacing:-1px;box-shadow:0 8px 20px #0068df55}
        .admin-brand strong{display:block;font-size:14px;letter-spacing:.4px}.admin-brand small{display:block;color:#91a5c5;font-size:9px;letter-spacing:2px;margin-top:5px;font-weight:800}
        .admin-nav-label{font-size:10px;font-weight:900;letter-spacing:1.8px;color:#7186a8;padding:0 12px 10px}
        .admin-nav{display:grid;gap:5px}.admin-nav a{position:relative;display:flex;align-items:center;gap:12px;padding:12px;border-radius:11px;color:#b8c6dc;text-decoration:none;font-size:13px;font-weight:700;transition:background .16s,color .16s}
        .admin-nav a:hover{background:#1b2d49;color:#fff}.admin-nav a.active{background:linear-gradient(90deg,#075ce5,#1479f5);color:#fff;box-shadow:0 7px 18px #075ce544}
        .admin-nav-icon{width:20px;text-align:center;font-size:17px}.admin-nav-indicator{margin-left:auto;width:6px;height:6px;border-radius:50%;background:#fff}
        .admin-sidebar-footer{margin-top:auto;border-top:1px solid #293952;padding:18px 8px 4px;color:#a9bad3;font-size:11px;display:grid;gap:13px}
        .admin-status-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#29cc83;margin-right:6px}.admin-sidebar-footer a{color:#d7e5fa;text-decoration:none;font-weight:700}
        .admin-main{margin-left:258px;min-height:100vh}.admin-topbar{height:70px;position:sticky;top:0;z-index:20;background:#fff;border-bottom:1px solid #e5eaf2;display:flex;align-items:center;justify-content:space-between;padding:0 34px;box-sizing:border-box}
        .admin-topbar-eyebrow{display:block;color:#075ce5;font-size:9px;font-weight:900;letter-spacing:1.8px;margin-bottom:4px}.admin-topbar strong{font-size:15px}
        .admin-topbar-actions{display:flex;align-items:center;gap:20px}.admin-secure-label{font-size:11px;color:#16865a;font-weight:800}.admin-topbar-actions a{font-size:12px;color:#075ce5;text-decoration:none;font-weight:800}
        .admin-content{max-width:1440px;margin:0 auto;padding:30px 34px 64px;box-sizing:border-box}.admin-mobile-nav{display:none}
        .admin-content .top{display:none!important}
        .admin-content main{padding:0!important;background:transparent!important}
        .admin-content .panel,.admin-content section[style*="border-radius"]{box-shadow:0 8px 28px #14233b0a}
        .admin-content button,.admin-content a{transition:all .16s ease}
        .admin-content button{cursor:pointer}
        @media(max-width:900px){.admin-sidebar{width:220px}.admin-main{margin-left:220px}.admin-content{padding:24px 20px 50px}.admin-topbar{padding:0 20px}}
        @media(max-width:680px){.admin-sidebar{display:none}.admin-main{margin-left:0;padding-bottom:76px}.admin-topbar{height:62px;padding:0 17px}.admin-topbar-actions{gap:10px}.admin-secure-label{font-size:9px}.admin-content{padding:18px 14px 30px}.admin-mobile-nav{position:fixed;display:flex;left:0;right:0;bottom:0;z-index:50;background:#fff;border-top:1px solid #e1e8f2;padding:7px 4px calc(7px + env(safe-area-inset-bottom));justify-content:space-around;gap:2px;box-shadow:0 -8px 24px #15243a12}.admin-mobile-nav a{min-width:0;flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;padding:5px 1px;color:#718096;text-decoration:none;border-radius:9px}.admin-mobile-nav a span{font-size:17px;line-height:20px}.admin-mobile-nav a small{font-size:8px;font-weight:800;white-space:nowrap}.admin-mobile-nav a.active{color:#075ce5;background:#edf5ff}.admin-content h1{font-size:25px!important}}
      `}</style>
    </div>
  );
}
