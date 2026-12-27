"use client";

import Link from "next/link";
import AccountMenu from "@/app/account-menu";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

type EssentialsVoiceResult = { transcript?: string };
type EssentialsVoiceEvent = Event & { results?: ArrayLike<ArrayLike<EssentialsVoiceResult>> };
type EssentialsVoiceRecognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: EssentialsVoiceEvent) => void) | null;
  onerror: ((event: Event & { error?: string }) => void) | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type EssentialsVoiceWindow = Window & {
  SpeechRecognition?: new () => EssentialsVoiceRecognition;
  webkitSpeechRecognition?: new () => EssentialsVoiceRecognition;
};

const categories = [
  {
    title: "Clothing",
    subtitle: "Shirts, jerseys & tops",
    image: "https://images.unsplash.com/photo-1523398002811-999ca8dec234?auto=format&fit=crop&w=900&q=85",
    tag: "01",
  },
  {
    title: "Shorts & Joggers",
    subtitle: "Training & casual wear",
    image: "https://images.unsplash.com/photo-1522897355400-c4fdec73d979?auto=format&fit=crop&w=1200&q=85",
    tag: "02",
  },
  {
    title: "Bags",
    subtitle: "Backpacks & gym bags",
    image: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=85",
    tag: "03",
  },
  {
    title: "Sports Accessories",
    subtitle: "Caps, socks & essentials",
    image: "https://images.unsplash.com/photo-1521369909029-2afed882baee?auto=format&fit=crop&w=900&q=85",
    tag: "04",
  },
  {
    title: "Fitness Gear",
    subtitle: "Workout & training gear",
    image: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=85",
    tag: "05",
  },
  {
    title: "Activewear",
    subtitle: "Performance & lifestyle",
    image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=900&q=85",
    tag: "06",
  },
];

export default function ApparelPage() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [essentialsSearch, setEssentialsSearch] = useState("");
  const [isVoiceSearching, setIsVoiceSearching] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("");
  const voiceRecognitionRef = useRef<EssentialsVoiceRecognition | null>(null);
  const filteredCategories = categories.filter((category) => `${category.title} ${category.subtitle}`.toLowerCase().includes(essentialsSearch.trim().toLowerCase()));
  useEffect(() => {
    let active = true;
    const loadAuth = async () => { if (!supabase) return; const { data } = await supabase.auth.getUser(); if (active) setIsLoggedIn(!!data.user); };
    void loadAuth();
    const { data: authListener } = supabase?.auth.onAuthStateChange((_event, session) => { if (active) setIsLoggedIn(!!session?.user); }) || { data: { subscription: null } };
    return () => { active = false; authListener?.subscription?.unsubscribe(); };
  }, []);
  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" href="/" aria-label="Sole Market PH home">
            <img className="brand-mark-image" src="/sole-market-logo.svg" alt="Sole Market PH logo" />
            <span>SOLE MARKET <b>PH</b></span>
          </Link>
<nav className="main-nav" aria-label="Main navigation">
            <Link href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 5 5h14l2 5.5M4 10.5V20h16v-9.5M3 10.5c0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0"/></svg><span>Marketplace</span></Link>
            <Link className="nav-active" href="/apparel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4 12 2l4 2 4 2-2 5-2-1v10H8V10l-2 1-2-5 4-2Z"/></svg><span>Essentials</span></Link>
<Link href="/stores"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 6.5L8 16l2.5-6.5L16 8Z"/></svg><span>Discovery</span></Link>
                        <Link href="/sole-room"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v11H8l-4 4V5Z"/><path d="M8 9h8M8 13h5"/></svg><span>Sole Room</span></Link>


          </nav>
          <div className="header-actions">
            {!isLoggedIn && <Link className="login-link" href="/login">Seller Login</Link>}
            <Link className="btn" href="/seller" style={{ order: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", height: 43, minHeight: 43, padding: "0 13px", whiteSpace: "nowrap" }}>+ Post a Product</Link>
            <AccountMenu />
          </div>
        </div>
      </header>

      <main className="apparel-page">
        <section className="apparel-hero">
          <div className="apparel-hero-copy">
            <span className="apparel-eyebrow"><span /> MORE THAN SNEAKERS</span>
            <h1>ESSENTIALS</h1>
            <p>Explore sportswear, everyday essentials, bags, and accessories — all in one place.</p>
            <div className="apparel-hero-actions">
              <a className="apparel-primary-link" href="#categories">Explore Categories <span>↓</span></a>
            </div>
          </div>
          <div className="apparel-hero-image" role="img" aria-label="Athletic clothing and lifestyle fashion" />
          <div className="apparel-coming-soon" aria-label="Essentials coming soon">COMING SOON</div>
        </section>

        <section className="apparel-intro" id="categories">
          <div>
            <span className="apparel-kicker">CURATED FOR YOUR EVERYDAY</span>
            <h2>Find your kind of gear.</h2>
          </div>
          <p>From training days to everyday fits, discover more essentials from the SOLE MARKET PH community.</p>
        </section>

        <section aria-label="Search essentials categories" style={{ margin: "0 0 22px" }}>
          <div style={{ position: "relative", display: "flex", alignItems: "center", margin: "0 0 12px", width: "100%" }}>
            <label htmlFor="essentials-search" style={{ position: "absolute", width: 1, height: 1, padding: 0, margin: -1, overflow: "hidden", clip: "rect(0, 0, 0, 0)", whiteSpace: "nowrap", border: 0 }}>Search essentials categories</label>
            <input
              id="essentials-search"
              type="search"
              value={essentialsSearch}
              onChange={(event) => setEssentialsSearch(event.target.value)}
              placeholder="Search stores, pages, or locations..."
              style={{ width: "100%", height: 52, boxSizing: "border-box", border: "1px solid #cbd5e1", borderRadius: 14, padding: "0 62px 0 15px", background: "#fff", color: "#111827", fontSize: 14, outlineOffset: 2 }}
            />
            <button
              type="button"
              aria-label={isVoiceSearching ? "Stop voice search" : "Search by voice"}
              title={isVoiceSearching ? "Listening — tap to stop" : "Search by voice"}
              onClick={() => {
                const speechWindow = window as EssentialsVoiceWindow;
                const SpeechRecognitionApi = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
                if (!SpeechRecognitionApi) {
                  setVoiceStatus("Voice search is unavailable in this browser. Open this page in Chrome and allow microphone access, or type your search.");
                  return;
                }
                if (isVoiceSearching) {
                  voiceRecognitionRef.current?.stop();
                  return;
                }
                try {
                  const recognition = new SpeechRecognitionApi();
                  voiceRecognitionRef.current = recognition;
                  recognition.lang = "en-US";
                  recognition.interimResults = true;
                  recognition.maxAlternatives = 1;
                  recognition.onstart = () => {
                    setIsVoiceSearching(true);
                    setVoiceStatus("Listening… say a category, item, or type of gear.");
                  };
                  recognition.onend = () => {
                    setIsVoiceSearching(false);
                    voiceRecognitionRef.current = null;
                  };
                  recognition.onresult = (event: EssentialsVoiceEvent) => {
                    const results = event.results;
                    const lastResult = results?.[results.length - 1];
                    const transcript = lastResult?.[0]?.transcript?.trim();
                    if (transcript) {
                      setEssentialsSearch(transcript);
                      setVoiceStatus("Searching for: " + transcript);
                    }
                  };
                  recognition.onerror = (event: Event & { error?: string }) => {
                    setIsVoiceSearching(false);
                    voiceRecognitionRef.current = null;
                    setVoiceStatus(event.error === "not-allowed" || event.error === "service-not-allowed"
                      ? "Microphone access is blocked. Allow microphone permission in your browser settings, then try again."
                      : event.error === "no-speech"
                        ? "No speech detected. Tap the mic and try speaking again."
                        : event.error === "network"
                          ? "Voice service connection failed. Check your internet connection and try again."
                          : "Voice search couldn't start. Open this page in Chrome, allow microphone access, or type your search.");
                  };
                  recognition.start();
                } catch {
                  setIsVoiceSearching(false);
                  voiceRecognitionRef.current = null;
                  setVoiceStatus("Couldn't start the microphone. Please allow microphone access and try again.");
                }
              }}
              style={{ position: "absolute", right: 7, top: 7, width: 38, height: 38, display: "grid", placeItems: "center", border: 0, borderLeft: "1px solid #e2e8f0", paddingLeft: 8, background: isVoiceSearching ? "rgba(239,68,68,.10)" : "transparent", color: isVoiceSearching ? "#ef4444" : "#1877F2", cursor: "pointer", borderRadius: 10, animation: isVoiceSearching ? "essentialsMicPulse 1s ease-in-out infinite" : "none" }}
            >
              <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="9" y="2" width="6" height="12" rx="3" />
                <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8" />
              </svg>
            </button>
            {isVoiceSearching && <style>{'@keyframes essentialsMicPulse { 0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(239,68,68,.35); } 50% { transform: scale(1.12); box-shadow: 0 0 0 7px rgba(239,68,68,0); } }'}</style>}
          </div>
          <p aria-live="polite" style={{ margin: "7px 2px 10px", color: "#64748b", fontSize: 11 }}>{voiceStatus}</p>
          <p style={{ margin: "0 2px", color: "#64748b", fontSize: 12 }}>{filteredCategories.length} {filteredCategories.length === 1 ? "Category Found" : "Categories Found"}</p>
        </section>

        <section className="apparel-category-grid" aria-label="Essentials categories">
          {filteredCategories.map((category) => (
            <article className="apparel-category-card" key={category.title}>
              <div className="apparel-category-image" style={{ backgroundImage: `url("${category.image}")` }}>
                <span className="apparel-category-number">{category.tag}</span>
                <span className="apparel-category-arrow" aria-hidden="true">↗</span>
              </div>
              <div className="apparel-category-details">
                <div>
                  <h3>{category.title}</h3>
                  <p>{category.subtitle}</p>
                </div>
              </div>
            </article>
          ))}
        </section>

      </main>

      <footer className="site-footer apparel-site-footer">
        <div className="apparel-footer-inner">
          <div className="apparel-footer-legal">
            <strong>© {new Date().getFullYear()} SOLE MARKET PH. All Rights Reserved.</strong>
            <p>Platform operated by SOLE MARKET PH.</p>
            <p>SOLE MARKET PH is an independent marketplace and is not affiliated with, endorsed by, or officially connected to any shoe brand, manufacturer, or trademark owner.</p>
            <p>All product names, logos, and trademarks are the property of their respective owners.</p>
          </div>
          <nav className="apparel-footer-links" aria-label="Legal and support links">
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/community-guidelines">Community Guidelines</Link>
            <Link href="/support">Support</Link>
            <Link href="/account-deletion">Account Deletion</Link>
          </nav>
        </div>
      </footer>

      <style jsx>{`
        .apparel-site-footer {
          margin-top:0;
          display:block;
          width:100%;
          box-sizing:border-box;
          background:#FFFFFF;
          border-top:1px solid #E5E7EB;
          padding:22px 22px 20px;
        }
        .apparel-footer-inner {
          width:100%;
          max-width:1180px;
          margin:0 auto;
          padding:0;
          display:flex;
          flex-direction:column;
          align-items:flex-start;
          justify-content:flex-start;
          gap:9px;
          color:#475569;
          font-size:14px;
        }
        .apparel-footer-legal {
          width:100%;
          max-width:1000px;
          color:#475569;
          font-size:clamp(12px,1.25vw,14px);
          line-height:1.5;
          text-align:left;
        }
        .apparel-footer-legal strong {
          display:block;
          margin:0 0 12px;
          color:#111827;
          font-size:clamp(16px,1.8vw,21px);
          line-height:1.3;
          font-weight:800;
          letter-spacing:-.2px;
        }
        .apparel-footer-legal p {
          margin:0 0 14px;
          color:#475569;
          font-size:clamp(12px,1.25vw,14px);
          line-height:1.5;
          text-align:left;
        }
        .apparel-footer-links {
          display:flex;
          flex-wrap:wrap;
          justify-content:flex-start;
          align-items:center;
          gap:4px 15px;
          padding-top:3px;
        }
        .apparel-footer-links a {
          color:#174EA6;
          font-size:11px;
          font-weight:800;
          text-decoration:underline;
          text-underline-offset:4px;
          min-height:25px;
        }
        .apparel-footer-links a:hover { color:#0B367A; }
        @media(max-width:640px) {
          .apparel-site-footer { padding:19px 16px 18px; }
          .apparel-footer-inner { gap:8px; }
          .apparel-footer-legal { font-size:11px; line-height:1.48; }
          .apparel-footer-legal strong { font-size:16px; line-height:1.3; margin-bottom:12px; }
          .apparel-footer-legal p { font-size:11px; line-height:1.48; margin-bottom:12px; }
          .apparel-footer-links { gap:3px 12px; padding-top:3px; }
          .apparel-footer-links a { font-size:10px; min-height:24px; }
        }
        .brand-mark-image { display:block; width:34px; height:34px; object-fit:contain; border-radius:8px; }
        .apparel-page { max-width:1220px; margin:0 auto; padding:30px 26px 76px; }
        .apparel-hero { min-height:390px; position:relative; display:flex; align-items:center; overflow:hidden; padding:56px 58px; border-radius:24px; color:#fff; background:#08111f; isolation:isolate; }
        .apparel-hero:before { content:""; position:absolute; z-index:-1; inset:0; background:linear-gradient(90deg,rgba(3,9,19,.98) 0%,rgba(3,9,19,.88) 42%,rgba(3,9,19,.12) 100%); }
        .apparel-hero-image { position:absolute; z-index:-2; inset:0 0 0 35%; background-image:url("https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1600&q=90"); background-size:cover; background-position:center 38%; }
        .apparel-coming-soon { position:absolute; z-index:4; left:50%; bottom:18px; transform:translateX(-50%); display:inline-flex; align-items:center; justify-content:center; width:max-content; min-width:190px; padding:12px 28px; box-sizing:border-box; border:0; border-radius:999px; background:#dc2626; color:#fff; font-size:12px; font-weight:900; letter-spacing:1.2px; line-height:1; white-space:nowrap; box-shadow:0 5px 16px rgba(0,0,0,.22); }
        .apparel-hero-copy { max-width:600px; }
        .apparel-eyebrow { display:inline-flex; align-items:center; gap:9px; color:#c9d8ef; font-size:10px; font-weight:900; letter-spacing:1.8px; }
        .apparel-eyebrow span { width:8px; height:8px; border-radius:50%; background:#1688ff; box-shadow:0 0 15px #1688ff; }
        .apparel-hero h1 { margin:22px 0 14px; color:#fff; font-size:clamp(42px,6vw,72px); line-height:.98; letter-spacing:-3px; font-weight:900; }
        .apparel-hero h1 em { color:#268cff; font-style:normal; }
        .apparel-hero-copy p { max-width:460px; margin:0; color:#d2dbea; font-size:15px; line-height:1.7; }
        .apparel-hero-actions { display:flex; align-items:center; gap:22px; margin-top:28px; flex-wrap:wrap; }
        .apparel-primary-link { display:inline-flex; align-items:center; gap:12px; padding:13px 17px; border-radius:10px; background:#075ce5; color:#fff; font-size:12px; font-weight:850; }
        .apparel-secondary-link { color:#e1eaf7; font-size:12px; font-weight:800; }
        .apparel-hero-index { position:absolute; right:28px; bottom:24px; color:#fff9; font-size:10px; font-weight:900; letter-spacing:2px; }
        .apparel-intro { display:flex; align-items:end; justify-content:space-between; gap:24px; margin:46px 0 22px; }
        .apparel-kicker { color:#075ce5; font-size:10px; font-weight:900; letter-spacing:1.5px; }
        .apparel-intro h2 { margin:8px 0 0; color:var(--ink); font-size:30px; letter-spacing:-1.1px; }
        .apparel-intro > p { max-width:390px; margin:0 0 3px; color:var(--muted); font-size:13px; line-height:1.65; }
        .apparel-category-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:18px; }
        .apparel-category-card { overflow:hidden; border:1px solid var(--line); border-radius:16px; background:#fff; transition:transform .2s ease,box-shadow .2s ease; }
        .apparel-category-card:hover { transform:translateY(-3px); box-shadow:0 14px 34px #0b1b3215; }
        .apparel-category-image { position:relative; height:210px; background-size:cover; background-position:center; }
        .apparel-category-image:after { content:""; position:absolute; inset:45% 0 0; background:linear-gradient(transparent,rgba(4,12,24,.38)); }
        .apparel-category-number { position:absolute; z-index:1; top:13px; left:14px; padding:6px 9px; border:1px solid #ffffff70; border-radius:7px; background:#07101b66; color:#fff; font-size:10px; font-weight:900; }
        .apparel-category-arrow { position:absolute; z-index:1; right:14px; bottom:12px; display:grid; width:32px; height:32px; place-items:center; border-radius:50%; background:#fff; color:#075ce5; font-size:18px; }
        .apparel-category-details { display:flex; align-items:center; justify-content:space-between; padding:16px 17px 18px; }
        .apparel-category-details h3 { margin:0 0 5px; color:#172235; font-size:16px; font-weight:850; letter-spacing:-.25px; }
        .apparel-category-details p { margin:0; color:#738095; font-size:11px; }
        @media(max-width:760px) {
          .apparel-page { padding:18px 15px 50px; }
          .apparel-hero { min-height:390px; padding:34px 25px; border-radius:18px; }
          .apparel-hero-image { left:18%; background-position:58% center; }
          .apparel-coming-soon { bottom:18px; min-width:178px; padding:11px 24px; font-size:11px; }
          .apparel-hero:before { background:linear-gradient(90deg,rgba(3,9,19,.96),rgba(3,9,19,.76) 62%,rgba(3,9,19,.28)); }
          .apparel-hero h1 { font-size:clamp(42px,10vw,60px); letter-spacing:-2px; }
          .apparel-hero-copy p { max-width:340px; font-size:13px; }
          .apparel-intro { display:block; margin:32px 0 18px; }
          .apparel-intro h2 { font-size:25px; }
          .apparel-intro > p { margin-top:9px; }
          .apparel-category-grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:11px; }
          .apparel-category-image { height:155px; }
          .apparel-category-details { padding:12px; }
          .apparel-category-details h3 { font-size:13px; }
          .apparel-category-details p { font-size:10px; }
        }
        @media(max-width:380px) {
          .apparel-category-grid { grid-template-columns:1fr; }
          .apparel-category-image { height:190px; }
        }
      `}</style>
    </>
  );
}
