"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { trackMarketplaceEvent } from "@/lib/analytics";
import { fetchPHCityMunicipalities, normalizeLocationName } from "@/lib/philippine-locations";

type Announcement = { id: string; title: string; body: string; url: string; created_at: string };

const PH_PROVINCES = [
  "Abra", "Agusan del Norte", "Agusan del Sur", "Aklan", "Albay", "Antique", "Apayao", "Aurora",
  "Basilan", "Bataan", "Batanes", "Batangas", "Benguet", "Biliran", "Bohol", "Bukidnon",
  "Bulacan", "Cagayan", "Camarines Norte", "Camarines Sur", "Camiguin", "Capiz", "Catanduanes",
  "Cavite", "Cebu", "Cotabato", "Davao de Oro", "Davao del Norte", "Davao del Sur",
  "Davao Occidental", "Davao Oriental", "Dinagat Islands", "Eastern Samar", "Guimaras",
  "Ifugao", "Ilocos Norte", "Ilocos Sur", "Iloilo", "Isabela", "Kalinga", "La Union",
  "Laguna", "Lanao del Norte", "Lanao del Sur", "Leyte", "Maguindanao del Norte",
  "Maguindanao del Sur", "Marinduque", "Masbate", "Misamis Occidental", "Misamis Oriental",
  "Mountain Province", "Negros Occidental", "Negros Oriental", "Northern Samar", "Nueva Ecija",
  "Nueva Vizcaya", "Occidental Mindoro", "Oriental Mindoro", "Palawan", "Pampanga",
  "Pangasinan", "Quezon", "Quirino", "Rizal", "Romblon", "Samar", "Sarangani", "Siquijor",
  "Sorsogon", "South Cotabato", "Southern Leyte", "Sultan Kudarat", "Sulu", "Surigao del Norte",
  "Surigao del Sur", "Tarlac", "Tawi-Tawi", "Zambales", "Zamboanga del Norte",
  "Zamboanga del Sur", "Zamboanga Sibugay", "Metro Manila"
] as const;

type Product = {
  id: string;
  seller_id: string;
  title: string;
  brand: string | null;
  category: string | null;
  size: string | null;
  price: number;
  description: string | null;
  image_url: string | null;
  messenger_url: string | null;
  courier_options?: string[] | null;
  shoe_condition?: string | null;
  selling_tags?: string[] | null;
  seller_name: string | null;
  seller_account_name?: string | null;
  seller_avatar_url?: string | null;
  seller_video_call_open?: boolean;
  seller_vouch_verification_open?: boolean;
  created_at?: string;
  product_images?: { image_url: string; sort_order: number }[];
};

export default function Home() {
  const [showAbout, setShowAbout] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [blockedSellerIds, setBlockedSellerIds] = useState<string[]>([]);
  const [sellerMemberships, setSellerMemberships] = useState<Record<string, "silver" | "gold">>({});
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [province, setProvince] = useState("All Provinces");
  const [cityMunicipality, setCityMunicipality] = useState("All Cities / Municipalities");
  const [sellerProvinceById, setSellerProvinceById] = useState<Record<string, string>>({});
  const [sellerCityById, setSellerCityById] = useState<Record<string, string>>({});
  const [officialCityMunicipalities, setOfficialCityMunicipalities] = useState<Array<{ name: string; province: string; region: string }>>([]);
  const provinceOptions = PH_PROVINCES as readonly string[];
  const cityMunicipalityOptions = Array.from(new Set([
    ...officialCityMunicipalities
      .filter(item => {
        if (province === "All Provinces") return true;
        if (province === "Metro Manila") return /national capital region|ncr/i.test(item.region);
        return item.province.toLocaleLowerCase() === province.toLocaleLowerCase();
      })
      .map(item => item.name),
    ...Object.entries(sellerCityById)
      .filter(([sellerId, city]) => city && (province === "All Provinces" || sellerProvinceById[sellerId]?.toLocaleLowerCase() === province.toLocaleLowerCase()))
      .map(([, city]) => city)
  ])).sort((a, b) => a.localeCompare(b));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [sort, setSort] = useState("newest");
  const [heroSlide, setHeroSlide] = useState(0);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const heroImages = [
    "https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=1600&q=85",
    "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1600&q=85",
    "https://images.unsplash.com/photo-1495555961986-6d4c1ecb7be3?auto=format&fit=crop&w=1600&q=85",
    "https://images.unsplash.com/photo-1523398002811-999ca8dec234?auto=format&fit=crop&w=1600&q=85",
    "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1600&q=85"
  ];

  useEffect(() => {
    let active = true;
    const loadOfficialCityMunicipalities = async () => {
      try {
        const locations = await fetchPHCityMunicipalities();
        if (active) setOfficialCityMunicipalities(locations);
      } catch (error) {
        console.warn("Official city/municipality list unavailable; using saved seller locations.", error);
      }
    };
    void loadOfficialCityMunicipalities();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const loadAuth = async () => {
      if (!supabase) return;
      const { data } = await supabase.auth.getUser();
      if (active) setIsLoggedIn(!!data.user);
    };
    void loadAuth();
    const { data: authListener } = supabase?.auth.onAuthStateChange((_event, session) => {
      if (active) setIsLoggedIn(!!session?.user);
    }) || { data: { subscription: null } };
    return () => { active = false; authListener?.subscription?.unsubscribe(); };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setHeroSlide(value => (value + 1) % heroImages.length), 3000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    const loadAnnouncements = async () => {
      if (!supabase) return;
      const { data, error } = await supabase
        .from("announcements")
        .select("id,title,body,url,created_at")
        .eq("published", true)
        .order("created_at", { ascending: false })
        .limit(8);
      if (!error && active) setAnnouncements((data || []) as Announcement[]);
    };
    void loadAnnouncements();
    const timer = window.setInterval(loadAnnouncements, 20000);
    const channel = supabase?.channel("marketplace-announcements")
      .on("postgres_changes", { event: "*", schema: "public", table: "announcements" }, loadAnnouncements)
      .subscribe();
    return () => {
      active = false;
      window.clearInterval(timer);
      if (channel) void supabase?.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    void trackMarketplaceEvent({ eventType: "page_view", pagePath: "/" });
  }, []);

  useEffect(() => {
    if (query.trim().length < 2) return;
    const timer = window.setTimeout(() => {
      void trackMarketplaceEvent({ eventType: "search", pagePath: "/", searchTerm: query.trim() });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) {
        setLoadError("Marketplace data is temporarily unavailable. Please try again later.");
        setLoading(false);
        return;
      }
      try {
        // Load listings with gallery images first. If the optional embedded
        // relationship is unavailable (for example, a PostgREST schema-cache
        // issue), fall back to the core products query so the marketplace
        // remains usable with each product's primary image_url.
        let { data, error: productsError } = await supabase
          .from("products")
          .select("*, product_images(image_url, sort_order)")
          .eq("status", "approved")
          .eq("listing_type", "on_hand")
          .order("created_at", { ascending: false });

        if (productsError) {
          console.warn("Marketplace gallery query failed; retrying without embedded product images:", productsError);
          const fallback = await supabase
            .from("products")
            .select("*")
            .eq("status", "approved")
            .eq("listing_type", "on_hand")
            .order("created_at", { ascending: false });
          data = fallback.data;
          productsError = fallback.error;
        }
        if (productsError) throw productsError;
        if (!active) return;
        const avatarSellerIds = Array.from(new Set((data || []).map((row: any) => row.seller_id).filter(Boolean)));
        let avatarMap: Record<string, string> = {};
        let messengerMap: Record<string, string> = {};
        let videoCallMap: Record<string, boolean> = {};
        let vouchMap: Record<string, boolean> = {};
        if (avatarSellerIds.length > 0) {
          const { data: avatarRows, error: avatarError } = await supabase.rpc("public_seller_avatars", { p_seller_ids: avatarSellerIds });
          if (!avatarError) {
            avatarMap = Object.fromEntries((avatarRows || []).filter((row: any) => row.avatar_url).map((row: any) => [row.seller_id, row.avatar_url]));
            videoCallMap = Object.fromEntries((avatarRows || []).map((row: any) => [row.seller_id, row.video_call_open === true]));
            vouchMap = Object.fromEntries((avatarRows || []).map((row: any) => [row.seller_id, row.vouch_verification_open === true]));
            messengerMap = Object.fromEntries(
              (avatarRows || [])
                .filter((row: any) => typeof row.messenger_url === "string" && row.messenger_url.trim())
                .map((row: any) => [row.seller_id, row.messenger_url.trim()])
            );
          } else {
            console.warn("Public seller contact details unavailable; Message Seller buttons will remain disabled.", avatarError);
          }
        }
        if (!active) return;
        // Seller Profile is the single source of truth. Ignore any stale
        // product-level messenger_url values so every listing for one seller
        // always opens the exact link currently saved in that seller's profile.
        setProducts((data || []).map((row: any) => ({
          ...row,
          messenger_url: messengerMap[row.seller_id] || null,
          seller_avatar_url: avatarMap[row.seller_id] || null,
          seller_video_call_open: videoCallMap[row.seller_id] === true,
          seller_vouch_verification_open: vouchMap[row.seller_id] === true
        })) as Product[]);

        // Resolve seller province from the existing public seller directory.
        // Location remains profile-level data; exact addresses are never exposed.
        const { data: directoryRows, error: directoryError } = await supabase.rpc("public_seller_directory");
        if (!directoryError && active) {
          const provinceMap: Record<string, string> = {};
          const cityMap: Record<string, string> = {};
          for (const seller of directoryRows || []) {
            const rawLocation = String(seller.location || "").trim();
            const parts = rawLocation.split(",").map((part: string) => part.replace(/\\s+/g, " ").trim()).filter(Boolean);
            if (!seller.seller_id || parts.length === 0) continue;
            const provinceName = parts.length > 1 ? parts[parts.length - 1] : parts[0];
            const cityName = parts.length > 1 ? parts[parts.length - 2] : "";
            provinceMap[seller.seller_id] = provinceName;
            if (cityName) cityMap[seller.seller_id] = cityName;
          }
          setSellerProvinceById(provinceMap);
          setSellerCityById(cityMap);
        } else if (directoryError) {
          console.warn("Seller province filter unavailable; showing all listings.", directoryError);
        }

        // Read only the public tier fields for currently active memberships.
        // RLS exposes no payment details or personal seller information here.
        const sellerIds = Array.from(new Set((data || []).map((row: any) => row.seller_id).filter(Boolean)));
        if (sellerIds.length > 0) {
          const { data: membershipRows, error: membershipError } = await supabase
            .from("seller_subscriptions")
            .select("seller_id,membership_tier,status,expires_at")
            .in("seller_id", sellerIds)
            .eq("status", "active")
            .gt("expires_at", new Date().toISOString())
            .order("expires_at", { ascending: false });

          if (!membershipError && active) {
            const membershipMap: Record<string, "silver" | "gold"> = {};
            for (const row of membershipRows || []) {
              const tier = String(row.membership_tier || "").trim().toLowerCase();
              if (!membershipMap[row.seller_id] && (tier === "silver" || tier === "gold")) {
                membershipMap[row.seller_id] = tier;
              }
            }
            setSellerMemberships(membershipMap);
          } else if (membershipError) {
            console.warn("Membership styling unavailable; showing standard product cards.", membershipError);
          }
        }

        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (!authError && authData.user) {
          const { data: blocks, error: blocksError } = await supabase
            .from("user_blocks")
            .select("blocked_user_id")
            .eq("blocker_id", authData.user.id);
          if (!blocksError && active) {
            setBlockedSellerIds((blocks || []).map((row: { blocked_user_id: string }) => row.blocked_user_id));
          }
        }
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : "Unable to load marketplace listings.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);



  async function reportProduct(product: Product) {
    if (!supabase) return;
    const { data: auth } = await supabase.auth.getSession();
    const user = auth.session?.user;
    if (!user) {
      window.alert("Please log in first to report a listing.");
      window.location.href = "/login";
      return;
    }
    if (user.id === product.seller_id) {
      window.alert("You cannot report your own listing.");
      return;
    }
    const choice = window.prompt("Report reason: 1 Counterfeit/Fake, 2 Scam Seller, 3 Misleading Listing, 4 Fake Photos, 5 Wrong Details, 6 Suspicious Activity, 7 Harassment, 8 Other. Enter 1-8:");
    if (!choice) return;
    const reasons: Record<string,string> = { "1":"counterfeit","2":"scam","3":"misleading_listing","4":"fake_photos","5":"wrong_details","6":"suspicious_activity","7":"harassment","8":"other" };
    if (!reasons[choice]) { window.alert("Please choose a number from 1 to 8."); return; }
    const details = window.prompt("Please explain the issue (at least 10 characters):");
    if (!details || details.trim().length < 10) { window.alert("Please provide more details (at least 10 characters)."); return; }
    const { error } = await supabase.from("marketplace_reports").insert({
      reporter_id:user.id, product_id:product.id, seller_id:product.seller_id,
      reason:reasons[choice], details:details.trim(), status:"pending"
    });
    if (error) window.alert("Unable to submit report: " + error.message);
    else window.alert("Thank you. Your report has been submitted for admin review.");
  }

  const filtered = useMemo(() => products.filter(p => {
    const searchable = `${p.title} ${p.brand || ""} ${p.description || ""} ${p.category || ""} ${p.seller_name || ""} ${p.seller_account_name || ""}`.toLowerCase();
    const matchesText = searchable.includes(query.toLowerCase().trim());
    const matchesCategory = category === "All" || p.category === category;
    const matchesProvince = province === "All Provinces" || normalizeLocationName(sellerProvinceById[p.seller_id] || "") === normalizeLocationName(province);
    const matchesCity = cityMunicipality === "All Cities / Municipalities" || normalizeLocationName(sellerCityById[p.seller_id] || "") === normalizeLocationName(cityMunicipality);
    return matchesText && matchesCategory && matchesProvince && matchesCity && !blockedSellerIds.includes(p.seller_id);
  }).sort((a, b) => {
    if (sort === "price-low") return Number(a.price) - Number(b.price);
    if (sort === "price-high") return Number(b.price) - Number(a.price);
    return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
  }), [products, query, category, province, cityMunicipality, sellerProvinceById, sellerCityById, sort, blockedSellerIds]);

  return (
    <div className="marketplace-page">
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" href="/" aria-label="Sole Market PH home">
            <img className="brand-mark-image" src="/sole-market-logo.svg" alt="Sole Market PH logo" />
            <span>SOLE MARKET <b>PH</b></span>
          </Link>
<nav className="main-nav" aria-label="Main navigation">
            <Link className="nav-active" href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 5 5h14l2 5.5M4 10.5V20h16v-9.5M3 10.5c0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0"/></svg><span>Marketplace</span></Link>
            <Link href="/apparel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4 12 2l4 2 4 2-2 5-2-1v10H8V10l-2 1-2-5 4-2Z"/></svg><span>Essentials</span></Link>
            <Link href="/community"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 20c.4-4 2.7-6 6.5-6s6.1 2 6.5 6M15 14.5c3.5-.2 5.5 1.5 6 4.5"/></svg><span>Community</span></Link>

          </nav>
          <div className="header-actions">
            {!isLoggedIn && <Link className="login-link" href="/login">Seller Login</Link>}
            <Link className="btn" href="/seller">+ Post a Product</Link>
            <Link className="profile-link" href="/dashboard">My Profile</Link>
          </div>
        </div>
      </header>

      <main className="home-main">
        {announcements.length > 0 && (
          <Link href="/announcements" role="region" aria-label="Latest SOLE MARKET PH announcements"
            style={{ display: "block", width: "100%", minHeight: 42, margin: "0 0 6px", overflow: "hidden", border: "1px solid #991b1b", borderRadius: 10, background: "#B91C1C", color: "#FFFFFF", textDecoration: "none", boxShadow: "0 4px 12px rgba(127,29,29,.12)" }}>
            <div style={{ width: "100%", overflow: "hidden", whiteSpace: "nowrap" }}>
              <div className="announcement-track" style={{ display: "inline-flex", alignItems: "center", width: "max-content", gap: 24, padding: "12px 18px", color: "#FFFFFF", background: "#B91C1C", fontSize: 12, fontWeight: 800, letterSpacing: ".4px", whiteSpace: "nowrap", animation: "announcement-scroll 30s linear infinite" }}>
                {[...announcements, ...announcements].map((item, index) => (
                  <span key={item.id + "-" + index} style={{ display: "inline-flex", alignItems: "center", gap: 9, color: "#FFFFFF" }}>
                    <strong style={{ color: "#FFFFFF", fontWeight: 950 }}>{item.title}</strong>{item.body ? <span style={{ color: "#FFFFFF", opacity: 1, fontWeight: 650 }}> — {item.body}</span> : null}<span aria-hidden="true" style={{ color: "#FECACA" }}>✦</span>
                  </span>
                ))}
              </div>
            </div>
          </Link>
        )}
        <section className="hero hero-modern hero-slideshow">
          <div className="hero-slides" aria-hidden="true">
            {heroImages.map((image, index) => (
              <div key={image} className={"hero-slide " + (heroSlide === index ? "hero-slide-active" : "")} style={{ backgroundImage: "url(" + image + ")" }} />
            ))}
          </div>
          <div className="hero-shade" aria-hidden="true" />
          <div className="hero-copy">
            <span className="eyebrow"><span className="eyebrow-dot" /> THE PHILIPPINES’ SNEAKER MARKETPLACE</span>
            <h1>Find your next<br /><span>favorite pair.</span></h1>
            <p>Discover shoes from sellers around the Philippines. Compare prices, check available sizes, and connect directly with sellers.</p>
            <div className="hero-shopping-actions"><a className="hero-shop-button" href="#listings">Explore On-Hand Listings <span>↓</span></a><Link className="hero-sell-link" href="/seller">Start selling <span>↗</span></Link></div>
            <div className="hero-feature-strip" aria-label="Why shop with SOLE MARKET PH">
              <article className="hero-feature">
                <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 5 53 13v17c0 14-8.5 24.5-21 31C19.5 54.5 11 44 11 30V13L32 5Z"/><path d="m21 31 8 8 16-18"/></svg>
                <h2>Original Items Only</h2>
                <p>Only original items are allowed. Counterfeit and replica products are not permitted.</p>
              </article>
              <article className="hero-feature">
                <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="25" cy="19" r="10"/><circle cx="46" cy="23" r="7"/><path d="M5 55c1-13 8-20 20-20s19 7 20 20M42 38c9 0 15 6 17 15"/></svg>
                <h2>Community Driven</h2>
                <p>Built for the Filipino sneaker community.</p>
              </article>
              <article className="hero-feature">
                <svg viewBox="0 0 64 64" aria-hidden="true"><path d="m36 3-25 34h18l-2 24 26-37H34l2-21Z"/></svg>
                <h2>Simple &amp; Direct</h2>
                <p>Contact sellers easily via Messenger.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="listings-section" id="listings">
          <div className="section-heading">
            <div>
              <span className="section-kicker">DISCOVER • COMPARE • CONNECT</span>
              <h2>Find your next pair</h2>
              <p>Browse fresh On-Hand finds from sellers across the Philippines.</p>
            </div>
          </div>

          <div className="search-panel marketplace-search-panel">
            <div className="searchrow searchrow-modern marketplace-search-input">
              <span className="search-icon" aria-hidden="true">⌕</span>
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search shoes, brands, or sellers..."
                aria-label="Search shoes, brands, models, or sellers"
              />
              {query && <button className="clear-search" type="button" onClick={() => setQuery("")} aria-label="Clear search">×</button>}
            </div>

            <div className="marketplace-filter-line marketplace-category-line">
              <select id="marketplace-category" aria-label="Category" className="marketplace-filter-select" value={category} onChange={e => setCategory(e.target.value)}>
                <option value="All">All Categories</option>
                <option>Basketball Shoes</option><option>Casual Shoes</option><option>Running Shoes</option><option>Lifestyle Shoes</option><option>Training Shoes</option><option>Walking Shoes</option><option>Skateboarding Shoes</option><option>Slides &amp; Sandals</option><option>Formal Shoes</option><option>Others</option>
              </select>
            </div>

            <section className="marketplace-location-panel" aria-label="Location filters">
              <div className="marketplace-location-fields">
                <label className="marketplace-location-field">
                  <span>Province</span>
                  <select className="marketplace-filter-select" aria-label="Province" value={province} onChange={e => { setProvince(e.target.value); setCityMunicipality("All Cities / Municipalities"); }}>
                    <option>All Provinces</option>{provinceOptions.map(name => <option key={name} value={name}>{name}</option>)}
                  </select>
                </label>
                <label className="marketplace-location-field">
                  <span>City / Municipality</span>
                  <select className="marketplace-filter-select" aria-label="City or Municipality" value={cityMunicipality} onChange={e => setCityMunicipality(e.target.value)}>
                    <option>All Cities</option>{cityMunicipalityOptions.map(name => <option key={name} value={name}>{name}</option>)}
                  </select>
                </label>
              </div>
            </section>

            <div className="marketplace-filter-line marketplace-sort-line">
              <select id="sort-listings" aria-label="Sort listings" className="marketplace-filter-select" value={sort} onChange={e => setSort(e.target.value)}>
                <option value="newest">Newest First</option><option value="price-low">Price: Low to High</option><option value="price-high">Price: High to Low</option>
              </select>
            </div>

            <div className="marketplace-filter-footer">
              <span className="listing-count">{filtered.length} {filtered.length === 1 ? "Product Found" : "Products Found"}</span>
            </div>
          </div>

          <div className="listing-type-switch" aria-label="Listing availability">
            <div className="listing-type-active" aria-current="page">
              <span className="listing-type-dot" />
              ON HAND
              <span className="listing-type-subtitle">Available now</span>
            </div>
            <div className="listing-type-coming" aria-disabled="true">
              <svg className="listing-lock-icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ width: 18, height: 18, minWidth: 18, maxWidth: 18, flex: "0 0 18px", display: "block" }}><rect x="5" y="10" width="14" height="11" rx="2" fill="currentColor"/><path d="M8 10V7a4 4 0 1 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/><circle cx="12" cy="15" r="1.2" fill="#fff"/></svg>
              <span>PRE-ORDER</span>
              <span className="coming-soon-tag">COMING SOON</span>
            </div>
          </div>

          {loading ? <div className="empty-state"><div className="loading-dot" /><p>Loading listings...</p></div> : loadError ? (
            <div className="empty-state" role="alert">
              <div className="empty-icon">⚠️</div>
              <h3>Marketplace temporarily unavailable</h3>
              <p>{loadError}</p>
              <button className="btn" type="button" onClick={() => window.location.reload()}>Try Again</button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty-state"><div className="empty-icon">👟</div><h3>{query ? "No shoes found" : "No On Hand listings yet"}</h3><p>{query ? "Try another shoe name, brand, or keyword." : "New seller listings appear here as On Hand after marketplace review."}</p>{query && <button className="btn" onClick={() => setQuery("")}>Clear Search</button>}</div>
          ) : (
            <div className="product-grid">
              {filtered.map(p => (
                <article className={`product-card${sellerMemberships[p.seller_id] ? ` product-card-membership-${sellerMemberships[p.seller_id]}` : ""}`} key={p.id}>
                  <span className="approved-pill">✓ On Hand</span>
                  <div className="product-top-row">
                    <div className="product-photo-wrap">
                      {(() => {
                        const sortedPhotos = [...(p.product_images || [])].sort((a,b) => a.sort_order - b.sort_order);
                        const primaryPhoto = sortedPhotos[0]?.image_url || p.image_url;
                        return primaryPhoto ? (
                          <>
                            <img className="product-photo" src={primaryPhoto} alt={p.title} />
                            {sortedPhotos.length > 1 && <span className="product-photo-count">+{sortedPhotos.length - 1} more photos</span>}
                          </>
                        ) : <div className="product-photo-placeholder">👟</div>;
                      })()}
                    </div>
                    <div className="product-primary-details">
                    <p className="product-brand">{p.brand || p.category || "SHOES"}</p>
                    <h3 onClick={() => void trackMarketplaceEvent({ eventType: "product_view", productId: p.id, pagePath: "/" })}>{p.title}</h3>
                    {(p.shoe_condition || (p.selling_tags && p.selling_tags.length > 0)) && (
                      <div className="product-condition-tags" aria-label="Shoe condition and selling tags">
                        {p.shoe_condition && <span className="product-condition-badge">{p.shoe_condition}</span>}
                        {(p.selling_tags || []).slice(0, 2).map(tag => <span className="product-selling-tag" key={tag}>{tag}</span>)}
                      </div>
                    )}
                    {p.size && <p className="product-size product-size-pill">Size Available: {p.size}</p>}
                    </div>
                  </div>
                  <div className="product-secondary-details">
                    <div className="product-bottom product-bottom-compact">
                      <div><span className="price-label">PRICE</span><p className="product-price">₱{Number(p.price).toLocaleString("en-PH")}</p></div>
                      <div className="seller-identity"><div className="seller-identity-main">{p.seller_avatar_url ? <img className="seller-avatar-mini" src={p.seller_avatar_url} alt="" loading="lazy" /> : <span className="seller-avatar-mini seller-avatar-fallback">{(p.seller_name || "S").trim().slice(0,1).toUpperCase()}</span>}<div className="seller-identity-text"><span className="seller-profile-name">{p.seller_name || "Marketplace seller"}</span></div></div></div>
                    </div>
                    {(p.seller_video_call_open || p.seller_vouch_verification_open) && <div className="seller-transaction-badges" aria-label="Seller-declared transaction preferences">
                      {p.seller_video_call_open && <span className="seller-transaction-badge"><span className="seller-transaction-label">Video call:</span><span className="seller-transaction-check" aria-label="Available">✓</span></span>}
                      {p.seller_vouch_verification_open && <span className="seller-transaction-badge"><span className="seller-transaction-label">Vouch:</span><span className="seller-transaction-check" aria-label="Available">✓</span></span>}
                    </div>}
                    {p.courier_options && p.courier_options.length > 0 && (
                      <div className="listing-couriers courier-panel-approved-blue">
                        <div className="listing-couriers-heading">AVAILABLE COURIER</div>
                        <div className="listing-courier-chips">
                          {p.courier_options.map(courier => <span className="listing-courier-chip" key={courier}>{courier}</span>)}
                        </div>
                      </div>
                    )}
                    
                    {p.messenger_url && (
                      <a className="message-seller-btn message-seller-btn-messenger" href={p.messenger_url} target="_blank" rel="noopener noreferrer">
                          <svg className="messenger-logo" viewBox="0 0 32 32" aria-hidden="true">
                            <path fill="currentColor" d="M16 2.5C8.1 2.5 2 8.2 2 15.5c0 4 1.8 7.4 4.8 9.7v4.3l4.4-2.4c1.5.4 3.1.7 4.8.7 7.9 0 14-5.7 14-13S23.9 2.5 16 2.5Z"/>
                            <path fill="#075CE5" d="m8.2 19.2 6.2-6.6 3.7 3 5.7-3-6.2 6.6-3.7-3z"/>
                          </svg>
                          <span>Message Seller</span><span className="message-arrow">↗</span>
                    </a>
                    )}
                    {!p.messenger_url && <span className="message-seller-btn" aria-disabled="true" style={{opacity:.65,cursor:"default"}}>Seller contact unavailable</span>}
                    {sellerMemberships[p.seller_id] === "silver" ? (
                      <Link className="message-seller-btn message-seller-btn-messenger seller-stock-action" href={`/seller-stock/${p.seller_id}`}>
                        <span>View Seller's Stock</span><span className="message-arrow">→</span>
                      </Link>
                    ) : (
                      <div className="message-seller-btn message-seller-btn-messenger seller-stock-action seller-stock-action-disabled" aria-disabled="true" aria-label="View Seller's Stock. Active Silver membership required." title="Active Silver membership required">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
                        <span>View Seller's Stock</span>
                      </div>
                    )}
                    <div style={{display:"flex",justifyContent:"center",gap:14,flexWrap:"wrap"}}>
                      <button type="button" className="report-listing-btn" onClick={() => void reportProduct(p)}>Report Listing</button>
                    </div>
                    </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>


<style jsx>{`
  .location-filter-group {
    display:flex;
    align-items:center;
    gap:10px;
    min-width:0;
    padding:7px 10px;
    border:1px solid var(--line);
    border-radius:11px;
    background:rgba(255,255,255,.72);
  }
  .location-filter-title {
    display:inline-flex;
    align-items:center;
    gap:6px;
    flex:0 0 auto;
    padding-right:10px;
    border-right:1px solid var(--line);
    color:var(--ink);
    font-size:11px;
    font-weight:850;
    white-space:nowrap;
  }
  .location-select-label { display:block; min-width:0; }
  .location-select-label select {
    display:block;
    width:100%;
    min-width:140px;
    max-width:210px;
    padding:9px 26px 9px 10px;
    border:1px solid var(--line);
    border-radius:9px;
    background:var(--surface,#fff);
    color:var(--ink);
    font-size:12px;
  }
  .sr-only {
    position:absolute; width:1px; height:1px; padding:0; margin:-1px;
    overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0;
  }
  @media(max-width:640px) {
    .filter-row { gap:9px; }
    .location-filter-group {
      display:grid;
      grid-template-columns:1fr 1fr;
      gap:8px;
      width:100%;
      box-sizing:border-box;
      padding:9px;
    }
    .location-filter-title {
      grid-column:1 / -1;
      padding:0 0 7px;
      border-right:0;
      border-bottom:1px solid var(--line);
      font-size:12px;
    }
    .location-select-label select {
      min-width:0;
      max-width:none;
      width:100%;
      box-sizing:border-box;
      padding:10px 24px 10px 9px;
      font-size:11px;
    }
  }
  /* Reuse the exact Message Seller button system for consistent card actions. */
  .seller-transaction-badges{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:8px 0 2px}
  .seller-transaction-badge{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:25px;padding:4px 8px;border:1px solid #86d7a4;border-radius:999px;background:#f0fdf4;color:#166534;font-size:10px;font-weight:850;line-height:1.1;letter-spacing:.1px}
  .seller-transaction-badge span{font-size:12px;font-weight:950}
  @media(max-width:640px){.seller-transaction-badges{gap:5px;margin:7px 0 1px}.seller-transaction-badge{font-size:9px;min-height:23px;padding:4px 7px}}
  .seller-stock-action { width:100%; box-sizing:border-box; text-decoration:none; }
  .seller-stock-action-disabled { display:flex; align-items:center; justify-content:center; cursor:not-allowed; opacity:.78; }
  .seller-stock-action-disabled svg { width:20px; height:20px; flex:0 0 20px; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }
  @media(max-width:640px) { .seller-stock-action-disabled svg { width:18px; height:18px; flex-basis:18px; } }
  .home-main { padding-top: 8px !important; }
  .announcement-marquee { display:flex; align-items:center; width:100%; min-height:42px; margin:0 0 8px; overflow:hidden; border:1px solid #991b1b; border-radius:10px; background:linear-gradient(90deg,#b91c1c,#991b1b 48%,#b91c1c); box-shadow:0 4px 12px rgba(127,29,29,.12); color:#fff; }
  .announcement-track-wrap { min-width:0; flex:1; overflow:hidden; }
  .announcement-track { display:flex; align-items:center; width:max-content; gap:24px; padding-left:18px; animation:announcement-scroll 34s linear infinite; color:#fff; font-size:11px; font-weight:850; letter-spacing:.45px; white-space:nowrap; }
  .announcement-message { display:inline-flex; align-items:center; gap:10px; }
  .announcement-message strong { color:#fff; font-weight:950; }
  .announcement-body { color:#fee2e2; font-weight:650; }
  .announcement-track i { color:#fecaca; font-size:14px; font-style:normal; }
  .announcement-marquee:hover .announcement-track { animation-play-state:paused; }
  @keyframes announcement-scroll { from { transform:translateX(0); } to { transform:translateX(-50%); } }
  @media(prefers-reduced-motion:reduce) { .announcement-track { animation:none; } }
  @media(max-width:640px) { .home-main { padding-top: 5px !important; } .announcement-marquee { min-height:38px; margin-bottom:6px; border-radius:9px; } .announcement-track { gap:17px; padding-left:13px; font-size:9px; letter-spacing:.25px; animation-duration:29s; } .announcement-message { gap:7px; } }
  .brand-mark-image { display:block; flex:0 0 auto; width:34px; height:34px; object-fit:contain; border-radius:8px; }
  .brand-mark-image { display:block; flex:0 0 auto; width:34px; height:34px; object-fit:contain; border-radius:8px; }
  .footer-brand .brand-mark-image { width:27px; height:27px; }
  .report-listing-btn { display:block; margin:9px auto 0; padding:5px 8px; border:0; background:transparent; color:#64748b; font-size:11px; text-decoration:underline; cursor:pointer; }
  .hero-feature-strip { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); width:min(100%,900px); margin-top:36px; padding:8px 0; }
  .hero-feature { display:flex; min-width:0; flex-direction:column; align-items:center; justify-content:flex-start; padding:0 22px; text-align:center; }
  .hero-feature + .hero-feature { border-left:1px solid rgba(36,145,255,.42); }
  .hero-feature svg { width:64px; height:64px; margin:0 0 15px; fill:none; stroke:#1599ff; stroke-width:3.2; stroke-linecap:round; stroke-linejoin:round; filter:drop-shadow(0 0 9px rgba(0,130,255,.18)); }
  .hero-feature h2 { margin:0 0 10px; color:#fff; font-size:clamp(15px,1.7vw,21px); line-height:1.25; font-weight:850; letter-spacing:-.25px; }
  .hero-feature p { max-width:245px; margin:0; color:#d4dfef; font-size:clamp(12px,1.25vw,15px); line-height:1.55; }
  @media(max-width:640px) {
    .hero-feature-strip { width:100%; margin-top:27px; padding:0; }
    .hero-feature { padding:0 9px; }
    .hero-feature svg { width:39px; height:39px; margin-bottom:10px; stroke-width:3; }
    .hero-feature h2 { min-height:36px; margin-bottom:7px; font-size:12px; line-height:1.25; }
    .hero-feature p { font-size:10px; line-height:1.45; }
  }
  @media(max-width:380px) {
    .hero-feature { padding:0 6px; }
    .hero-feature h2 { font-size:11px; }
    .hero-feature p { font-size:9px; }
  }
  .listing-type-switch { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin:0 0 20px; }
  .listing-type-active, .listing-type-coming { min-width:0; min-height:58px; display:flex; align-items:center; justify-content:center; gap:8px; flex-wrap:wrap; padding:11px 12px; border:1px solid #DCE4F0; border-radius:12px; font-size:13px; font-weight:900; letter-spacing:.35px; text-align:center; }
  .listing-type-active { background:#075CE5; border-color:#075CE5; color:#fff; box-shadow:0 5px 14px rgba(7,92,229,.16); }
  .listing-type-dot { width:8px; height:8px; flex:0 0 8px; border-radius:50%; background:#FFD900; }
  .listing-type-subtitle { width:100%; margin-top:-5px; color:#E4EDFF; font-size:10px; font-weight:600; letter-spacing:0; }
  .listing-type-coming {
    display:flex !important;
    flex-direction:row !important;
    flex-wrap:nowrap !important;
    align-items:center !important;
    justify-content:center !important;
    gap:6px !important;
    width:100%;
    height:58px !important;
    min-height:58px !important;
    max-height:58px !important;
    box-sizing:border-box;
    padding:8px 6px !important;
    overflow:hidden;
    background:#F7F2FF;
    border:1.5px solid #8B5CF6;
    border-radius:12px;
    color:#24124B;
    cursor:not-allowed;
    box-shadow:0 5px 14px rgba(124,58,237,.12);
  }
  .listing-lock-icon {
    display:block !important;
    width:15px !important;
    height:15px !important;
    min-width:15px !important;
    max-width:15px !important;
    flex:0 0 15px !important;
    color:#6D28D9;
  }
  .listing-type-coming > span:nth-of-type(1) {
    width:auto !important;
    margin:0 !important;
    white-space:nowrap;
    font-size:11px;
  }
  .coming-soon-tag {
    display:inline-flex;
    flex:0 0 auto;
    align-items:center;
    justify-content:center;
    padding:3px 7px;
    border-radius:20px;
    background:#DC2626;
    color:#fff;
    font-size:8px;
    font-weight:900;
    letter-spacing:.2px;
    white-space:nowrap;
  }
  @media (max-width:640px) {
    .listing-type-switch { gap:8px; margin-bottom:15px; }
    .listing-type-active, .listing-type-coming { min-height:54px; gap:5px; padding:9px 6px; font-size:11px; }
    .listing-type-subtitle { font-size:9px; }
    .coming-soon-tag { font-size:8px; }
  }
  .product-info-compact { padding: 13px 14px 14px; }
  .product-info-compact .product-brand { margin-bottom: 3px; font-size: 10px; }
  .product-info-compact h3 { min-height: 0; margin: 0 0 8px; font-size: 17px; line-height: 1.2; letter-spacing: -.25px; }
  .product-size-pill { display: inline-flex; align-items: center; margin: 0 0 9px; padding: 7px 11px; border-radius: 10px; background: #FFD900; color: #111827; font-size: 12px; font-weight: 800; }
  .product-bottom-compact { align-items: center; padding-top: 9px; margin-top: 2px; border-top: 1px solid #E8EBF0; }
  .product-bottom-compact .price-label { font-size: 9px; }
  .product-bottom-compact .product-price { margin-top: 1px; font-size: 23px; line-height: 1.1; white-space: nowrap; }
  .product-bottom-compact .seller-label { max-width: 46%; color: #263044; font-size: 11px; font-weight: 900; text-transform: uppercase; }
  .messenger-url { display: flex; align-items: center; gap: 8px; min-width: 0; margin-top: 10px; padding: 9px 10px; border-radius: 10px; background: #F0F1F3; color: #202633; font-size: 11px; line-height: 1.2; }
  .messenger-url svg { flex: 0 0 19px; width: 19px; height: 19px; fill: none; stroke: #075CE5; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .messenger-url span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .message-seller-btn-messenger { min-height: 43px; margin-top: 9px; padding: 9px 10px; border-radius: 10px; font-size: 13px; gap: 8px; }
  .messenger-logo { flex: 0 0 23px; width: 23px; height: 23px; }
  .message-arrow { font-size: 17px; line-height: 1; }
  .approved-pill { padding: 7px 11px; font-size: 10px; text-transform: uppercase; }
  @media (max-width: 640px) {
    .product-info-compact { padding: 10px; }
    .product-info-compact h3 { font-size: 14px; }
    .product-bottom-compact .product-price { font-size: 19px; }
    .product-bottom-compact .seller-label { font-size: 9px; }
    .messenger-url { gap: 6px; padding: 8px; font-size: 9px; }
    .message-seller-btn-messenger { min-height: 39px; font-size: 11px; }
    .messenger-logo { flex-basis: 20px; width: 20px; height: 20px; }
  .product-photo-gallery{position:absolute;inset:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));gap:4px;padding:6px;box-sizing:border-box}
  .product-photo-gallery-item{display:block;width:100%;height:100%;min-width:0;min-height:0;object-fit:contain;border-radius:7px;background:#f4f6fa}
  .product-photo-more{position:absolute;right:10px;bottom:10px;padding:4px 7px;border-radius:999px;background:rgba(15,23,42,.78);color:#fff;font-size:11px;font-weight:800}

  /* Marketplace product media: single-photo listings must use the full image area. */
  .product-photo-wrap { position:relative !important; overflow:hidden !important; display:flex; align-items:center; justify-content:center; }
  .product-photo-wrap > .product-photo { display:block; width:100% !important; height:100% !important; max-width:100%; max-height:100%; object-fit:contain !important; }
  .product-photo-gallery { position:absolute; inset:0; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); grid-template-rows:repeat(2,minmax(0,1fr)); gap:5px; padding:8px; box-sizing:border-box; }
  .product-photo-gallery:has(.product-photo-gallery-item:only-child) { grid-template-columns:minmax(0,1fr); grid-template-rows:minmax(0,1fr); }
  .product-photo-gallery-item { display:block; width:100% !important; height:100% !important; min-width:0; min-height:0; max-width:100%; max-height:100%; object-fit:contain !important; border-radius:7px; background:transparent; }
  /* Keep the courier panel compact and prevent its truck icon from inheriting oversized SVG rules. */
  .listing-couriers { display:block; width:100%; min-width:0; margin:10px 0 12px !important; padding:12px !important; border:1px solid #dce4ee !important; border-radius:13px !important; background:#f7f9fc !important; box-sizing:border-box; }
  .listing-couriers-heading { display:flex !important; align-items:center !important; justify-content:flex-start !important; gap:8px !important; margin:0 0 9px !important; color:#17243a !important; font-size:13px !important; line-height:1.3 !important; }
  .listing-couriers-heading svg { display:block !important; width:20px !important; height:20px !important; min-width:20px !important; max-width:20px !important; flex:0 0 20px !important; fill:none !important; stroke:#075ce5 !important; stroke-width:1.8 !important; stroke-linecap:round !important; stroke-linejoin:round !important; }
  .listing-courier-chips { display:flex !important; flex-wrap:wrap !important; align-items:center; gap:6px !important; min-width:0; }
  .listing-courier-chip { display:inline-flex !important; align-items:center; justify-content:center; min-height:29px !important; max-width:100%; padding:6px 9px !important; border:1px solid #d6e4f8 !important; border-radius:8px !important; background:#fff !important; color:#17365f !important; font-size:11px !important; line-height:1.2 !important; font-weight:850 !important; overflow-wrap:anywhere; }
  @media(max-width:640px) {
    .product-photo-wrap { min-height:170px !important; height:auto !important; aspect-ratio:1.05 / 1 !important; padding:8px !important; }
    .product-photo-gallery { padding:6px !important; gap:4px !important; }
    .listing-couriers { margin:8px 0 10px !important; padding:9px !important; }
    .listing-couriers-heading { font-size:12px !important; margin-bottom:7px !important; }
    .listing-couriers-heading svg { width:18px !important; height:18px !important; min-width:18px !important; max-width:18px !important; flex-basis:18px !important; }
    .listing-courier-chip { min-height:26px !important; padding:5px 7px !important; font-size:10px !important; }
  }
  @media(min-width:641px) {
    .product-photo-wrap { min-height:240px !important; height:auto !important; aspect-ratio:1.18 / 1 !important; }
  }

  /* Courier selector: compact horizontal swipe row, matching the product-card reference. */
  .product-info-compact .listing-couriers {
    display:block !important; width:100%; min-width:0; box-sizing:border-box;
    margin:10px 0 12px !important; padding:11px 12px !important;
    border:1px solid #dfe5ed !important; border-radius:13px !important;
    background:#f7f8fa !important; overflow:hidden;
  }
  .product-info-compact .listing-couriers-heading {
    display:flex !important; align-items:center !important; gap:8px !important;
    margin:0 0 9px !important; color:#172033 !important;
    font-size:14px !important; line-height:1.25 !important;
  }
  .product-info-compact .listing-couriers-heading svg {
    display:block !important; width:21px !important; height:21px !important;
    min-width:21px !important; max-width:21px !important; flex:0 0 21px !important;
    fill:none !important; stroke:#075ce5 !important; stroke-width:1.9 !important;
  }
  .product-info-compact .listing-courier-chips {
    display:flex !important; flex-flow:row nowrap !important; align-items:center;
    gap:8px !important; width:100%; min-width:0; overflow-x:auto !important;
    overflow-y:hidden !important; padding:1px 1px 7px !important;
    scroll-snap-type:x mandatory; -webkit-overflow-scrolling:touch;
    scrollbar-width:thin; scrollbar-color:#aabbd0 transparent;
  }
  .product-info-compact .listing-courier-chip {
    display:inline-flex !important; flex:0 0 auto !important; align-items:center;
    justify-content:center; min-height:36px !important; white-space:nowrap;
    padding:7px 12px !important; border:1px solid #d6e0ec !important;
    border-radius:10px !important; background:#fff !important;
    color:#203653 !important; font-size:12px !important; line-height:1.2 !important;
    font-weight:850 !important; scroll-snap-align:start;
  }
  .product-info-compact .listing-courier-chips::-webkit-scrollbar { height:4px; }
  .product-info-compact .listing-courier-chips::-webkit-scrollbar-thumb { background:#aabbd0; border-radius:8px; }
  @media(max-width:640px) {
    .product-info-compact .listing-couriers { margin:9px 0 11px !important; padding:10px !important; }
    .product-info-compact .listing-couriers-heading { font-size:12px !important; margin-bottom:8px !important; }
    .product-info-compact .listing-couriers-heading svg { width:19px !important; height:19px !important; min-width:19px !important; max-width:19px !important; flex-basis:19px !important; }
    .product-info-compact .listing-courier-chip { min-height:33px !important; padding:6px 10px !important; font-size:11px !important; }
    .product-info-compact .product-bottom-compact { margin-bottom:2px; }
  }

  /* Make Size Available stand out with the marketplace blue palette. */
  .marketplace-page .product-info-compact .product-size-pill {
    display:inline-flex !important;
    align-items:center !important;
    background:#E4F1FF !important;
    border:1.5px solid #2563EB !important;
    color:#123B75 !important;
    border-radius:11px !important;
    font-weight:850 !important;
  }
  .marketplace-page .product-info-compact .product-size-pill strong,
  .marketplace-page .product-info-compact .product-size-pill b {
    color:#123B75 !important;
  }

  /* Marketplace search and filters: clear labels, consistent controls, compact responsive layout. */
  .marketplace-page .marketplace-search-panel {
    display:grid !important;
    grid-template-columns:minmax(0,1fr);
    gap:18px !important;
    padding:22px !important;
    border:2px solid #075CE5 !important;
    border-radius:22px !important;
    background:#fff !important;
    box-shadow:0 8px 24px rgba(7,92,229,.08) !important;
  }
  .marketplace-page .marketplace-search-input {
    display:flex !important;
    align-items:center !important;
    min-height:68px !important;
    width:100% !important;
    box-sizing:border-box !important;
    margin:0 !important;
    padding:0 20px !important;
    border:0 !important;
    border-radius:18px !important;
    background:#075CE5 !important;
    box-shadow:none !important;
  }
  .marketplace-page .marketplace-search-input .search-icon {
    color:#fff !important;
    font-size:30px !important;
    line-height:1 !important;
  }
  .marketplace-page .marketplace-search-input input {
    min-width:0 !important;
    width:100% !important;
    min-height:64px !important;
    padding:12px 14px !important;
    border:0 !important;
    outline:none !important;
    background:transparent !important;
    color:#fff !important;
    font-size:16px !important;
    font-weight:650 !important;
    box-shadow:none !important;
  }
  .marketplace-page .marketplace-search-input input::placeholder { color:rgba(255,255,255,.88) !important; opacity:1; }
  .marketplace-page .marketplace-search-input .clear-search { color:#fff !important; }
  .marketplace-page .marketplace-filter-line {
    display:grid !important;
    grid-template-columns:minmax(145px,.38fr) minmax(0,1fr);
    align-items:center !important;
    gap:16px !important;
    min-width:0;
  }
  .marketplace-page .marketplace-category-line,
  .marketplace-page .marketplace-sort-line {
    grid-template-columns:minmax(0,1fr) !important;
  }
  .marketplace-page .marketplace-filter-heading {
    color:#172033 !important;
    font-size:16px !important;
    font-weight:850 !important;
  }
  .marketplace-page .marketplace-filter-select {
    display:block !important;
    width:100% !important;
    min-width:0 !important;
    min-height:58px !important;
    box-sizing:border-box !important;
    padding:12px 16px !important;
    border:1.5px solid #D7DEE8 !important;
    border-radius:13px !important;
    background:#fff !important;
    color:#172033 !important;
    font-size:15px !important;
    font-weight:650 !important;
  }
  .marketplace-page .marketplace-location-panel {
    min-width:0;
    padding:13px !important;
    border:1.5px solid #DCE5F1 !important;
    border-radius:16px !important;
    background:#F8FBFF !important;
  }
  .marketplace-page .marketplace-location-fields {
    display:grid;
    grid-template-columns:repeat(2,minmax(0,1fr));
    gap:12px;
  }
  .marketplace-page .marketplace-location-field { display:grid; gap:7px; min-width:0; }
  .marketplace-page .marketplace-location-field > span {
    color:#334155;
    font-size:13px;
    font-weight:750;
  }
  .marketplace-page .marketplace-filter-footer { display:flex; justify-content:flex-start; }
  .marketplace-page .marketplace-filter-footer .listing-count {
    display:inline-flex !important;
    align-items:center;
    width:auto !important;
    min-height:42px;
    margin:0 !important;
    padding:9px 16px !important;
    border:0 !important;
    border-radius:999px !important;
    background:#EAF2FF !important;
    color:#1555A8 !important;
    font-size:15px !important;
    font-weight:850 !important;
  }
  @media(max-width:640px) {
    .marketplace-page .marketplace-search-panel { gap:12px !important; padding:13px !important; border-radius:17px !important; }
    .marketplace-page .marketplace-search-input { min-height:54px !important; padding:0 12px !important; border-radius:13px !important; }
    .marketplace-page .marketplace-search-input input { min-height:52px !important; padding:9px 8px !important; font-size:13px !important; }
    .marketplace-page .marketplace-search-input .search-icon { font-size:25px !important; }
    .marketplace-page .marketplace-filter-line { grid-template-columns:minmax(100px,.38fr) minmax(0,1fr); align-items:center !important; gap:10px !important; }
    .marketplace-page .marketplace-filter-heading { font-size:13px !important; }
    .marketplace-page .marketplace-filter-select { min-height:46px !important; padding:9px 11px !important; border-radius:11px !important; font-size:13px !important; }
    .marketplace-page .marketplace-location-panel { padding:10px !important; border-radius:13px !important; }
    .marketplace-page .marketplace-location-fields { gap:8px; }
    .marketplace-page .marketplace-location-field > span { font-size:10px; }
    .marketplace-page .marketplace-filter-footer .listing-count { min-height:34px; padding:7px 12px !important; font-size:12px !important; }
  }
  @media(max-width:360px) {
    .marketplace-page .marketplace-location-fields { grid-template-columns:minmax(0,1fr); }
  }

  /* Clean, aligned marketplace product cards — responsive and mobile-first. */
  .marketplace-page .product-grid { align-items:stretch; gap:16px; }
  .marketplace-page .product-card {
    display:flex; flex-direction:column; min-width:0; height:100%; overflow:hidden;
    border:1.5px solid #2F70C9; border-radius:20px; background:#fff;
    box-shadow:0 5px 18px rgba(20,64,120,.07);
  }
  .marketplace-page .product-photo-wrap {
    position:relative; min-width:0; width:auto; margin:10px 10px 0;
    border-radius:16px; background:#F4F6F9; overflow:hidden;
    aspect-ratio:1 / 1; min-height:0; padding:9px;
  }
  .marketplace-page .product-photo-wrap > .product-photo {
    display:block; width:100%; height:100%; max-width:100%; max-height:100%;
    object-fit:contain; border-radius:10px;
  }
  .marketplace-page .approved-pill {
    top:15px; left:15px; padding:7px 12px; border-radius:999px;
    background:#FFD900; color:#172033; font-size:11px; line-height:1.1;
    font-weight:900; box-shadow:0 3px 9px rgba(15,23,42,.12);
  }
  .marketplace-page .product-info-compact {
    display:flex; flex:1 1 auto; flex-direction:column; min-width:0;
    padding:12px 12px 14px;
  }
  .marketplace-page .product-info-compact .product-brand {
    margin:0 0 4px; color:#2466AE; font-size:11px; line-height:1.25;
    font-weight:900; letter-spacing:.45px;
  }
  .marketplace-page .product-info-compact h3 {
    min-width:0; margin:0 0 9px; color:#172033; font-size:17px;
    line-height:1.25; font-weight:850; overflow-wrap:anywhere;
  }
  .marketplace-page .product-condition-tags {
    display:flex; flex-wrap:wrap; align-items:center; gap:6px;
    min-width:0; margin:0 0 9px;
  }
  .marketplace-page .product-condition-badge,
  .marketplace-page .product-selling-tag {
    display:inline-flex; align-items:center; justify-content:center;
    max-width:100%; min-width:0; min-height:30px; padding:6px 10px;
    border:1px solid #8CB4DF; border-radius:999px; background:#EFF6FF;
    color:#244A75; font-size:11px; line-height:1.2; font-weight:800;
    white-space:normal; overflow-wrap:anywhere;
  }
  .marketplace-page .product-info-compact .product-size-pill {
    display:flex; width:100%; min-width:0; min-height:54px; box-sizing:border-box;
    align-items:center; margin:0 0 10px; padding:10px 12px;
    border:1.5px solid #3979CE; border-radius:13px; background:#EAF3FF;
    color:#173D70; font-size:13px; line-height:1.4; font-weight:850;
    white-space:normal; overflow-wrap:anywhere;
  }
  .marketplace-page .product-bottom-compact {
    display:flex; flex-wrap:wrap; justify-content:space-between; gap:9px;
    min-width:0; padding-top:10px; margin:0 0 8px;
    border-top:1px solid #E5EAF0;
  }
  .marketplace-page .product-bottom-compact > div { min-width:0; }
  .marketplace-page .product-bottom-compact .price-label {
    color:#89919D; font-size:10px; line-height:1.2; font-weight:800;
    letter-spacing:.8px;
  }
  .marketplace-page .product-bottom-compact .product-price {
    margin:3px 0 0; color:#D71920; font-size:23px; line-height:1.1;
    font-weight:950; white-space:nowrap;
  }
  .marketplace-page .seller-identity { min-width:0; max-width:52%; }
  .marketplace-page .seller-identity-main {
    display:flex; align-items:center; justify-content:flex-end; gap:7px; min-width:0;
  }
  .marketplace-page .seller-avatar-mini { flex:0 0 38px; width:38px; height:38px; }
  .marketplace-page .seller-identity-text { min-width:0; }
  .marketplace-page .seller-profile-name {
    display:block; max-width:100%; color:#263449; font-size:11px;
    line-height:1.25; font-weight:800; overflow-wrap:anywhere;
  }
  .marketplace-page .seller-transaction-badges {
    display:flex; flex-wrap:wrap; align-items:stretch; gap:7px;
    min-width:0; margin:7px 0 10px;
  }
  .marketplace-page .seller-transaction-badge {
    display:inline-flex; flex:0 1 auto; width:max-content; max-width:100%;
    min-width:max-content; min-height:36px; box-sizing:border-box;
    align-items:center; justify-content:center; gap:7px; padding:6px 10px;
    border:1.5px solid #8DB7E8; border-radius:999px; background:#EFF6FF;
    color:#244A75; font-size:12px; line-height:1.15; font-weight:850;
    white-space:nowrap; overflow:visible;
  }
  .marketplace-page .seller-transaction-badge .seller-transaction-label {
    display:inline-block; flex:0 0 auto; min-width:max-content;
    position:static; margin:0; white-space:nowrap; font-size:12px;
  }
  .marketplace-page .seller-transaction-badge .seller-transaction-check {
    display:inline-block; flex:0 0 auto; position:static; margin:0;
    transform:none; color:#0874E8; font-size:16px; line-height:1;
    font-weight:950; white-space:nowrap;
  }
  .marketplace-page .product-info-compact .listing-couriers {
    width:100%; min-width:0; box-sizing:border-box; margin:8px 0 11px;
    padding:11px; border:1px solid #B9D0EA; border-radius:14px;
    background:#F1F7FF; overflow:visible;
  }
  .marketplace-page .product-info-compact .listing-couriers-heading {
    display:block; margin:0 0 9px; color:#244A75; font-size:12px;
    line-height:1.25; font-weight:900; text-align:center;
  }
  .marketplace-page .product-info-compact .listing-courier-chips {
    display:flex; flex-flow:row wrap; align-items:center; justify-content:flex-start;
    gap:7px; width:100%; min-width:0; overflow:visible; padding:0;
  }
  .marketplace-page .product-info-compact .listing-courier-chip {
    display:inline-flex; flex:1 1 auto; min-width:0; max-width:100%;
    min-height:34px; align-items:center; justify-content:center;
    padding:7px 9px; border:1px solid #83AEDD; border-radius:11px;
    background:#fff; color:#244A75; font-size:11px; line-height:1.2;
    font-weight:850; text-align:center; white-space:normal; overflow-wrap:anywhere;
  }
  .marketplace-page .product-info-compact .message-seller-btn {
    display:flex; width:100%; min-width:0; min-height:46px; box-sizing:border-box;
    align-items:center; justify-content:center; gap:8px; margin:8px 0 0;
    padding:10px 12px; border-radius:13px; font-size:13px; line-height:1.2;
    font-weight:850; text-align:center; overflow-wrap:anywhere;
  }
  .marketplace-page .product-info-compact .seller-stock-action { margin-top:8px; }
  .marketplace-page .product-info-compact .report-listing-btn {
    margin:8px auto 0; font-size:10px;
  }
  @media(max-width:640px) {
    .marketplace-page .product-grid { gap:10px; align-items:stretch; }
    .marketplace-page .product-card { border-radius:18px; }
    .marketplace-page .product-photo-wrap {
      margin:8px 8px 0; padding:7px; border-radius:14px;
      aspect-ratio:1 / 1; min-height:0;
    }
    .marketplace-page .approved-pill { top:12px; left:12px; padding:6px 9px; font-size:9px; }
    .marketplace-page .product-info-compact { padding:10px 9px 11px; }
    .marketplace-page .product-info-compact .product-brand { font-size:10px; }
    .marketplace-page .product-info-compact h3 { margin-bottom:8px; font-size:15px; }
    .marketplace-page .product-condition-tags { gap:5px; margin-bottom:8px; }
    .marketplace-page .product-condition-badge,
    .marketplace-page .product-selling-tag { min-height:27px; padding:5px 8px; font-size:10px; }
    .marketplace-page .product-info-compact .product-size-pill {
      min-height:48px; margin-bottom:9px; padding:8px 9px;
      border-radius:11px; font-size:11px; line-height:1.35;
    }
    .marketplace-page .product-bottom-compact { gap:7px; padding-top:8px; margin-bottom:7px; }
    .marketplace-page .product-bottom-compact .price-label { font-size:9px; }
    .marketplace-page .product-bottom-compact .product-price { font-size:19px; }
    .marketplace-page .seller-identity { max-width:51%; }
    .marketplace-page .seller-identity-main { gap:5px; }
    .marketplace-page .seller-avatar-mini { flex-basis:32px; width:32px; height:32px; }
    .marketplace-page .seller-profile-name { font-size:9px; line-height:1.2; }
    .marketplace-page .seller-transaction-badges { gap:5px; margin:6px 0 9px; }
    .marketplace-page .seller-transaction-badge {
      flex:0 1 auto; min-width:max-content; min-height:32px;
      gap:5px; padding:5px 8px; font-size:10px;
    }
    .marketplace-page .seller-transaction-badge .seller-transaction-label {
      flex:0 0 auto; min-width:max-content; font-size:10px;
    }
    .marketplace-page .seller-transaction-badge .seller-transaction-check {
      flex:0 0 auto; font-size:14px;
    }
    .marketplace-page .product-info-compact .listing-couriers { margin:7px 0 9px; padding:9px; }
    .marketplace-page .product-info-compact .listing-couriers-heading { margin-bottom:7px; font-size:10px; }
    .marketplace-page .product-info-compact .listing-courier-chips { gap:5px; }
    .marketplace-page .product-info-compact .listing-courier-chip {
      flex:1 1 calc(50% - 5px); min-height:30px; padding:6px 6px; font-size:10px;
    }
    .marketplace-page .product-info-compact .message-seller-btn {
      min-height:40px; margin-top:7px; padding:8px 7px;
      border-radius:11px; font-size:11px; gap:6px;
    }
    .marketplace-page .product-info-compact .messenger-logo { flex-basis:19px; width:19px; height:19px; }
    .marketplace-page .product-info-compact .message-arrow { font-size:15px; }
    .marketplace-page .product-info-compact .report-listing-btn { margin-top:6px; font-size:9px; }
  }
  @media(max-width:360px) {
    .marketplace-page .product-grid { grid-template-columns:minmax(0,1fr); }
    .marketplace-page .product-info-compact { padding:12px; }
    .marketplace-page .product-info-compact h3 { font-size:17px; }
    .marketplace-page .product-info-compact .product-size-pill { font-size:13px; }
    .marketplace-page .product-bottom-compact .product-price { font-size:22px; }
  }

  /* Final override: keep verification labels and checks in separate grid columns. */
  .marketplace-page .seller-transaction-badges {
    display:flex !important;
    flex-wrap:wrap !important;
    align-items:center !important;
    gap:8px !important;
    min-width:0 !important;
  }
  .marketplace-page .seller-transaction-badge {
    display:inline-grid !important;
    grid-template-columns:max-content 16px !important;
    grid-auto-flow:column !important;
    align-items:center !important;
    justify-content:center !important;
    justify-items:center !important;
    column-gap:8px !important;
    width:max-content !important;
    min-width:0 !important;
    max-width:100% !important;
    flex:0 0 auto !important;
    box-sizing:border-box !important;
    padding:7px 11px !important;
    overflow:visible !important;
    white-space:nowrap !important;
  }
  .marketplace-page .seller-transaction-badge .seller-transaction-label {
    display:block !important;
    position:static !important;
    grid-column:1 !important;
    grid-row:1 !important;
    min-width:0 !important;
    margin:0 !important;
    padding:0 !important;
    white-space:nowrap !important;
    line-height:1.2 !important;
    letter-spacing:0 !important;
  }
  .marketplace-page .seller-transaction-badge .seller-transaction-check {
    display:block !important;
    position:static !important;
    grid-column:2 !important;
    grid-row:1 !important;
    width:16px !important;
    min-width:16px !important;
    margin:0 !important;
    padding:0 !important;
    transform:none !important;
    text-align:center !important;
    line-height:1 !important;
    font-size:16px !important;
  }
  @media(max-width:640px) {
    .marketplace-page .seller-transaction-badge {
      column-gap:7px !important;
      padding:6px 9px !important;
    }
    .marketplace-page .seller-transaction-badge .seller-transaction-label {
      font-size:10px !important;
    }
    .marketplace-page .seller-transaction-badge .seller-transaction-check {
      font-size:15px !important;
    }
  }


  /* Preserve seller identity and keep both verification badges on one row. */
  .marketplace-page .product-bottom-compact {
    display:flex !important;
    flex-wrap:nowrap !important;
    align-items:center !important;
    justify-content:space-between !important;
    gap:8px !important;
  }
  .marketplace-page .product-bottom-compact > div:first-child {
    flex:1 1 auto !important;
    min-width:0 !important;
  }
  .marketplace-page .product-bottom-compact .seller-identity {
    display:block !important;
    flex:0 1 54% !important;
    width:auto !important;
    min-width:0 !important;
    max-width:54% !important;
    visibility:visible !important;
  }
  .marketplace-page .seller-identity-main {
    display:flex !important;
    flex-direction:row !important;
    align-items:center !important;
    justify-content:flex-end !important;
    gap:6px !important;
    min-width:0 !important;
  }
  .marketplace-page .seller-identity-text {
    display:block !important;
    flex:1 1 auto !important;
    min-width:0 !important;
    visibility:visible !important;
  }
  .marketplace-page .seller-profile-name {
    display:block !important;
    width:100% !important;
    max-width:100% !important;
    color:#263449 !important;
    font-size:11px !important;
    line-height:1.2 !important;
    font-weight:800 !important;
    overflow-wrap:anywhere !important;
    word-break:normal !important;
    visibility:visible !important;
    opacity:1 !important;
  }
  .marketplace-page .seller-transaction-badges {
    display:flex !important;
    flex-flow:row nowrap !important;
    align-items:center !important;
    justify-content:space-between !important;
    gap:6px !important;
    width:100% !important;
    min-width:0 !important;
    margin:7px 0 10px !important;
  }
  .marketplace-page .seller-transaction-badge {
    display:inline-flex !important;
    flex:1 1 0 !important;
    width:auto !important;
    min-width:0 !important;
    max-width:none !important;
    align-items:center !important;
    justify-content:center !important;
    gap:5px !important;
    box-sizing:border-box !important;
    padding:6px 5px !important;
    white-space:nowrap !important;
  }
  .marketplace-page .seller-transaction-badge .seller-transaction-label {
    flex:0 1 auto !important;
    min-width:0 !important;
    font-size:clamp(9px, 2.7vw, 11px) !important;
    white-space:nowrap !important;
  }
  .marketplace-page .seller-transaction-badge .seller-transaction-check {
    flex:0 0 auto !important;
    width:auto !important;
    min-width:0 !important;
    font-size:15px !important;
  }
  @media(max-width:640px) {
    .marketplace-page .product-bottom-compact {
      flex-wrap:nowrap !important;
      gap:5px !important;
    }
    .marketplace-page .product-bottom-compact .product-price {
      font-size:clamp(17px, 5vw, 20px) !important;
    }
    .marketplace-page .product-bottom-compact .seller-identity {
      flex-basis:53% !important;
      max-width:53% !important;
    }
    .marketplace-page .seller-avatar-mini {
      flex:0 0 30px !important;
      width:30px !important;
      height:30px !important;
    }
    .marketplace-page .seller-profile-name {
      font-size:9px !important;
      line-height:1.2 !important;
    }
    .marketplace-page .seller-transaction-badges {
      flex-wrap:nowrap !important;
      gap:5px !important;
    }
    .marketplace-page .seller-transaction-badge {
      min-height:32px !important;
      padding:5px 4px !important;
      gap:4px !important;
    }
    .marketplace-page .seller-transaction-badge .seller-transaction-label {
      font-size:9px !important;
    }
    .marketplace-page .seller-transaction-badge .seller-transaction-check {
      font-size:14px !important;
    }
  }


  /* On-hand status sits at the product-card corner, never on top of the shoe photo. */
  .marketplace-page .product-card { position:relative !important; }
  .marketplace-page .product-card > .approved-pill {
    position:absolute !important;
    top:10px !important;
    left:14px !important;
    right:auto !important;
    z-index:4 !important;
    display:inline-flex !important;
    align-items:center !important;
    justify-content:center !important;
    width:max-content !important;
    max-width:calc(100% - 28px) !important;
    box-sizing:border-box !important;
    margin:0 !important;
    white-space:nowrap !important;
  }
  .marketplace-page .product-card > .product-photo-wrap {
    margin-top:50px !important;
  }
  @media(max-width:640px) {
    .marketplace-page .product-card > .approved-pill {
      top:9px !important;
      left:12px !important;
      padding:6px 9px !important;
      font-size:9px !important;
    }
    .marketplace-page .product-card > .product-photo-wrap {
      margin-top:44px !important;
    }
  }


  /* Keep the On Hand status in its own top-left row, never over the shoe photo. */
  .marketplace-page .product-card > .approved-pill {
    position:relative !important;
    inset:auto !important;
    align-self:flex-start !important;
    display:inline-flex !important;
    width:max-content !important;
    max-width:calc(100% - 28px) !important;
    box-sizing:border-box !important;
    margin:10px 0 0 14px !important;
    z-index:1 !important;
  }
  .marketplace-page .product-card > .product-photo-wrap {
    margin-top:8px !important;
  }
  @media(max-width:640px) {
    .marketplace-page .product-card > .approved-pill {
      margin:9px 0 0 12px !important;
    }
    .marketplace-page .product-card > .product-photo-wrap {
      margin-top:7px !important;
    }
  }


  /* Responsive product image fitting: enlarge the visible photo area without cropping or stretching. */
  .marketplace-page .product-photo-wrap {
    width:auto !important;
    height:auto !important;
    min-height:0 !important;
    aspect-ratio:1.28 / 1 !important;
    padding:5px !important;
    box-sizing:border-box !important;
    display:flex !important;
    align-items:center !important;
    justify-content:center !important;
    overflow:hidden !important;
  }
  .marketplace-page .product-photo-wrap > .product-photo {
    display:block !important;
    width:100% !important;
    height:100% !important;
    max-width:100% !important;
    max-height:100% !important;
    object-fit:contain !important;
    object-position:center center !important;
    flex:0 1 auto !important;
  }
  @media(max-width:640px) {
    .marketplace-page .product-photo-wrap {
      aspect-ratio:1.22 / 1 !important;
      padding:4px !important;
    }
  }


  /* Compact courier details: secondary information should not dominate product cards. */
  .marketplace-page .product-info-compact .listing-couriers {
    width:100% !important;
    min-width:0 !important;
    box-sizing:border-box !important;
    margin:7px 0 9px !important;
    padding:7px 8px !important;
    border:1px solid #c9dbee !important;
    border-radius:11px !important;
    background:#f5f9ff !important;
    overflow:hidden !important;
  }
  .marketplace-page .product-info-compact .listing-couriers-heading {
    display:block !important;
    margin:0 0 5px !important;
    color:#526b88 !important;
    font-size:9px !important;
    line-height:1.15 !important;
    font-weight:800 !important;
    text-align:left !important;
    letter-spacing:.35px !important;
  }
  .marketplace-page .product-info-compact .listing-couriers-heading svg {
    display:none !important;
  }
  .marketplace-page .product-info-compact .listing-courier-chips {
    display:flex !important;
    flex-flow:row nowrap !important;
    align-items:center !important;
    justify-content:flex-start !important;
    gap:6px !important;
    width:100% !important;
    min-width:0 !important;
    overflow-x:auto !important;
    overflow-y:hidden !important;
    padding:0 0 3px !important;
    scrollbar-width:none !important;
    -webkit-overflow-scrolling:touch !important;
  }
  .marketplace-page .product-info-compact .listing-courier-chips::-webkit-scrollbar {
    display:none !important;
  }
  .marketplace-page .product-info-compact .listing-courier-chip {
    display:inline-flex !important;
    flex:0 0 auto !important;
    min-width:0 !important;
    max-width:none !important;
    min-height:27px !important;
    align-items:center !important;
    justify-content:center !important;
    padding:5px 9px !important;
    border:1px solid #c8d9ec !important;
    border-radius:8px !important;
    background:#fff !important;
    color:#355779 !important;
    font-size:10px !important;
    line-height:1.1 !important;
    font-weight:750 !important;
    white-space:nowrap !important;
    overflow-wrap:normal !important;
  }
  @media(min-width:641px) {
    .marketplace-page .product-info-compact .listing-couriers {
      padding:8px 9px !important;
    }
    .marketplace-page .product-info-compact .listing-courier-chip {
      font-size:11px !important;
      min-height:29px !important;
    }
  }


` }
      </style>

      <section className="marketplace-about-accordion" aria-label="Who We Are" style={{width:"100%",maxWidth:1180,margin:"0 auto",padding:"10px 22px 0",background:"#FFFFFF",color:"#172033"}}>
        <div style={{maxWidth:980}}>
          <button type="button" aria-expanded={showAbout} aria-controls="footer-about-content" onClick={() => setShowAbout(value => !value)} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:14,width:"100%",padding:"13px 0",border:0,borderTop:"1px solid #E5E7EB",background:"transparent",color:"#172033",textAlign:"left",cursor:"pointer"}}>
            <span style={{display:"flex",flexDirection:"column",gap:4}}>
              <span style={{color:"#2563EB",fontSize:10,fontWeight:900,letterSpacing:"1.6px"}}>WHO WE ARE</span>
              <span style={{fontSize:16,fontWeight:800}}>About SOLE MARKET PH</span>
            </span>
            <span aria-hidden="true" style={{fontSize:22,color:"#2563EB",fontWeight:700}}>{showAbout ? "−" : "+"}</span>
          </button>
          {showAbout && (
            <div id="footer-about-content" style={{padding:"12px 0 18px"}}>
              <h2 style={{margin:"0 0 10px",color:"#172033",fontSize:"clamp(22px,3vw,30px)",fontWeight:850,letterSpacing:"-.5px"}}>About SOLE MARKET PH</h2>
              <p style={{margin:"0 0 16px",color:"#4B5563",fontSize:14,lineHeight:1.75}}>SOLE MARKET PH is a Philippine sneaker marketplace built to make buying and selling shoes easier, safer, and more convenient by connecting buyers with sellers nationwide. Buyers can contact sellers directly through Facebook Messenger to ask questions and discuss their purchases.</p>
              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(230px,1fr))",gap:18}}>
                <div>
                  <h3 style={{margin:"0 0 6px",color:"#172033",fontSize:15,fontWeight:800}}>Our Mission</h3>
                  <p style={{margin:0,color:"#4B5563",fontSize:13,lineHeight:1.7}}>To promote transparency, build trust, and create a reliable marketplace for the Filipino sneaker community.</p>
                </div>
                <div>
                  <h3 style={{margin:"0 0 6px",color:"#172033",fontSize:15,fontWeight:800}}>Our Vision</h3>
                  <p style={{margin:0,color:"#4B5563",fontSize:13,lineHeight:1.7}}>To become one of the Philippines’ trusted online marketplaces for authentic shoes, where buyers and sellers connect with confidence and convenience.</p>
                </div>
              </div>
              <p style={{margin:"16px 0 0",paddingTop:13,borderTop:"1px solid #E5E7EB",color:"#64748B",fontSize:12,lineHeight:1.65}}>SOLE MARKET PH connects buyers and independent sellers. We do not own, sell, or ship the products listed on the platform.</p>
            </div>
          )}
        </div>
      </section>
      <style jsx>{`
        .marketplace-about-accordion { margin-top:0 !important; background:#FFFFFF !important; color:#172033 !important; }
        .marketplace-about-accordion button { border-top:1px solid #E5E7EB !important; border-radius:0 !important; color:#172033 !important; }
        .marketplace-footer-dark { display:block; width:100%; box-sizing:border-box; margin-top:0 !important; padding:22px 22px 20px !important; background:#FFFFFF !important; border-top:1px solid #E5E7EB !important; color:#475569 !important; }
        .marketplace-footer-inner { width:100%; max-width:1180px; margin:0 auto; padding:0 !important; display:flex; flex-direction:column; align-items:flex-start !important; justify-content:flex-start !important; gap:9px; color:#475569; font-size:14px; }
        .marketplace-footer-legal { width:100%; max-width:1000px; color:#475569; font-size:clamp(12px,1.25vw,14px); line-height:1.5; text-align:left; }
        .marketplace-footer-legal strong { display:block; margin:0 0 12px; color:#111827; font-size:clamp(16px,1.8vw,21px); line-height:1.3; font-weight:800; letter-spacing:-.2px; }
        .marketplace-footer-legal p { margin:0 0 14px; color:#475569; font-size:clamp(12px,1.25vw,14px); line-height:1.5; text-align:left; }
        .marketplace-footer-links { display:flex; flex-wrap:wrap; justify-content:flex-start; align-items:center; gap:4px 15px; padding-top:3px; }
        .marketplace-footer-links a { color:#174EA6 !important; font-size:12px !important; font-weight:800 !important; text-decoration:underline !important; text-underline-offset:4px; min-height:25px; }
        .marketplace-footer-links a:hover { color:#0B367A; }
        @media(max-width:640px) {
          .marketplace-about-accordion { padding-left:20px !important; padding-right:20px !important; }
          .marketplace-footer-dark { padding:19px 16px 18px !important; }
          .marketplace-footer-inner { gap:8px; }
          .marketplace-footer-legal { font-size:11px; line-height:1.48; }
          .marketplace-footer-legal strong { font-size:16px; line-height:1.3; margin-bottom:12px; }
          .marketplace-footer-legal p { font-size:11px; line-height:1.48; margin-bottom:12px; }
          .marketplace-footer-links { gap:3px 12px; padding-top:3px; }
          .marketplace-footer-links a { font-size:11px !important; min-height:23px; }
        }

        /* Mobile marketplace cards — match the approved two-column reference layout. */
        @media (max-width: 640px) {
          :global(.marketplace-page .product-grid) {
            display:grid !important;
            grid-template-columns:repeat(2,minmax(0,1fr)) !important;
            gap:10px !important;
            align-items:stretch !important;
          }
          :global(.marketplace-page .product-card) {
            display:grid !important;
            position:relative !important;
            grid-template-columns:minmax(0, .78fr) minmax(0, 1.22fr) !important;
            grid-template-rows:auto auto !important;
            align-content:start !important;
            align-items:start !important;
            column-gap:6px !important;
            row-gap:7px !important;
            min-width:0 !important;
            padding:8px !important;
            border:2px solid #1764d2 !important;
            border-radius:15px !important;
            box-sizing:border-box !important;
          }
          :global(.marketplace-page .product-card > .approved-pill) {
            position:absolute !important;
            top:8px !important;
            left:8px !important;
            z-index:2 !important;
            padding:4px 6px !important;
            font-size:clamp(7px,1.8vw,9px) !important;
            line-height:1.1 !important;
          }
          :global(.marketplace-page .product-card > .product-photo-wrap) {
            grid-column:1 !important;
            grid-row:1 !important;
            width:100% !important;
            height:auto !important;
            min-height:0 !important;
            max-height:none !important;
            aspect-ratio:1 / 1 !important;
            margin:30px 0 0 !important;
            padding:3px !important;
            border-radius:9px !important;
            box-sizing:border-box !important;
            align-self:start !important;
          }
          :global(.marketplace-page .product-card > .product-info-compact) {
            display:contents !important;
          }
          :global(.marketplace-page .product-card .product-primary-details) {
            grid-column:2 !important;
            grid-row:1 !important;
            display:flex !important;
            flex-direction:column !important;
            justify-content:center !important;
            min-width:0 !important;
            padding:24px 0 0 !important;
          }
          :global(.marketplace-page .product-primary-details .product-brand) {
            margin:0 0 2px !important;
            font-size:clamp(8px,2vw,10px) !important;
            line-height:1.15 !important;
          }
          :global(.marketplace-page .product-primary-details h3) {
            margin:0 0 4px !important;
            min-height:0 !important;
            font-size:clamp(10px,2.55vw,13px) !important;
            line-height:1.15 !important;
            overflow-wrap:anywhere !important;
          }
          :global(.marketplace-page .product-primary-details .product-condition-tags) {
            display:flex !important;
            flex-wrap:wrap !important;
            gap:3px !important;
            margin:0 0 4px !important;
          }
          :global(.marketplace-page .product-primary-details .product-condition-badge),
          :global(.marketplace-page .product-primary-details .product-selling-tag) {
            min-height:0 !important;
            padding:3px 4px !important;
            font-size:clamp(6px,1.65vw,8px) !important;
            line-height:1.15 !important;
          }
          :global(.marketplace-page .product-primary-details .product-size-pill) {
            display:block !important;
            margin:0 !important;
            padding:5px 5px !important;
            border-radius:7px !important;
            font-size:clamp(7px,1.8vw,9px) !important;
            line-height:1.2 !important;
            overflow-wrap:anywhere !important;
          }
          :global(.marketplace-page .product-card .product-secondary-details) {
            grid-column:1 / -1 !important;
            grid-row:2 !important;
            display:flex !important;
            flex-direction:column !important;
            gap:6px !important;
            min-width:0 !important;
          }
          :global(.marketplace-page .product-secondary-details .product-bottom-compact) {
            display:grid !important;
            grid-template-columns:minmax(0,1fr) minmax(0,1fr) !important;
            align-items:center !important;
            gap:5px !important;
            margin:0 !important;
            padding:6px 0 !important;
            border-top:1px solid #e4eaf2 !important;
          }
          :global(.marketplace-page .product-bottom-compact .price-label) {
            font-size:clamp(7px,1.8vw,9px) !important;
            line-height:1.1 !important;
          }
          :global(.marketplace-page .product-bottom-compact .product-price) {
            margin:2px 0 0 !important;
            font-size:clamp(13px,3.4vw,18px) !important;
            line-height:1.1 !important;
            white-space:nowrap !important;
          }
          :global(.marketplace-page .product-bottom-compact .seller-identity-main) {
            display:grid !important;
            grid-template-columns:clamp(22px,5.5vw,30px) minmax(0,1fr) !important;
            align-items:center !important;
            gap:4px !important;
            min-width:0 !important;
          }
          :global(.marketplace-page .product-bottom-compact .seller-avatar-mini) {
            width:clamp(22px,5.5vw,30px) !important;
            height:clamp(22px,5.5vw,30px) !important;
            min-width:clamp(22px,5.5vw,30px) !important;
          }
          :global(.marketplace-page .product-bottom-compact .seller-profile-name) {
            display:-webkit-box !important;
            -webkit-box-orient:vertical !important;
            -webkit-line-clamp:2 !important;
            overflow:hidden !important;
            overflow-wrap:anywhere !important;
            font-size:clamp(7px,1.75vw,9px) !important;
            line-height:1.15 !important;
          }
          :global(.marketplace-page .product-secondary-details .seller-transaction-badges) {
            display:grid !important;
            grid-template-columns:repeat(2,minmax(0,1fr)) !important;
            gap:5px !important;
            margin:0 !important;
          }
          :global(.marketplace-page .product-secondary-details .seller-transaction-badge) {
            min-width:0 !important;
            min-height:28px !important;
            padding:4px 3px !important;
            gap:2px !important;
            font-size:clamp(7px,1.8vw,9px) !important;
            white-space:nowrap !important;
          }
          :global(.marketplace-page .product-secondary-details .seller-transaction-check) {
            font-size:12px !important;
          }
          :global(.marketplace-page .product-secondary-details .listing-couriers) {
            width:100% !important;
            margin:0 !important;
            padding:6px !important;
            border-radius:9px !important;
            box-sizing:border-box !important;
          }
          :global(.marketplace-page .product-secondary-details .listing-couriers-heading) {
            margin:0 0 5px !important;
            padding:0 0 4px !important;
            font-size:clamp(7px,1.8vw,9px) !important;
            line-height:1.15 !important;
          }
          :global(.marketplace-page .product-secondary-details .listing-courier-chips) {
            display:flex !important;
            flex-wrap:wrap !important;
            gap:4px !important;
            overflow:visible !important;
          }
          :global(.marketplace-page .product-secondary-details .listing-courier-chip) {
            min-height:23px !important;
            max-width:100% !important;
            padding:4px 5px !important;
            font-size:clamp(7px,1.7vw,9px) !important;
            line-height:1.1 !important;
            white-space:normal !important;
          }
          :global(.marketplace-page .product-secondary-details .message-seller-btn-messenger),
          :global(.marketplace-page .product-secondary-details .seller-stock-action) {
            display:flex !important;
            width:100% !important;
            min-width:0 !important;
            min-height:34px !important;
            margin:0 !important;
            padding:5px 3px !important;
            gap:3px !important;
            border-radius:8px !important;
            font-size:clamp(7px,1.8vw,9px) !important;
            line-height:1.1 !important;
            text-align:center !important;
            justify-content:center !important;
          }
          :global(.marketplace-page .product-secondary-details .messenger-logo) {
            width:14px !important;
            height:14px !important;
            flex-basis:14px !important;
          }
          :global(.marketplace-page .product-secondary-details > div:last-child) {
            display:flex !important;
            justify-content:center !important;
            margin:0 !important;
          }
          :global(.marketplace-page .product-secondary-details .report-listing-btn) {
            margin:0 auto !important;
            padding:2px 4px !important;
            font-size:8px !important;
          }
        }
        @media (max-width:360px) {
          :global(.marketplace-page .product-grid) { gap:7px !important; }
          :global(.marketplace-page .product-card) { padding:6px !important; column-gap:4px !important; }
          :global(.marketplace-page .product-primary-details h3) { font-size:10px !important; }
        }

        /* Compact two-column mobile marketplace cards, based on the approved reference */
        @media (max-width:640px) {
          :global(.marketplace-page .product-grid) {
            display:grid !important;
            grid-template-columns:repeat(2,minmax(0,1fr)) !important;
            gap:9px !important;
            align-items:stretch !important;
          }
          :global(.marketplace-page .product-card) {
            position:relative !important;
            display:flex !important;
            flex-direction:column !important;
            min-width:0 !important;
            width:100% !important;
            padding:30px 7px 7px !important;
            gap:6px !important;
            border:1.5px solid #1764d2 !important;
            border-radius:13px !important;
            background:#fff !important;
            box-sizing:border-box !important;
            overflow:hidden !important;
          }
          :global(.marketplace-page .product-card > .approved-pill) {
            position:absolute !important;
            top:6px !important;
            left:7px !important;
            z-index:2 !important;
            min-height:20px !important;
            margin:0 !important;
            padding:4px 7px !important;
            border-radius:999px !important;
            font-size:8px !important;
            line-height:1 !important;
          }
          :global(.marketplace-page .product-card > .product-top-row) {
            display:grid !important;
            grid-template-columns:minmax(0,.88fr) minmax(0,1.12fr) !important;
            align-items:start !important;
            gap:6px !important;
            width:100% !important;
            min-width:0 !important;
            margin:0 !important;
            padding:0 !important;
          }
          :global(.marketplace-page .product-card .product-photo-wrap) {
            display:flex !important;
            align-items:center !important;
            justify-content:center !important;
            width:100% !important;
            min-width:0 !important;
            height:auto !important;
            min-height:0 !important;
            aspect-ratio:1 / 1 !important;
            margin:0 !important;
            padding:3px !important;
            border:1px solid #e2eaf3 !important;
            border-radius:9px !important;
            background:#f4f7fb !important;
            overflow:hidden !important;
            box-sizing:border-box !important;
          }
          :global(.marketplace-page .product-card .product-photo-wrap .product-photo),
          :global(.marketplace-page .product-card .product-photo-gallery-item) {
            width:100% !important;
            height:100% !important;
            max-width:100% !important;
            max-height:100% !important;
            object-fit:contain !important;
          }
          :global(.marketplace-page .product-card .product-primary-details) {
            display:flex !important;
            flex-direction:column !important;
            align-items:stretch !important;
            justify-content:flex-start !important;
            min-width:0 !important;
            width:100% !important;
            margin:0 !important;
            padding:0 !important;
            gap:4px !important;
            text-align:left !important;
          }
          :global(.marketplace-page .product-primary-details .product-brand) {
            margin:0 !important;
            font-size:9px !important;
            line-height:1.1 !important;
            font-weight:850 !important;
          }
          :global(.marketplace-page .product-primary-details h3) {
            margin:0 !important;
            font-size:clamp(10px,2.9vw,13px) !important;
            line-height:1.12 !important;
            font-weight:850 !important;
            overflow-wrap:anywhere !important;
          }
          :global(.marketplace-page .product-primary-details .product-condition-tags) {
            display:flex !important;
            flex-flow:row wrap !important;
            align-items:center !important;
            gap:3px !important;
            width:100% !important;
            margin:0 !important;
          }
          :global(.marketplace-page .product-primary-details .product-condition-badge),
          :global(.marketplace-page .product-primary-details .product-selling-tag) {
            display:inline-flex !important;
            align-items:center !important;
            justify-content:center !important;
            min-width:0 !important;
            min-height:20px !important;
            margin:0 !important;
            padding:3px 5px !important;
            border:1px solid #8db7df !important;
            border-radius:999px !important;
            background:#edf5ff !important;
            color:#244b72 !important;
            font-size:8px !important;
            line-height:1 !important;
            font-weight:750 !important;
            white-space:nowrap !important;
          }
          :global(.marketplace-page .product-primary-details .product-size-pill) {
            display:block !important;
            width:100% !important;
            min-width:0 !important;
            margin:0 !important;
            padding:5px !important;
            border:1px solid #397ed0 !important;
            border-radius:7px !important;
            background:#e8f3ff !important;
            color:#214b75 !important;
            font-size:8px !important;
            line-height:1.2 !important;
            font-weight:750 !important;
            overflow-wrap:anywhere !important;
            box-sizing:border-box !important;
          }
          :global(.marketplace-page .product-card > .product-secondary-details) {
            display:grid !important;
            grid-template-columns:minmax(0,1fr) minmax(0,1fr) !important;
            align-items:center !important;
            gap:5px !important;
            width:100% !important;
            min-width:0 !important;
            margin:0 !important;
            padding:6px 0 0 !important;
            border-top:1px solid #e3eaf2 !important;
            box-sizing:border-box !important;
          }
          :global(.marketplace-page .product-secondary-details .product-bottom-compact) {
            grid-column:1 / -1 !important;
            display:grid !important;
            grid-template-columns:minmax(0,1fr) minmax(0,1fr) !important;
            align-items:center !important;
            gap:4px !important;
            width:100% !important;
            margin:0 !important;
            padding:0 0 2px !important;
            border:0 !important;
          }
          :global(.marketplace-page .product-bottom-compact .price-label) {
            display:block !important;
            margin:0 0 2px !important;
            font-size:8px !important;
            line-height:1 !important;
          }
          :global(.marketplace-page .product-bottom-compact .product-price) {
            margin:0 !important;
            font-size:clamp(14px,4vw,18px) !important;
            line-height:1.05 !important;
            font-weight:900 !important;
            white-space:nowrap !important;
          }
          :global(.marketplace-page .product-bottom-compact .seller-identity-main) {
            display:grid !important;
            grid-template-columns:24px minmax(0,1fr) !important;
            align-items:center !important;
            gap:4px !important;
            min-width:0 !important;
          }
          :global(.marketplace-page .product-bottom-compact .seller-avatar-mini) {
            width:24px !important;
            height:24px !important;
            min-width:24px !important;
          }
          :global(.marketplace-page .product-bottom-compact .seller-profile-name) {
            display:-webkit-box !important;
            -webkit-box-orient:vertical !important;
            -webkit-line-clamp:2 !important;
            overflow:hidden !important;
            overflow-wrap:anywhere !important;
            font-size:8px !important;
            line-height:1.1 !important;
          }
          :global(.marketplace-page .product-secondary-details .seller-transaction-badges) {
            grid-column:1 / -1 !important;
            display:grid !important;
            grid-template-columns:repeat(2,minmax(0,1fr)) !important;
            gap:4px !important;
            width:100% !important;
            margin:0 !important;
          }
          :global(.marketplace-page .product-secondary-details .seller-transaction-badge) {
            display:flex !important;
            align-items:center !important;
            justify-content:center !important;
            min-width:0 !important;
            min-height:27px !important;
            padding:4px 2px !important;
            border-radius:999px !important;
            font-size:8px !important;
            gap:2px !important;
            white-space:nowrap !important;
          }
          :global(.marketplace-page .product-secondary-details .seller-transaction-check) { font-size:10px !important; }
          :global(.marketplace-page .product-secondary-details .listing-couriers) {
            grid-column:1 / -1 !important;
            width:100% !important;
            min-width:0 !important;
            margin:0 !important;
            padding:6px !important;
            border-radius:9px !important;
            box-sizing:border-box !important;
          }
          :global(.marketplace-page .product-secondary-details .listing-couriers-heading) {
            margin:0 0 5px !important;
            padding:0 0 4px !important;
            font-size:8px !important;
            line-height:1.1 !important;
          }
          :global(.marketplace-page .product-secondary-details .listing-courier-chips) {
            display:flex !important;
            flex-flow:row nowrap !important;
            align-items:center !important;
            gap:4px !important;
            width:100% !important;
            min-width:0 !important;
            margin:0 !important;
            padding:0 0 2px !important;
            overflow-x:auto !important;
            overflow-y:hidden !important;
            white-space:nowrap !important;
            scrollbar-width:none !important;
            -webkit-overflow-scrolling:touch !important;
          }
          :global(.marketplace-page .product-secondary-details .listing-courier-chips::-webkit-scrollbar) { display:none !important; }
          :global(.marketplace-page .product-secondary-details .listing-courier-chip) {
            flex:0 0 auto !important;
            min-height:22px !important;
            margin:0 !important;
            padding:4px 6px !important;
            border-radius:7px !important;
            font-size:8px !important;
            white-space:nowrap !important;
          }
          :global(.marketplace-page .product-secondary-details > .seller-stock-action) {
            order:1 !important;
            grid-column:1 !important;
          }
          :global(.marketplace-page .product-secondary-details > a.message-seller-btn-messenger),
          :global(.marketplace-page .product-secondary-details > span.message-seller-btn) {
            order:2 !important;
            grid-column:2 !important;
          }
          :global(.marketplace-page .product-secondary-details > a.message-seller-btn-messenger),
          :global(.marketplace-page .product-secondary-details > .seller-stock-action),
          :global(.marketplace-page .product-secondary-details > span.message-seller-btn) {
            display:flex !important;
            align-items:center !important;
            justify-content:center !important;
            width:100% !important;
            min-width:0 !important;
            min-height:34px !important;
            margin:0 !important;
            padding:5px 3px !important;
            border-radius:8px !important;
            box-sizing:border-box !important;
            font-size:8px !important;
            line-height:1.1 !important;
            font-weight:800 !important;
            gap:3px !important;
            white-space:nowrap !important;
          }
          :global(.marketplace-page .product-secondary-details .messenger-logo) {
            width:13px !important;
            height:13px !important;
            flex-basis:13px !important;
          }
          :global(.marketplace-page .product-secondary-details > div:last-child) {
            grid-column:1 / -1 !important;
            display:flex !important;
            justify-content:center !important;
            width:100% !important;
            margin:0 !important;
          }
          :global(.marketplace-page .product-secondary-details .report-listing-btn) {
            margin:0 auto !important;
            padding:2px 4px !important;
            font-size:8px !important;
          }
        }
        @media (max-width:380px) {
          :global(.marketplace-page .product-grid) { gap:7px !important; }
          :global(.marketplace-page .product-card) { padding-left:5px !important; padding-right:5px !important; }
          :global(.marketplace-page .product-card > .product-top-row) { gap:4px !important; }
          :global(.marketplace-page .product-primary-details h3) { font-size:10px !important; }
        }


        /* Final compact landscape card refinement: keep photo and details side-by-side,
           while reducing the vertical footprint of every listing. */
        @media (max-width:640px) {
          :global(.marketplace-page .product-card) {
            padding:27px 6px 6px !important;
            gap:5px !important;
            border-width:1.5px !important;
            border-radius:12px !important;
          }
          :global(.marketplace-page .product-card > .product-top-row) {
            grid-template-columns:minmax(0,1fr) minmax(0,1.12fr) !important;
            align-items:center !important;
            gap:5px !important;
          }
          :global(.marketplace-page .product-card .product-photo-wrap) {
            aspect-ratio:1 / 1 !important;
            padding:2px !important;
            border-radius:8px !important;
          }
          :global(.marketplace-page .product-primary-details) { gap:3px !important; }
          :global(.marketplace-page .product-primary-details .product-brand) { font-size:8px !important; }
          :global(.marketplace-page .product-primary-details h3) {
            font-size:clamp(10px,2.7vw,12px) !important;
            line-height:1.08 !important;
          }
          :global(.marketplace-page .product-primary-details .product-condition-tags) {
            gap:3px !important;
          }
          :global(.marketplace-page .product-primary-details .product-condition-badge),
          :global(.marketplace-page .product-primary-details .product-selling-tag) {
            min-height:18px !important;
            padding:3px 5px !important;
            font-size:7px !important;
          }
          :global(.marketplace-page .product-primary-details .product-size-pill) {
            padding:4px 5px !important;
            font-size:7.5px !important;
            line-height:1.12 !important;
          }
          :global(.marketplace-page .product-card > .product-secondary-details) {
            gap:5px !important;
            padding-top:5px !important;
          }
          :global(.marketplace-page .product-secondary-details .product-bottom-compact) {
            grid-template-columns:minmax(0,1fr) minmax(0,1fr) !important;
            gap:3px !important;
            padding-bottom:1px !important;
          }
          :global(.marketplace-page .product-bottom-compact .price-label) {
            font-size:7px !important;
            margin-bottom:1px !important;
          }
          :global(.marketplace-page .product-bottom-compact .product-price) {
            font-size:clamp(13px,3.7vw,16px) !important;
            letter-spacing:-.4px !important;
          }
          :global(.marketplace-page .product-bottom-compact .seller-identity-main) {
            grid-template-columns:20px minmax(0,1fr) !important;
            gap:3px !important;
          }
          :global(.marketplace-page .product-bottom-compact .seller-avatar-mini) {
            width:20px !important;
            height:20px !important;
            min-width:20px !important;
          }
          :global(.marketplace-page .product-bottom-compact .seller-profile-name) {
            font-size:7px !important;
            line-height:1.05 !important;
            overflow-wrap:anywhere !important;
          }
          :global(.marketplace-page .product-secondary-details .seller-transaction-badges) {
            gap:4px !important;
          }
          :global(.marketplace-page .product-secondary-details .seller-transaction-badge) {
            min-height:25px !important;
            padding:3px 2px !important;
            font-size:7px !important;
            gap:2px !important;
          }
          :global(.marketplace-page .product-secondary-details .seller-transaction-check) {
            font-size:9px !important;
          }
          :global(.marketplace-page .product-secondary-details .listing-couriers) {
            padding:5px !important;
            border-radius:8px !important;
          }
          :global(.marketplace-page .product-secondary-details .listing-couriers-heading) {
            margin-bottom:4px !important;
            padding-bottom:3px !important;
            font-size:7px !important;
          }
          :global(.marketplace-page .product-secondary-details .listing-courier-chips) {
            gap:3px !important;
          }
          :global(.marketplace-page .product-secondary-details .listing-courier-chip) {
            min-height:20px !important;
            padding:3px 5px !important;
            font-size:7px !important;
          }
          :global(.marketplace-page .product-secondary-details > a.message-seller-btn-messenger),
          :global(.marketplace-page .product-secondary-details > .seller-stock-action),
          :global(.marketplace-page .product-secondary-details > span.message-seller-btn) {
            min-height:31px !important;
            padding:4px 2px !important;
            gap:2px !important;
            font-size:7px !important;
            letter-spacing:-.15px !important;
            overflow:hidden !important;
          }
          :global(.marketplace-page .product-secondary-details .messenger-logo),
          :global(.marketplace-page .product-secondary-details .seller-stock-action svg) {
            width:11px !important;
            height:11px !important;
            flex:0 0 11px !important;
          }
          :global(.marketplace-page .product-secondary-details .message-arrow) {
            display:none !important;
          }
          :global(.marketplace-page .product-secondary-details .report-listing-btn) {
            padding:1px 3px !important;
            font-size:7px !important;
          }
        }
        @media (max-width:380px) {
          :global(.marketplace-page .product-card > .product-top-row) {
            grid-template-columns:minmax(0,.95fr) minmax(0,1.05fr) !important;
            gap:4px !important;
          }
          :global(.marketplace-page .product-primary-details h3) { font-size:10px !important; }
          :global(.marketplace-page .product-secondary-details > a.message-seller-btn-messenger),
          :global(.marketplace-page .product-secondary-details > .seller-stock-action),
          :global(.marketplace-page .product-secondary-details > span.message-seller-btn) {
            font-size:6.5px !important;
          }
        }


        /* Single-column landscape product cards — approved mobile reference */
        @media (max-width:640px) {
          :global(.marketplace-page .product-grid) {
            display:grid !important;
            grid-template-columns:minmax(0,1fr) !important;
            gap:9px !important;
          }
          :global(.marketplace-page .product-card) {
            position:relative !important;
            display:grid !important;
            grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1.08fr) !important;
            grid-template-rows:repeat(5,minmax(0,auto)) !important;
            grid-template-areas:
              "photo info trust"
              "photo price courier"
              "photo price stock"
              "photo price message"
              "photo price report" !important;
            align-items:center !important;
            column-gap:8px !important;
            row-gap:4px !important;
            width:100% !important;
            min-width:0 !important;
            padding:10px 8px !important;
            border:1.5px solid #1764d2 !important;
            border-radius:14px !important;
            background:#fff !important;
            box-sizing:border-box !important;
            overflow:hidden !important;
          }
          :global(.marketplace-page .product-card > .approved-pill) {
            position:absolute !important;
            top:10px !important;
            left:10px !important;
            z-index:3 !important;
            min-height:22px !important;
            margin:0 !important;
            padding:4px 8px !important;
            border-radius:999px !important;
            font-size:8px !important;
            line-height:1 !important;
          }
          :global(.marketplace-page .product-card > .product-top-row),
          :global(.marketplace-page .product-card > .product-secondary-details) {
            display:contents !important;
          }
          :global(.marketplace-page .product-card .product-photo-wrap) {
            grid-area:photo !important;
            display:flex !important;
            align-items:center !important;
            justify-content:center !important;
            width:100% !important;
            height:auto !important;
            min-height:0 !important;
            max-height:none !important;
            aspect-ratio:1.08 / 1 !important;
            margin:0 !important;
            padding:3px !important;
            border:1px solid #e1e8f0 !important;
            border-radius:10px !important;
            background:#f3f6fa !important;
            overflow:hidden !important;
            box-sizing:border-box !important;
          }
          :global(.marketplace-page .product-card .product-photo-wrap .product-photo),
          :global(.marketplace-page .product-card .product-photo-gallery-item) {
            display:block !important;
            width:100% !important;
            height:100% !important;
            max-width:100% !important;
            max-height:100% !important;
            object-fit:contain !important;
            object-position:center !important;
          }
          :global(.marketplace-page .product-card .product-primary-details) {
            grid-area:info !important;
            display:flex !important;
            flex-direction:column !important;
            align-items:flex-start !important;
            justify-content:center !important;
            min-width:0 !important;
            width:100% !important;
            margin:0 !important;
            padding:0 !important;
            gap:4px !important;
            text-align:left !important;
          }
          :global(.marketplace-page .product-primary-details .product-brand) {
            margin:0 !important;
            font-size:9px !important;
            line-height:1.1 !important;
            font-weight:850 !important;
          }
          :global(.marketplace-page .product-primary-details h3) {
            margin:0 !important;
            font-size:clamp(11px,3vw,14px) !important;
            line-height:1.12 !important;
            font-weight:850 !important;
            overflow-wrap:anywhere !important;
          }
          :global(.marketplace-page .product-primary-details .product-condition-tags) {
            display:flex !important;
            flex-flow:row wrap !important;
            align-items:center !important;
            gap:3px !important;
            width:100% !important;
            margin:0 !important;
          }
          :global(.marketplace-page .product-primary-details .product-condition-badge),
          :global(.marketplace-page .product-primary-details .product-selling-tag) {
            display:inline-flex !important;
            align-items:center !important;
            justify-content:center !important;
            min-width:0 !important;
            min-height:20px !important;
            margin:0 !important;
            padding:3px 5px !important;
            border:1px solid #8db7df !important;
            border-radius:999px !important;
            background:#edf5ff !important;
            color:#244b72 !important;
            font-size:7.5px !important;
            line-height:1 !important;
            font-weight:750 !important;
            white-space:nowrap !important;
          }
          :global(.marketplace-page .product-primary-details .product-size-pill) {
            display:block !important;
            width:100% !important;
            min-width:0 !important;
            margin:0 !important;
            padding:5px !important;
            border:1px solid #397ed0 !important;
            border-radius:8px !important;
            background:#e8f3ff !important;
            color:#214b75 !important;
            font-size:8px !important;
            line-height:1.2 !important;
            font-weight:750 !important;
            overflow-wrap:anywhere !important;
            box-sizing:border-box !important;
          }
          :global(.marketplace-page .product-secondary-details .product-bottom-compact) {
            grid-area:price !important;
            display:flex !important;
            flex-direction:column !important;
            align-items:flex-start !important;
            justify-content:center !important;
            gap:6px !important;
            width:100% !important;
            min-width:0 !important;
            margin:0 !important;
            padding:0 !important;
            border:0 !important;
          }
          :global(.marketplace-page .product-bottom-compact .price-label) {
            display:block !important;
            margin:0 0 2px !important;
            font-size:8px !important;
            line-height:1 !important;
          }
          :global(.marketplace-page .product-bottom-compact .product-price) {
            margin:0 !important;
            color:#c91620 !important;
            font-size:clamp(17px,4.8vw,22px) !important;
            line-height:1.05 !important;
            font-weight:900 !important;
            white-space:nowrap !important;
          }
          :global(.marketplace-page .product-bottom-compact .seller-identity),
          :global(.marketplace-page .product-bottom-compact .seller-identity-main) {
            display:flex !important;
            align-items:center !important;
            gap:5px !important;
            min-width:0 !important;
            width:100% !important;
          }
          :global(.marketplace-page .product-bottom-compact .seller-avatar-mini) {
            width:25px !important;
            height:25px !important;
            min-width:25px !important;
            flex:0 0 25px !important;
          }
          :global(.marketplace-page .product-bottom-compact .seller-profile-name) {
            display:-webkit-box !important;
            -webkit-box-orient:vertical !important;
            -webkit-line-clamp:2 !important;
            overflow:hidden !important;
            overflow-wrap:anywhere !important;
            font-size:8px !important;
            line-height:1.1 !important;
            font-weight:750 !important;
          }
          :global(.marketplace-page .product-secondary-details .seller-transaction-badges) {
            grid-area:trust !important;
            display:flex !important;
            flex-flow:row nowrap !important;
            align-items:center !important;
            justify-content:flex-end !important;
            gap:4px !important;
            width:100% !important;
            min-width:0 !important;
            margin:0 !important;
          }
          :global(.marketplace-page .product-secondary-details .seller-transaction-badge) {
            display:inline-flex !important;
            align-items:center !important;
            justify-content:center !important;
            min-width:0 !important;
            min-height:25px !important;
            padding:4px 3px !important;
            border-radius:999px !important;
            font-size:7px !important;
            line-height:1 !important;
            gap:2px !important;
            white-space:nowrap !important;
          }
          :global(.marketplace-page .product-secondary-details .seller-transaction-check) {
            font-size:9px !important;
          }
          :global(.marketplace-page .product-secondary-details .listing-couriers) {
            grid-area:courier !important;
            display:block !important;
            width:100% !important;
            min-width:0 !important;
            margin:0 !important;
            padding:5px !important;
            border:1px solid #d6e0eb !important;
            border-radius:8px !important;
            background:#f3f7fc !important;
            box-sizing:border-box !important;
          }
          :global(.marketplace-page .product-secondary-details .listing-couriers-heading) {
            margin:0 0 4px !important;
            padding:0 !important;
            border:0 !important;
            font-size:7px !important;
            line-height:1.1 !important;
          }
          :global(.marketplace-page .product-secondary-details .listing-courier-chips) {
            display:flex !important;
            flex-flow:row nowrap !important;
            align-items:center !important;
            gap:3px !important;
            width:100% !important;
            min-width:0 !important;
            margin:0 !important;
            padding:0 0 2px !important;
            overflow-x:auto !important;
            overflow-y:hidden !important;
            white-space:nowrap !important;
            scrollbar-width:none !important;
            -webkit-overflow-scrolling:touch !important;
          }
          :global(.marketplace-page .product-secondary-details .listing-courier-chips::-webkit-scrollbar) { display:none !important; }
          :global(.marketplace-page .product-secondary-details .listing-courier-chip) {
            flex:0 0 auto !important;
            min-height:20px !important;
            margin:0 !important;
            padding:3px 5px !important;
            border-radius:6px !important;
            font-size:7px !important;
            white-space:nowrap !important;
          }
          :global(.marketplace-page .product-secondary-details > .seller-stock-action) {
            grid-area:stock !important;
            display:flex !important;
            align-items:center !important;
            justify-content:center !important;
            width:100% !important;
            min-width:0 !important;
            min-height:29px !important;
            margin:0 !important;
            padding:4px 3px !important;
            border-radius:8px !important;
            box-sizing:border-box !important;
            font-size:8px !important;
            line-height:1.1 !important;
            font-weight:800 !important;
            gap:4px !important;
            white-space:nowrap !important;
          }
          :global(.marketplace-page .product-secondary-details > a.message-seller-btn-messenger),
          :global(.marketplace-page .product-secondary-details > span.message-seller-btn) {
            grid-area:message !important;
            display:flex !important;
            align-items:center !important;
            justify-content:center !important;
            width:100% !important;
            min-width:0 !important;
            min-height:31px !important;
            margin:0 !important;
            padding:4px 3px !important;
            border-radius:8px !important;
            box-sizing:border-box !important;
            font-size:8px !important;
            line-height:1.1 !important;
            font-weight:800 !important;
            gap:4px !important;
            white-space:nowrap !important;
          }
          :global(.marketplace-page .product-secondary-details .messenger-logo),
          :global(.marketplace-page .product-secondary-details .seller-stock-action svg) {
            width:13px !important;
            height:13px !important;
            flex:0 0 13px !important;
          }
          :global(.marketplace-page .product-secondary-details .message-arrow) {
            display:none !important;
          }
          :global(.marketplace-page .product-secondary-details > div:last-child) {
            grid-area:report !important;
            display:flex !important;
            align-items:center !important;
            justify-content:center !important;
            width:100% !important;
            margin:0 !important;
          }
          :global(.marketplace-page .product-secondary-details .report-listing-btn) {
            margin:0 auto !important;
            padding:1px 3px !important;
            font-size:7px !important;
          }
        }
        @media (max-width:380px) {
          :global(.marketplace-page .product-card) {
            grid-template-columns:minmax(0,.95fr) minmax(0,.95fr) minmax(0,1.1fr) !important;
            column-gap:5px !important;
            padding:8px 6px !important;
          }
          :global(.marketplace-page .product-primary-details h3) { font-size:10px !important; }
          :global(.marketplace-page .product-secondary-details .seller-transaction-badge) {
            font-size:6.5px !important;
            padding-left:2px !important;
            padding-right:2px !important;
          }
          :global(.marketplace-page .product-secondary-details > .seller-stock-action),
          :global(.marketplace-page .product-secondary-details > a.message-seller-btn-messenger),
          :global(.marketplace-page .product-secondary-details > span.message-seller-btn) {
            font-size:7px !important;
            gap:2px !important;
          }
        }


        /* Clean single-column landscape cards: preserve every listing detail without tall empty areas. */
        @media (max-width:640px) {
          :global(.marketplace-page .product-grid) {
            display:grid !important;
            grid-template-columns:minmax(0,1fr) !important;
            gap:10px !important;
          }
          :global(.marketplace-page .product-card) {
            position:relative !important;
            display:flex !important;
            flex-direction:column !important;
            align-items:stretch !important;
            gap:7px !important;
            width:100% !important;
            min-width:0 !important;
            margin:0 !important;
            padding:30px 9px 9px !important;
            border:1.5px solid #1764d2 !important;
            border-radius:13px !important;
            background:#fff !important;
            box-sizing:border-box !important;
            overflow:hidden !important;
          }
          :global(.marketplace-page .product-card > .approved-pill) {
            position:absolute !important;
            top:7px !important;
            left:9px !important;
            z-index:2 !important;
            display:inline-flex !important;
            align-items:center !important;
            min-height:20px !important;
            margin:0 !important;
            padding:4px 8px !important;
            border-radius:999px !important;
            font-size:8px !important;
            line-height:1 !important;
          }
          :global(.marketplace-page .product-card > .product-top-row) {
            display:grid !important;
            grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr) !important;
            align-items:center !important;
            gap:9px !important;
            width:100% !important;
            min-width:0 !important;
            margin:0 !important;
            padding:0 !important;
          }
          :global(.marketplace-page .product-card .product-photo-wrap) {
            display:flex !important;
            align-items:center !important;
            justify-content:center !important;
            width:100% !important;
            min-width:0 !important;
            height:auto !important;
            min-height:0 !important;
            aspect-ratio:1.2 / 1 !important;
            margin:0 !important;
            padding:3px !important;
            border:1px solid #e2eaf3 !important;
            border-radius:9px !important;
            background:#f3f6fa !important;
            overflow:hidden !important;
            box-sizing:border-box !important;
          }
          :global(.marketplace-page .product-card .product-photo-wrap > .product-photo),
          :global(.marketplace-page .product-card .product-photo-gallery-item) {
            display:block !important;
            width:100% !important;
            height:100% !important;
            max-width:100% !important;
            max-height:100% !important;
            object-fit:contain !important;
            object-position:center !important;
          }
          :global(.marketplace-page .product-card .product-primary-details) {
            display:flex !important;
            flex-direction:column !important;
            align-items:flex-start !important;
            justify-content:center !important;
            gap:4px !important;
            min-width:0 !important;
            width:100% !important;
            margin:0 !important;
            padding:0 !important;
            text-align:left !important;
          }
          :global(.marketplace-page .product-primary-details .product-brand) {
            margin:0 !important;
            color:#34729f !important;
            font-size:9px !important;
            line-height:1.1 !important;
            font-weight:850 !important;
          }
          :global(.marketplace-page .product-primary-details h3) {
            margin:0 !important;
            font-size:clamp(13px,3.8vw,16px) !important;
            line-height:1.15 !important;
            font-weight:850 !important;
            overflow-wrap:anywhere !important;
          }
          :global(.marketplace-page .product-primary-details .product-condition-tags) {
            display:flex !important;
            flex-flow:row wrap !important;
            align-items:center !important;
            gap:4px !important;
            width:100% !important;
            margin:0 !important;
          }
          :global(.marketplace-page .product-primary-details .product-condition-badge),
          :global(.marketplace-page .product-primary-details .product-selling-tag) {
            display:inline-flex !important;
            align-items:center !important;
            justify-content:center !important;
            min-width:0 !important;
            min-height:21px !important;
            margin:0 !important;
            padding:4px 7px !important;
            border:1px solid #9bbbd6 !important;
            border-radius:999px !important;
            background:#eef6fc !important;
            color:#34536c !important;
            font-size:8px !important;
            line-height:1 !important;
            font-weight:750 !important;
            white-space:nowrap !important;
          }
          :global(.marketplace-page .product-primary-details .product-size-pill) {
            display:block !important;
            width:100% !important;
            min-width:0 !important;
            margin:0 !important;
            padding:6px 8px !important;
            border:1px solid #4b8bc4 !important;
            border-radius:8px !important;
            background:#edf5fd !important;
            color:#294d6b !important;
            font-size:9px !important;
            line-height:1.2 !important;
            font-weight:750 !important;
            overflow-wrap:anywhere !important;
            box-sizing:border-box !important;
          }
          :global(.marketplace-page .product-card > .product-secondary-details) {
            display:grid !important;
            grid-template-columns:minmax(0,1fr) minmax(0,1fr) !important;
            align-items:center !important;
            gap:7px !important;
            width:100% !important;
            min-width:0 !important;
            margin:0 !important;
            padding:7px 0 0 !important;
            border-top:1px solid #e5ebf2 !important;
            box-sizing:border-box !important;
          }
          :global(.marketplace-page .product-secondary-details .product-bottom-compact) {
            grid-column:1 / -1 !important;
            display:grid !important;
            grid-template-columns:minmax(0,1fr) minmax(0,1fr) !important;
            align-items:center !important;
            gap:8px !important;
            width:100% !important;
            margin:0 !important;
            padding:0 !important;
            border:0 !important;
          }
          :global(.marketplace-page .product-bottom-compact .price-label) {
            display:block !important;
            margin:0 0 2px !important;
            font-size:8px !important;
            line-height:1 !important;
          }
          :global(.marketplace-page .product-bottom-compact .product-price) {
            margin:0 !important;
            color:#c91620 !important;
            font-size:clamp(18px,5vw,22px) !important;
            line-height:1.05 !important;
            font-weight:900 !important;
            white-space:nowrap !important;
          }
          :global(.marketplace-page .product-bottom-compact .seller-identity-main) {
            display:flex !important;
            align-items:center !important;
            gap:6px !important;
            min-width:0 !important;
          }
          :global(.marketplace-page .product-bottom-compact .seller-avatar-mini) {
            width:27px !important;
            height:27px !important;
            min-width:27px !important;
            flex:0 0 27px !important;
          }
          :global(.marketplace-page .product-bottom-compact .seller-profile-name) {
            display:-webkit-box !important;
            -webkit-box-orient:vertical !important;
            -webkit-line-clamp:2 !important;
            overflow:hidden !important;
            overflow-wrap:anywhere !important;
            font-size:9px !important;
            line-height:1.15 !important;
            font-weight:800 !important;
          }
          :global(.marketplace-page .product-secondary-details .seller-transaction-badges) {
            grid-column:1 / -1 !important;
            display:flex !important;
            flex-flow:row nowrap !important;
            align-items:center !important;
            gap:6px !important;
            width:100% !important;
            margin:0 !important;
          }
          :global(.marketplace-page .product-secondary-details .seller-transaction-badge) {
            display:inline-flex !important;
            align-items:center !important;
            justify-content:center !important;
            min-width:0 !important;
            min-height:28px !important;
            padding:5px 10px !important;
            border-radius:999px !important;
            font-size:9px !important;
            line-height:1 !important;
            gap:4px !important;
            white-space:nowrap !important;
          }
          :global(.marketplace-page .product-secondary-details .listing-couriers) {
            grid-column:1 / -1 !important;
            display:block !important;
            width:100% !important;
            min-width:0 !important;
            margin:0 !important;
            padding:7px 8px !important;
            border:1px solid #dce5ef !important;
            border-radius:9px !important;
            background:#f5f8fc !important;
            box-sizing:border-box !important;
          }
          :global(.marketplace-page .product-secondary-details .listing-couriers-heading) {
            margin:0 0 5px !important;
            padding:0 !important;
            font-size:9px !important;
            line-height:1.1 !important;
          }
          :global(.marketplace-page .product-secondary-details .listing-courier-chips) {
            display:flex !important;
            flex-flow:row nowrap !important;
            align-items:center !important;
            gap:5px !important;
            width:100% !important;
            min-width:0 !important;
            margin:0 !important;
            padding:0 0 2px !important;
            overflow-x:auto !important;
            overflow-y:hidden !important;
            white-space:nowrap !important;
            scrollbar-width:none !important;
            -webkit-overflow-scrolling:touch !important;
          }
          :global(.marketplace-page .product-secondary-details .listing-courier-chips::-webkit-scrollbar) { display:none !important; }
          :global(.marketplace-page .product-secondary-details .listing-courier-chip) {
            flex:0 0 auto !important;
            min-height:25px !important;
            margin:0 !important;
            padding:5px 8px !important;
            border-radius:7px !important;
            font-size:9px !important;
            white-space:nowrap !important;
          }
          :global(.marketplace-page .product-secondary-details > .seller-stock-action) {
            grid-column:1 !important;
            display:flex !important;
            align-items:center !important;
            justify-content:center !important;
            width:100% !important;
            min-width:0 !important;
            min-height:39px !important;
            margin:0 !important;
            padding:6px 5px !important;
            border-radius:9px !important;
            box-sizing:border-box !important;
            font-size:9px !important;
            line-height:1.1 !important;
            font-weight:850 !important;
            gap:5px !important;
            white-space:nowrap !important;
          }
          :global(.marketplace-page .product-secondary-details > a.message-seller-btn-messenger),
          :global(.marketplace-page .product-secondary-details > span.message-seller-btn) {
            grid-column:2 !important;
            display:flex !important;
            align-items:center !important;
            justify-content:center !important;
            width:100% !important;
            min-width:0 !important;
            min-height:39px !important;
            margin:0 !important;
            padding:6px 5px !important;
            border-radius:9px !important;
            box-sizing:border-box !important;
            font-size:9px !important;
            line-height:1.1 !important;
            font-weight:850 !important;
            gap:5px !important;
            white-space:nowrap !important;
          }
          :global(.marketplace-page .product-secondary-details .messenger-logo),
          :global(.marketplace-page .product-secondary-details .seller-stock-action svg) {
            width:15px !important;
            height:15px !important;
            flex:0 0 15px !important;
          }
          :global(.marketplace-page .product-secondary-details .message-arrow) { display:none !important; }
          :global(.marketplace-page .product-secondary-details > div:last-child) {
            grid-column:1 / -1 !important;
            display:flex !important;
            align-items:center !important;
            justify-content:center !important;
            width:100% !important;
            margin:0 !important;
          }
          :global(.marketplace-page .product-secondary-details .report-listing-btn) {
            margin:0 auto !important;
            padding:2px 5px !important;
            font-size:8px !important;
          }
        }
        @media (max-width:380px) {
          :global(.marketplace-page .product-card > .product-top-row) { gap:6px !important; }
          :global(.marketplace-page .product-primary-details h3) { font-size:12px !important; }
          :global(.marketplace-page .product-secondary-details > .seller-stock-action),
          :global(.marketplace-page .product-secondary-details > a.message-seller-btn-messenger),
          :global(.marketplace-page .product-secondary-details > span.message-seller-btn) {
            font-size:8px !important;
            gap:3px !important;
          }
        }

      `}</style>
      <footer className="site-footer marketplace-footer-dark">
        <div className="marketplace-footer-inner">
          <div className="marketplace-footer-legal">
            <strong>© {new Date().getFullYear()} SOLE MARKET PH. All Rights Reserved.</strong>
            <p>Platform operated by SOLE MARKET PH.</p>
            <p>SOLE MARKET PH is an independent marketplace and is not affiliated with, endorsed by, or officially connected to any shoe brand, manufacturer, or trademark owner.</p>
            <p>All product names, logos, and trademarks are the property of their respective owners.</p>
          </div>
          <nav className="marketplace-footer-links" aria-label="Legal and support links">
            <Link href="/privacy" style={{color:"#174EA6",fontSize:12,fontWeight:800,textDecoration:"underline",textUnderlineOffset:4,lineHeight:1.5,whiteSpace:"nowrap"}}>Privacy Policy</Link>
            <Link href="/terms" style={{color:"#174EA6",fontSize:12,fontWeight:800,textDecoration:"underline",textUnderlineOffset:4,lineHeight:1.5,whiteSpace:"nowrap"}}>Terms</Link>
            <Link href="/community-guidelines" style={{color:"#174EA6",fontSize:12,fontWeight:800,textDecoration:"underline",textUnderlineOffset:4,lineHeight:1.5,whiteSpace:"nowrap"}}>Community Guidelines</Link>
            <Link href="/support" style={{color:"#174EA6",fontSize:12,fontWeight:800,textDecoration:"underline",textUnderlineOffset:4,lineHeight:1.5,whiteSpace:"nowrap"}}>Support</Link>
            <Link href="/account-deletion" style={{color:"#174EA6",fontSize:12,fontWeight:800,textDecoration:"underline",textUnderlineOffset:4,lineHeight:1.5,whiteSpace:"nowrap"}}>Account Deletion</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
