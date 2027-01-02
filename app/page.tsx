"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { SoleTalkMenuButton } from "@/app/components/sole-talk-menu";
import { trackMarketplaceEvent } from "@/lib/analytics";
import { fetchPHCityMunicipalities, normalizeLocationName } from "@/lib/philippine-locations";
import { convertBrandSize, formatBrandDisplaySize, getBrandSizeSource, type ShoeSizeDisplay } from "@/lib/shoe-size-charts";

type VoiceRecognitionResultEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type VoiceRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: VoiceRecognitionResultEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type VoiceRecognitionConstructor = new () => VoiceRecognitionLike;

type Announcement = { id: string; title: string; body: string; url: string; created_at: string };
type PublicSellerAvatarRow = { seller_id: string; avatar_url?: string | null; messenger_url?: string | null; contact_phone?: string | null; contact_email?: string | null; contact_hotline?: string | null; contact_instagram_url?: string | null; contact_viber_url?: string | null; video_call_open?: boolean | null; vouch_verification_open?: boolean | null; };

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
  srp_price?: number | null;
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
  seller_contact_phone?: string | null;
  seller_contact_email?: string | null;
  seller_contact_hotline?: string | null;
  seller_contact_instagram_url?: string | null;
  seller_contact_viber_url?: string | null;
  created_at?: string;
  product_images?: { image_url: string; sort_order: number }[];
};

export default function Home() {
  const [showAbout, setShowAbout] = useState(false);
  const [imageViewer, setImageViewer] = useState<{ images: string[]; index: number; title: string } | null>(null);
  const [imageZoom, setImageZoom] = useState(1);
  const imageTouchStartX = useRef<number | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [blockedSellerIds, setBlockedSellerIds] = useState<string[]>([]);
  const [sellerMemberships, setSellerMemberships] = useState<Record<string, "silver" | "gold">>({});
  const [query, setQuery] = useState("");
  const [isVoiceSearching, setIsVoiceSearching] = useState(false);
  const voiceRecognitionRef = useRef<VoiceRecognitionLike | null>(null);
  const [showVisualSearch, setShowVisualSearch] = useState(false);
  const [visualSearchPreview, setVisualSearchPreview] = useState("");
  const [visualSearchFileName, setVisualSearchFileName] = useState("");
  const [visualSearchStatus, setVisualSearchStatus] = useState("");
  const [visualSearchFile, setVisualSearchFile] = useState<File | null>(null);
  const [visualSearchLoading, setVisualSearchLoading] = useState(false);
  const [visualSearchProductIds, setVisualSearchProductIds] = useState<string[]>([]);
  const [visualSearchModel, setVisualSearchModel] = useState("");
  const visualSearchInputRef = useRef<HTMLInputElement | null>(null);
  const [category, setCategory] = useState("All");
  const [province, setProvince] = useState("All Provinces");
  const [cityMunicipality, setCityMunicipality] = useState("All Cities / Municipalities");
  const [sellerProvinceById, setSellerProvinceById] = useState<Record<string, string>>({});
  const [sellerCityById, setSellerCityById] = useState<Record<string, string>>({});
  const [sellerLocationById, setSellerLocationById] = useState<Record<string, string>>({});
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
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [brandFilter, setBrandFilter] = useState("All Brands");
  const [sidebarBrands, setSidebarBrands] = useState<string[]>([]);
  const [sidebarConditions, setSidebarConditions] = useState<string[]>([]);
  const [sidebarCategories, setSidebarCategories] = useState<string[]>([]);
  const [sidebarOpenGroups, setSidebarOpenGroups] = useState<Record<string, boolean>>({ brand: true, condition: true, type: true, size: false, price: false, location: false });
  const [showAllSidebarBrands, setShowAllSidebarBrands] = useState(false);
  const [showAllSidebarConditions, setShowAllSidebarConditions] = useState(false);
  const [showAllSidebarTypes, setShowAllSidebarTypes] = useState(false);
  const [showMarketplaceSidebar, setShowMarketplaceSidebar] = useState(false);
  const productGridRef = useRef<HTMLDivElement | null>(null);
  const [sizeFilter, setSizeFilter] = useState("");
  const [sizeDisplaySystems, setSizeDisplaySystems] = useState<Record<string, ShoeSizeDisplay>>({});
  const [conditionFilter, setConditionFilter] = useState("All Conditions");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [nearMeStatus, setNearMeStatus] = useState("");
  const [nearMeActive, setNearMeActive] = useState(false);
  const [heroSlide, setHeroSlide] = useState(0);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [sellerMenuProfile, setSellerMenuProfile] = useState<{ storeName: string; avatarUrl: string; verificationStatus: string; location: string }>({ storeName: "Your Seller Store", avatarUrl: "", verificationStatus: "", location: "" });
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [showTransactionReminder, setShowTransactionReminder] = useState(false);
  const [marketplaceChatSellerId, setMarketplaceChatSellerId] = useState<string | null>(null);
  const heroImages = [
    "https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=1600&q=85",
    "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1600&q=85",
    "https://images.unsplash.com/photo-1495555961986-6d4c1ecb7be3?auto=format&fit=crop&w=1600&q=85",
    "https://images.unsplash.com/photo-1523398002811-999ca8dec234?auto=format&fit=crop&w=1600&q=85",
    "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1600&q=85"
  ];

  useEffect(() => {
    const target = productGridRef.current;
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) => {
      setShowMarketplaceSidebar(entry.isIntersecting);
    }, { root: null, rootMargin: "0px 0px -12% 0px", threshold: 0.01 });
    observer.observe(target);
    return () => observer.disconnect();
  }, [loading]);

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
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!active) return;
      setIsLoggedIn(!!user);
      if (!user) {
        setSellerMenuProfile({ storeName: "Your Seller Store", avatarUrl: "", verificationStatus: "", location: "" });
        return;
      }
      const [{ data: profile }, { data: verification }] = await Promise.all([
        supabase.from("profiles").select("display_name,avatar_url,location").eq("id", user.id).maybeSingle(),
        supabase.from("seller_verifications").select("status").eq("seller_id", user.id).maybeSingle()
      ]);
      if (active) setSellerMenuProfile({
        storeName: profile?.display_name?.trim() || "Your Seller Store",
        avatarUrl: profile?.avatar_url || "",
        verificationStatus: verification?.status || "",
        location: profile?.location?.trim() || ""
      });
    };
    void loadAuth();
    const { data: authListener } = supabase?.auth.onAuthStateChange(() => { void loadAuth(); }) || { data: { subscription: null } };
    return () => { active = false; authListener?.subscription?.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!imageViewer) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setImageViewer(null);
      if (event.key === "ArrowRight") setImageViewer(current => current ? { ...current, index: (current.index + 1) % current.images.length } : current);
      if (event.key === "ArrowLeft") setImageViewer(current => current ? { ...current, index: (current.index - 1 + current.images.length) % current.images.length } : current);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [imageViewer]);

  const openImageViewer = (images: string[], title: string) => {
    const validImages = images.filter((url): url is string => typeof url === "string" && /^https?:\/\//i.test(url));
    if (!validImages.length) return;
    setImageZoom(1);
    setImageViewer({ images: validImages, index: 0, title });
  };

  const changeViewerImage = (direction: number) => {
    setImageZoom(1);
    setImageViewer(current => current ? { ...current, index: (current.index + direction + current.images.length) % current.images.length } : current);
  };

  useEffect(() => {
    const timer = window.setInterval(() => setHeroSlide(value => (value + 1) % heroImages.length), 3000);
    return () => window.clearInterval(timer);
  }, [heroImages.length]);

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
        const productRows = (data || []) as Product[];
        const avatarSellerIds = Array.from(new Set(productRows.map((row) => row.seller_id).filter(Boolean)));
        let avatarMap: Record<string, string> = {};
        let messengerMap: Record<string, string> = {};
        let videoCallMap: Record<string, boolean> = {};
        let vouchMap: Record<string, boolean> = {};
        let contactMap: Record<string, { phone?: string | null; email?: string | null; hotline?: string | null; instagram?: string | null; viber?: string | null;  }> = {};
        if (avatarSellerIds.length > 0) {
          const { data: avatarRows, error: avatarError } = await supabase.rpc("public_seller_avatars", { p_seller_ids: avatarSellerIds });
          if (!avatarError) {
            const publicAvatarRows = (avatarRows || []) as PublicSellerAvatarRow[];
            contactMap = Object.fromEntries(publicAvatarRows.map((row) => [row.seller_id, { phone: row.contact_phone, email: row.contact_email, hotline: row.contact_hotline, instagram: row.contact_instagram_url, viber: row.contact_viber_url,  }]));
            avatarMap = Object.fromEntries(publicAvatarRows.filter((row) => row.avatar_url).map((row) => [row.seller_id, row.avatar_url as string]));
            videoCallMap = Object.fromEntries(publicAvatarRows.map((row) => [row.seller_id, row.video_call_open === true]));
            vouchMap = Object.fromEntries(publicAvatarRows.map((row) => [row.seller_id, row.vouch_verification_open === true]));
            messengerMap = Object.fromEntries(
              publicAvatarRows.filter((row) => typeof row.messenger_url === "string" && row.messenger_url.trim()).map((row) => [row.seller_id, (row.messenger_url as string).trim()])
            );
          } else {
            console.warn("Public seller contact details unavailable; Message Seller buttons will remain disabled.", avatarError);
          }
        }
        if (!active) return;
        // Seller Profile is the single source of truth. Ignore any stale
        // product-level messenger_url values so every listing for one seller
        // always opens the exact link currently saved in that seller's profile.
        setProducts(productRows.map((row) => ({
          ...row,
          messenger_url: messengerMap[row.seller_id] || null,
          seller_avatar_url: avatarMap[row.seller_id] || null,
          seller_video_call_open: videoCallMap[row.seller_id] === true,
          seller_vouch_verification_open: vouchMap[row.seller_id] === true,
          seller_contact_phone: contactMap[row.seller_id]?.phone || null,
          seller_contact_email: contactMap[row.seller_id]?.email || null,
          seller_contact_hotline: contactMap[row.seller_id]?.hotline || null,
          seller_contact_instagram_url: contactMap[row.seller_id]?.instagram || null,
          seller_contact_viber_url: contactMap[row.seller_id]?.viber || null,
        })) as Product[]);

        // Resolve seller province from the existing public seller directory.
        // Location remains profile-level data; exact addresses are never exposed.
        const { data: directoryRows, error: directoryError } = await supabase.rpc("public_seller_directory");
        if (!directoryError && active) {
          const provinceMap: Record<string, string> = {};
          const cityMap: Record<string, string> = {};
          const locationMap: Record<string, string> = {};
          for (const seller of directoryRows || []) {
            const rawLocation = String(seller.location || "").trim();
            const parts = rawLocation.split(",").map((part: string) => part.replace(/\\s+/g, " ").trim()).filter(Boolean);
            if (!seller.seller_id || parts.length === 0) continue;
            locationMap[seller.seller_id] = rawLocation;
            const provinceName = parts.length > 1 ? parts[parts.length - 1] : parts[0];
            const cityName = parts.length > 1 ? parts[parts.length - 2] : "";
            provinceMap[seller.seller_id] = provinceName;
            if (cityName) cityMap[seller.seller_id] = cityName;
          }
          setSellerProvinceById(provinceMap);
          setSellerCityById(cityMap);
          setSellerLocationById(locationMap);
        } else if (directoryError) {
          console.warn("Seller province filter unavailable; showing all listings.", directoryError);
        }

        // Read only active seller membership IDs and tiers from a safe public view.
        // The view exposes no payment details and avoids direct anon access to seller_subscriptions.
        const sellerIds = Array.from(new Set(productRows.map((row) => row.seller_id).filter(Boolean)));
        if (sellerIds.length > 0) {
          const { data: membershipRows, error: membershipError } = await supabase
            .from("public_active_seller_memberships")
            .select("seller_id,membership_tier")
            .in("seller_id", sellerIds);

          if (!membershipError && active) {
            const membershipMap: Record<string, "silver" | "gold"> = {};
            for (const row of membershipRows || []) {
              const tier = String(row.membership_tier || "").trim().toLowerCase();
              if (tier === "silver" || tier === "gold") {
                membershipMap[row.seller_id] = tier;
              }
            }
            setSellerMemberships(membershipMap);
          } else if (membershipError) {
            console.warn("Public seller membership lookup unavailable.", membershipError);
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

  const brandOptions = useMemo(() => Array.from(new Set(products.map(p => String(p.brand || "").trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b)), [products]);
  const activeMobileFilterCount = [category !== "All", brandFilter !== "All Brands", sidebarBrands.length > 0, sidebarConditions.length > 0, sidebarCategories.length > 0, !!sizeFilter.trim(), conditionFilter !== "All Conditions", !!minPrice, !!maxPrice, province !== "All Provinces", cityMunicipality !== "All Cities / Municipalities"].filter(Boolean).length;
  const sidebarBrandOptions = ["Nike / Jordan", "adidas", "New Balance", "ASICS", "PUMA", "Converse", "Under Armour", "Vans", "On Cloud", "HOKA", "Onitsuka Tiger", "Salomon", "ANTA", "Li-Ning", "World Balance", "Skechers", "Crocs", "Birkenstock", "Reebok", "Mizuno", "Others"];
  const sidebarConditionOptions = ["Deadstock", "Brand New", "Like New", "Mint Condition", "Excellent Condition", "Good Condition", "Used / Pre-owned"];
  const sidebarCategoryOptions = ["Sneakers", "Runners", "Slides", "Casual", "Basketball Shoes", "Running Shoes", "Lifestyle Shoes", "Training Shoes", "Walking Shoes", "Skateboarding Shoes", "Slides & Sandals", "Formal Shoes", "Others"];
  function toggleSidebarValue(values: string[], setter: (next: string[]) => void, value: string) {
    setter(values.includes(value) ? values.filter(item => item !== value) : [...values, value]);
  }
  function clearSidebarFilters() {
    setSidebarBrands([]); setSidebarConditions([]); setSidebarCategories([]);
    setBrandFilter("All Brands"); setCategory("All"); setConditionFilter("All Conditions");
    setSizeFilter(""); setMinPrice(""); setMaxPrice(""); setProvince("All Provinces");
    setCityMunicipality("All Cities / Municipalities"); setNearMeActive(false); setNearMeStatus("");
  }

  async function applyNearMe() {
    if (!navigator.geolocation) { setNearMeStatus("Location is not supported by this browser."); return; }
    setNearMeStatus("Getting your location…");
    navigator.geolocation.getCurrentPosition(async position => {
      try {
        const { latitude, longitude } = position.coords;
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`);
        if (!response.ok) throw new Error("Location lookup failed.");
        const result = await response.json();
        const address = result.address || {};
        const city = address.city || address.town || address.municipality || address.village || address.suburb || "";
        const rawProvince = address.state || address.province || "";
        const matchedProvince = provinceOptions.find(name => normalizeLocationName(name) === normalizeLocationName(rawProvince)) || (/metro manila|national capital region/i.test(rawProvince) ? "Metro Manila" : "");
        if (matchedProvince) setProvince(matchedProvince);
        if (city) setCityMunicipality(city);
        setNearMeActive(true);
        setNearMeStatus(city || matchedProvince ? `Showing sellers near ${[city, matchedProvince].filter(Boolean).join(", ")}.` : "We couldn't match your location to seller areas. Choose a province or city instead.");
      } catch { setNearMeStatus("Unable to identify your area. Please choose a province or city."); }
    }, error => {
      setNearMeStatus(error.code === error.PERMISSION_DENIED ? "Location permission was not allowed." : "Unable to get your location. Please try again.");
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
  }

  function clearMobileFilters() {
    setCategory("All"); setBrandFilter("All Brands"); setSizeFilter(""); setConditionFilter("All Conditions");
    setMinPrice(""); setMaxPrice(""); setProvince("All Provinces"); setCityMunicipality("All Cities / Municipalities");
    setNearMeActive(false); setNearMeStatus(""); setSort("newest");
  }

  const filtered = useMemo(() => products.filter(p => {
    const searchable = `${p.title} ${p.brand || ""} ${p.description || ""} ${p.category || ""} ${p.seller_name || ""} ${p.seller_account_name || ""}`.toLowerCase();
    const matchesVisual = visualSearchProductIds.length > 0 ? visualSearchProductIds.includes(p.id) : false;
    const matchesText = visualSearchProductIds.length > 0 ? matchesVisual : searchable.includes(query.toLowerCase().trim());
    const matchesCategory = (category === "All" || p.category === category) && (sidebarCategories.length === 0 || sidebarCategories.some(value => normalizeLocationName(p.category || "").includes(normalizeLocationName(value))));
    const matchesBrand = (brandFilter === "All Brands" || normalizeLocationName(p.brand || "") === normalizeLocationName(brandFilter)) && (sidebarBrands.length === 0 || sidebarBrands.some(value => normalizeLocationName(p.brand || "").includes(normalizeLocationName(value)) || (value === "Nike / Jordan" && /nike|jordan/i.test(p.brand || ""))));
    const requestedSize = sizeFilter.trim().toLowerCase().replace(/\\s+/g, "");
    const matchesSize = !requestedSize || (() => {
      const parts = String(p.size || "").split("|");
      return parts.some(part => {
        const [rawSystem, ...rawValues] = part.split(":");
        const system = rawValues.length ? rawSystem.trim() : "Sizes";
        const values = (rawValues.length ? rawValues.join(":") : part).split(",").map(value => value.trim()).filter(Boolean);
        if (values.some(value => value.toLowerCase().replace(/\\s+/g, "") === requestedSize)) return true;
        const gender = system.toLowerCase().includes("women") ? "Women" : system.toLowerCase().includes("men") ? "Men" : null;
        if (!gender || !getBrandSizeSource(p.brand || "")) return false;
        return values.some(value => ["UK", "EU"].some(target => (convertBrandSize(p.brand || "", gender, value, target as ShoeSizeDisplay) || "").toLowerCase().replace(/\\s+/g, "") === requestedSize));
      });
    })();
    const productCondition = String(p.shoe_condition || "").toLowerCase();
    const matchesCondition = (conditionFilter === "All Conditions" || productCondition.includes(conditionFilter.toLowerCase())) && (sidebarConditions.length === 0 || sidebarConditions.some(value => productCondition.includes(value.toLowerCase())));
    const matchesMinPrice = !minPrice || Number(p.price) >= Number(minPrice);
    const matchesMaxPrice = !maxPrice || Number(p.price) <= Number(maxPrice);
    const matchesProvince = province === "All Provinces" || normalizeLocationName(sellerProvinceById[p.seller_id] || "") === normalizeLocationName(province);
    const matchesCity = cityMunicipality === "All Cities / Municipalities" || normalizeLocationName(sellerCityById[p.seller_id] || "") === normalizeLocationName(cityMunicipality);
    return matchesText && matchesCategory && matchesBrand && matchesSize && matchesCondition && matchesMinPrice && matchesMaxPrice && matchesProvince && matchesCity && !blockedSellerIds.includes(p.seller_id);
  }).sort((a, b) => {
    if (visualSearchProductIds.length > 0) return visualSearchProductIds.indexOf(a.id) - visualSearchProductIds.indexOf(b.id);
    if (sort === "price-low") return Number(a.price) - Number(b.price);
    if (sort === "price-high") return Number(b.price) - Number(a.price);
    return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
  }), [products, query, visualSearchProductIds, category, brandFilter, sidebarBrands, sidebarConditions, sidebarCategories, sizeFilter, conditionFilter, minPrice, maxPrice, province, cityMunicipality, sellerProvinceById, sellerCityById, sort, blockedSellerIds]);

  useEffect(() => {
    if (loading || typeof window === "undefined" || !window.location.hash) return;
    const targetId = decodeURIComponent(window.location.hash.slice(1));
    let attempts = 0;
    let timer: number | undefined;
    const restoreProductPosition = () => {
      const target = document.getElementById(targetId);
      if (target) {
        target.scrollIntoView({ behavior: "auto", block: "center" });
        return;
      }
      attempts += 1;
      if (attempts < 40) timer = window.setTimeout(restoreProductPosition, 150);
    };
    timer = window.setTimeout(restoreProductPosition, 150);
    return () => { if (timer !== undefined) window.clearTimeout(timer); };
  }, [loading, filtered.length]);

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
<Link href="/stores"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 6.5L8 16l2.5-6.5L16 8Z"/></svg><span>Discovery</span></Link>
                        <Link href="/sole-room"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 20c.4-4 2.7-6 6.5-6s6.1 2 6.5 6M15 14.5c3.5-.2 5.5 1.5 6 4.5"/></svg><span>Community</span></Link>

          </nav>
          <div className="header-actions">
            {!isLoggedIn && <Link className="login-link" href="/login">Seller Login</Link>}
            <Link className="btn" href="/seller" style={{order:1,display:"inline-flex",alignItems:"center",justifyContent:"center",height:43,minHeight:43,padding:"0 13px",whiteSpace:"nowrap"}}>+ Post a Product</Link>
            <div className="account-menu-wrap" style={{order:2,position:"relative",display:"inline-flex",flex:"0 0 43px",width:43,height:43,alignItems:"center",justifyContent:"center"}}>
              <button
                type="button"
                className="account-menu-trigger"
                style={{all:"unset",boxSizing:"border-box",display:"grid",placeItems:"center",width:43,height:43,minHeight:43,padding:0,border:"1.5px solid #075ce5",borderRadius:12,backgroundColor:"#fff",color:"#075ce5",cursor:"pointer"}}
                aria-label="Open account menu"
                aria-expanded={showAccountMenu}
                aria-haspopup="menu"
                onClick={() => setShowAccountMenu(open => !open)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" style={{display:"block",width:22,height:22,fill:"none",stroke:"currentColor",strokeWidth:1.9,strokeLinecap:"round",strokeLinejoin:"round"}}><circle cx="12" cy="8" r="4"/><path d="M4 21c.5-4.2 3.2-6.5 8-6.5s7.5 2.3 8 6.5"/></svg>
              </button>
              {showAccountMenu && (
                <>
                  <button className="mobile-seller-drawer-backdrop" aria-label="Close seller menu" onClick={() => setShowAccountMenu(false)} />
                  <aside className="mobile-seller-drawer" aria-label="Seller dashboard menu">
                    <section className="mobile-seller-drawer-profile" aria-label="Seller profile">
                      <div className="mobile-seller-drawer-avatar">
                        {sellerMenuProfile.avatarUrl ? <img src={sellerMenuProfile.avatarUrl} alt="" /> : <span>{sellerMenuProfile.storeName.slice(0, 1).toUpperCase()}</span>}
                      </div>
                      <div className="mobile-seller-drawer-profile-copy">
                        <span>WELCOME,</span>
                        <strong style={{display:"inline-flex",alignItems:"center",gap:6}}>{sellerMenuProfile.storeName}{sellerMenuProfile.verificationStatus === "verified" && <span aria-label="Verified" title="Verified" style={{display:"inline-grid",placeItems:"center",width:17,height:17,borderRadius:"50%",background:"#1877f2",color:"#fff",fontSize:11,fontWeight:900,lineHeight:1}}>✓</span>}</strong>
                        {sellerMenuProfile.verificationStatus !== "verified" && <small className="mobile-seller-pending">{sellerMenuProfile.verificationStatus === "pending" ? "◷ Verification Pending" : "Seller Verification"}</small>}
                      </div>
                      {sellerMenuProfile.location && <div className="mobile-seller-location-row"><small className="mobile-seller-location"><span aria-hidden="true">📍</span><span>{sellerMenuProfile.location}</span></small></div>}
                      {sellerMenuProfile.verificationStatus === "verified" && <b className="mobile-seller-approved" style={{position:"absolute",top:10,right:10,zIndex:2,padding:"3px 7px",fontSize:8,lineHeight:1.1,whiteSpace:"nowrap"}}>✓ VERIFIED SELLER</b>}
                    </section>
                    {isLoggedIn ? (
                      <nav>
                        <SoleTalkMenuButton onOpen={() => setShowAccountMenu(false)} />
                        <Link href="/dashboard" onClick={() => setShowAccountMenu(false)}><span>▦</span> Seller Dashboard</Link>
                        <Link href="/my-products" onClick={() => setShowAccountMenu(false)}><span>▤</span> My Products</Link>
                        <Link href="/settings" onClick={() => setShowAccountMenu(false)}><span>◎</span> Seller Profile</Link>
                        <Link href="/verification" onClick={() => setShowAccountMenu(false)}><span>✓</span> Seller Verification</Link>
                        <Link href="/share-store" onClick={() => setShowAccountMenu(false)}><span>↗</span> Share Your Available Stock</Link>
                        <Link href="/subscription" onClick={() => setShowAccountMenu(false)}><span>◇</span> Subscription</Link>
                        <Link href="/referrals" onClick={() => setShowAccountMenu(false)}><span>↗</span> Referral Dashboard</Link>
                        <div className="mobile-seller-drawer-divider" />
                        <Link href="/account-settings" onClick={() => setShowAccountMenu(false)}><span>⚙</span> Account Settings</Link>
                        <button type="button" onClick={() => { setShowAccountMenu(false); setShowLogoutConfirm(true); }}><span>⇥</span> Log Out</button>
                      </nav>
                    ) : <Link href="/login" onClick={() => setShowAccountMenu(false)}>Login</Link>}
                  </aside>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {showLogoutConfirm && (
        <div role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !isSigningOut) setShowLogoutConfirm(false); }} style={{ position: "fixed", inset: 0, zIndex: 10000, display: "grid", placeItems: "center", padding: 20, background: "rgba(15,23,42,.55)", backdropFilter: "blur(3px)" }}>
          <section role="alertdialog" aria-modal="true" aria-labelledby="logout-confirm-title" aria-describedby="logout-confirm-description" style={{ width: "100%", maxWidth: 360, boxSizing: "border-box", padding: 22, borderRadius: 20, background: "#fff", boxShadow: "0 24px 70px rgba(0,0,0,.25)", color: "#172033" }}>
            <div aria-hidden="true" style={{ display: "grid", placeItems: "center", width: 48, height: 48, marginBottom: 14, borderRadius: 15, background: "#fff1f0", color: "#dc2626", fontSize: 25 }}>↪</div>
            <h2 id="logout-confirm-title" style={{ margin: "0 0 8px", fontSize: 20, lineHeight: 1.25, fontWeight: 850 }}>Log out of your account?</h2>
            <p id="logout-confirm-description" style={{ margin: "0 0 20px", color: "#64748b", fontSize: 14, lineHeight: 1.55 }}>Are you sure you want to log out of SOLE MARKET PH?</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <button type="button" disabled={isSigningOut} onClick={() => setShowLogoutConfirm(false)} style={{ minHeight: 46, border: "1px solid #dbe3ee", borderRadius: 11, background: "#fff", color: "#334155", fontSize: 14, fontWeight: 800, cursor: "pointer" }}>Cancel</button>
              <button type="button" disabled={isSigningOut} onClick={async () => { if (!supabase) return; setIsSigningOut(true); const { error } = await supabase.auth.signOut(); setIsSigningOut(false); if (error) { setLoadError("Unable to log out. Please try again."); setShowLogoutConfirm(false); return; } setShowLogoutConfirm(false); setShowAccountMenu(false); setIsLoggedIn(false); }} style={{ minHeight: 46, border: 0, borderRadius: 11, background: "#075ce5", color: "#fff", fontSize: 14, fontWeight: 850, cursor: isSigningOut ? "wait" : "pointer", opacity: isSigningOut ? .7 : 1 }}>{isSigningOut ? "Logging out…" : "Yes, Log Out"}</button>
            </div>
          </section>
        </div>
      )}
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
          </div>
          <section className="hero-feature-benefits hero-feature-benefits-desktop" aria-label="Why shop with SOLE MARKET PH">
            <div className="hero-feature-strip">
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
              <p>Connect directly with sellers through multiple contact options.</p>
            </article>
            </div>
          </section>
        </section>
        <section className="hero-feature-benefits hero-feature-benefits-mobile" aria-label="Why shop with SOLE MARKET PH">
          <div className="hero-feature-strip">
            <article className="hero-feature"><svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 5 53 13v17c0 14-8.5 24.5-21 31C19.5 54.5 11 44 11 30V13L32 5Z"/><path d="m21 31 8 8 16-18"/></svg><h2>Original Items Only</h2><p>Only original items are allowed. Counterfeit and replica products are not permitted.</p></article>
            <article className="hero-feature"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="25" cy="19" r="10"/><circle cx="46" cy="23" r="7"/><path d="M5 55c1-13 8-20 20-20s19 7 20 20M42 38c9 0 15 6 17 15"/></svg><h2>Community Driven</h2><p>Built for the Filipino sneaker community.</p></article>
            <article className="hero-feature"><svg viewBox="0 0 64 64" aria-hidden="true"><path d="m36 3-25 34h18l-2 24 26-37H34l2-21Z"/></svg><h2>Simple &amp; Direct</h2><p>Connect directly with sellers through multiple contact options.</p></article>
          </div>
        </section>


        <section className="listings-section" id="listings">
          <div className="search-panel marketplace-search-panel">
            <div className="searchrow searchrow-modern marketplace-search-input" style={{ position: "relative", display: "flex", alignItems: "center", width: "100%", minHeight: 52, boxSizing: "border-box", border: "1px solid #cbd5e1", borderRadius: 14, background: "#fff", overflow: "hidden" }}>
              <span className="search-icon" aria-hidden="true" style={{ flex: "0 0 auto", marginLeft: 15 }}>⌕</span>
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search shoes, brands, or sellers..."
                aria-label="Search shoes, brands, models, or sellers"
                style={{ flex: "1 1 auto", minWidth: 0, width: "100%", height: 50, boxSizing: "border-box", border: 0, borderRadius: 0, padding: "0 104px 0 12px", background: "transparent", color: "#111827", fontSize: 14, outline: "none" }}
              />
              {query && <button className="clear-search" type="button" onClick={() => setQuery("")} aria-label="Clear search">×</button>}
              <button
                type="button"
                className={isVoiceSearching ? "voice-search-trigger is-listening" : "voice-search-trigger"}
                style={{ position: "absolute", right: 52, top: 7, width: 38, height: 38, display: "grid", placeItems: "center", border: 0, borderLeft: "1px solid #e2e8f0", paddingLeft: 8, background: isVoiceSearching ? "rgba(239,68,68,.10)" : "transparent", color: isVoiceSearching ? "#ef4444" : "#1877F2", cursor: "pointer", borderRadius: 10, animation: isVoiceSearching ? "communityMicPulse 1s ease-in-out infinite" : "none" }}
                onClick={() => {
                  const browserWindow = window as Window & { SpeechRecognition?: VoiceRecognitionConstructor; webkitSpeechRecognition?: VoiceRecognitionConstructor };
                  const SpeechRecognition = browserWindow.SpeechRecognition || browserWindow.webkitSpeechRecognition;
                  if (!SpeechRecognition) {
                    window.alert("Voice search is not supported by this browser. Please use Chrome or type your search.");
                    return;
                  }
                  if (isVoiceSearching) {
                    voiceRecognitionRef.current?.stop?.();
                    setIsVoiceSearching(false);
                    return;
                  }
                  const recognition = new SpeechRecognition();
                  voiceRecognitionRef.current = recognition;
                  recognition.lang = "en-PH";
                  recognition.interimResults = false;
                  recognition.maxAlternatives = 1;
                  recognition.onstart = () => setIsVoiceSearching(true);
                  recognition.onresult = (event: VoiceRecognitionResultEvent) => {
                    const spokenQuery = event.results?.[0]?.[0]?.transcript?.trim();
                    if (spokenQuery) setQuery(spokenQuery);
                  };
                  recognition.onerror = () => setIsVoiceSearching(false);
                  recognition.onend = () => setIsVoiceSearching(false);
                  try { recognition.start(); } catch { setIsVoiceSearching(false); }
                }}
                aria-label={isVoiceSearching ? "Stop voice search" : "Search by voice"}
                title={isVoiceSearching ? "Listening — tap to stop" : "Search by voice"}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <rect x="9" y="3" width="6" height="12" rx="3" fill="none" stroke="currentColor" strokeWidth="1.9" />
                  <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3m-3 0h6" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                </svg>
              </button>
              <button
                type="button"
                className="visual-search-trigger vice-city-camera"
                style={{ position: "absolute", right: 7, top: 7, width: 38, height: 38, display: "grid", placeItems: "center", border: 0, borderLeft: "1px solid #e2e8f0", paddingLeft: 8, background: "transparent", color: "#1877F2", cursor: "pointer", borderRadius: 10 }}
                onClick={() => { setShowVisualSearch(true); setVisualSearchStatus(""); }}
                aria-label="Search by image"
                title="Search by image"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H8l1.35-1.7h5.3L16 5h1.5A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="12" cy="12" r="3.4" fill="none" stroke="currentColor" strokeWidth="1.8" />
                </svg>
              </button>
            </div>

            <div className="marketplace-mobile-filter-toggle">
              <div className="mobile-filter-controls">
                <button type="button" className="mobile-filter-button" onClick={() => setShowMobileFilters(value => !value)} aria-expanded={showMobileFilters}>
                  <span className="mobile-filter-button-main"><span aria-hidden="true">☷</span> Filters {activeMobileFilterCount > 0 && <span className="mobile-filter-count">{activeMobileFilterCount}</span>}</span>
                  <span className="mobile-filter-chevron">{showMobileFilters ? "−" : "+"}</span>
                </button>
                <label className="mobile-sort-control"><span className="sr-only">Sort listings</span><select id="mobile-sort-listings" aria-label="Sort listings" className="marketplace-filter-select" value={sort} onChange={e => setSort(e.target.value)}><option value="newest">Newest First</option><option value="price-low">Price: Low to High</option><option value="price-high">Price: High to Low</option></select></label>
                <button type="button" className={nearMeActive ? "mobile-near-me-button mobile-near-me-inline is-active" : "mobile-near-me-button mobile-near-me-inline"} onClick={applyNearMe}>
                  <span aria-hidden="true">⌖</span> {nearMeActive ? "Near Me Active" : "Near Me"}
                </button>
              </div>
            </div>
            {nearMeStatus && <p className="mobile-near-me-status mobile-near-me-status-inline" role="status">{nearMeStatus}</p>}
            {showMobileFilters && (
              <div className="mobile-filter-drawer">
                <div className="mobile-filter-grid">
                  <label className="mobile-filter-field"><span>Category</span><select className="marketplace-filter-select" value={category} onChange={e => setCategory(e.target.value)}><option value="All">All Categories</option><option>Basketball Shoes</option><option>Casual Shoes</option><option>Running Shoes</option><option>Lifestyle Shoes</option><option>Training Shoes</option><option>Walking Shoes</option><option>Skateboarding Shoes</option><option>Slides &amp; Sandals</option><option>Formal Shoes</option><option>Others</option></select></label>
                  <label className="mobile-filter-field"><span>Brand</span><select className="marketplace-filter-select" value={brandFilter} onChange={e => setBrandFilter(e.target.value)}><option>All Brands</option>{brandOptions.map(name => <option key={name} value={name}>{name}</option>)}</select></label>
                  <label className="mobile-filter-field"><span>Shoe size</span><input className="marketplace-filter-select" value={sizeFilter} onChange={e => setSizeFilter(e.target.value)} placeholder="e.g. 8, 9, 42" inputMode="decimal" /></label>
                  <label className="mobile-filter-field"><span>Condition</span><select className="marketplace-filter-select" value={conditionFilter} onChange={e => setConditionFilter(e.target.value)}><option>All Conditions</option><option value="Brand New">Brand New</option><option value="Pre-Loved">Pre-Loved</option><option value="Authentic">Authentic / Orig</option></select></label>
                  <div className="mobile-filter-field mobile-price-field"><span>Price range (₱)</span><div className="mobile-price-inputs"><input value={minPrice} onChange={e => setMinPrice(e.target.value.replace(/[^0-9]/g, ""))} placeholder="Min" inputMode="numeric" aria-label="Minimum price" /><span>–</span><input value={maxPrice} onChange={e => setMaxPrice(e.target.value.replace(/[^0-9]/g, ""))} placeholder="Max" inputMode="numeric" aria-label="Maximum price" /></div></div>
                  <label className="mobile-filter-field"><span>Province</span><select className="marketplace-filter-select" value={province} onChange={e => { setProvince(e.target.value); setCityMunicipality("All Cities / Municipalities"); setNearMeActive(false); }}><option>All Provinces</option>{provinceOptions.map(name => <option key={name} value={name}>{name}</option>)}</select></label>
                  <label className="mobile-filter-field"><span>City / Municipality</span><select className="marketplace-filter-select" value={cityMunicipality} onChange={e => { setCityMunicipality(e.target.value); setNearMeActive(false); }}><option value="All Cities / Municipalities">All Cities / Municipalities</option>{cityMunicipalityOptions.map(name => <option key={name} value={name}>{name}</option>)}</select></label>
                </div>
                <div className="mobile-filter-actions"><button type="button" className="mobile-filter-clear" onClick={clearMobileFilters}>Clear all</button><button type="button" className="mobile-filter-apply" onClick={() => setShowMobileFilters(false)}>Apply filters</button></div>
              </div>
            )}
            <div className="marketplace-filter-footer"><span className="listing-count">{filtered.length} {filtered.length === 1 ? "Product Found" : "Products Found"}</span></div>
          </div>

          <div className={`marketplace-results-layout${showMarketplaceSidebar ? " is-sidebar-visible" : ""}`}>
            <aside className="marketplace-sidebar-filters" aria-label="Marketplace filters" aria-hidden={!showMarketplaceSidebar}>
              <div className="marketplace-sidebar-heading"><h3><span aria-hidden="true">☷</span> Filters</h3><button type="button" onClick={clearSidebarFilters}>Clear All</button></div>
              <section className="marketplace-sidebar-group">
                <button type="button" className="marketplace-sidebar-group-title" onClick={() => setSidebarOpenGroups(v => ({...v,brand:!v.brand}))}>Brand <span>{sidebarOpenGroups.brand?"⌃":"⌄"}</span></button>
                {sidebarOpenGroups.brand && <div className="marketplace-sidebar-options">{sidebarBrandOptions.slice(0, showAllSidebarBrands ? sidebarBrandOptions.length : 5).map(name => <label key={name}><input type="checkbox" checked={sidebarBrands.includes(name)} onChange={() => toggleSidebarValue(sidebarBrands,setSidebarBrands,name)}/><span>{name}</span></label>)}{sidebarBrandOptions.length > 5 && <button type="button" className="marketplace-sidebar-see-more" onClick={() => setShowAllSidebarBrands(v => !v)}>{showAllSidebarBrands ? "See Less" : "See More"}</button>}</div>}
              </section>
              <section className="marketplace-sidebar-group">
                <button type="button" className="marketplace-sidebar-group-title" onClick={() => setSidebarOpenGroups(v => ({...v,condition:!v.condition}))}>Condition <span>{sidebarOpenGroups.condition?"⌃":"⌄"}</span></button>
                {sidebarOpenGroups.condition && <div className="marketplace-sidebar-options">{sidebarConditionOptions.slice(0, showAllSidebarConditions ? sidebarConditionOptions.length : 5).map(name => <label key={name}><input type="checkbox" checked={sidebarConditions.includes(name)} onChange={() => toggleSidebarValue(sidebarConditions,setSidebarConditions,name)}/><span>{name}</span></label>)}<button type="button" className="marketplace-sidebar-see-more" onClick={() => setShowAllSidebarConditions(v => !v)}>{showAllSidebarConditions ? "See Less" : "See More"}</button></div>}
              </section>
              <section className="marketplace-sidebar-group">
                <button type="button" className="marketplace-sidebar-group-title" onClick={() => setSidebarOpenGroups(v => ({...v,type:!v.type}))}>Product Type <span>{sidebarOpenGroups.type?"⌃":"⌄"}</span></button>
                {sidebarOpenGroups.type && <div className="marketplace-sidebar-options">{sidebarCategoryOptions.slice(0, showAllSidebarTypes ? sidebarCategoryOptions.length : 5).map(name => <label key={name}><input type="checkbox" checked={sidebarCategories.includes(name)} onChange={() => toggleSidebarValue(sidebarCategories,setSidebarCategories,name)}/><span>{name}</span></label>)}<button type="button" className="marketplace-sidebar-see-more" onClick={() => setShowAllSidebarTypes(v => !v)}>{showAllSidebarTypes ? "See Less" : "See More"}</button></div>}
              </section>
              <section className="marketplace-sidebar-group">
                <button type="button" className="marketplace-sidebar-group-title" onClick={() => setSidebarOpenGroups(v => ({...v,size:!v.size}))}>Size <span>{sidebarOpenGroups.size?"⌃":"⌄"}</span></button>
                {sidebarOpenGroups.size && <div className="marketplace-sidebar-inline"><input value={sizeFilter} onChange={e=>setSizeFilter(e.target.value)} placeholder="e.g. US 8, EU 42"/></div>}
              </section>
              <section className="marketplace-sidebar-group">
                <button type="button" className="marketplace-sidebar-group-title" onClick={() => setSidebarOpenGroups(v => ({...v,price:!v.price}))}>Price Range <span>{sidebarOpenGroups.price?"⌃":"⌄"}</span></button>
                {sidebarOpenGroups.price && <div className="marketplace-sidebar-price"><input value={minPrice} onChange={e=>setMinPrice(e.target.value.replace(/[^0-9]/g,""))} placeholder="Min ₱" inputMode="numeric"/><input value={maxPrice} onChange={e=>setMaxPrice(e.target.value.replace(/[^0-9]/g,""))} placeholder="Max ₱" inputMode="numeric"/></div>}
              </section>
              <section className="marketplace-sidebar-group">
                <button type="button" className="marketplace-sidebar-group-title" onClick={() => setSidebarOpenGroups(v => ({...v,location:!v.location}))}>Location <span>{sidebarOpenGroups.location?"⌃":"⌄"}</span></button>
                {sidebarOpenGroups.location && <div className="marketplace-sidebar-location"><button type="button" onClick={applyNearMe}>⌖ Near Me</button><select value={province} onChange={e=>{setProvince(e.target.value);setCityMunicipality("All Cities / Municipalities");}}><option>All Provinces</option>{provinceOptions.map(name=><option key={name}>{name}</option>)}</select><select value={cityMunicipality} onChange={e=>setCityMunicipality(e.target.value)}><option value="All Cities / Municipalities">All Cities</option>{cityMunicipalityOptions.map(name=><option key={name}>{name}</option>)}</select></div>}
              </section>
            </aside>
            <div className="marketplace-results-main">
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
            <div className="smp-v2-card-grid" ref={productGridRef}>
              {filtered.map(p => {
                const sortedPhotos = [...(p.product_images || [])].sort((a,b) => a.sort_order - b.sort_order);
                const primaryPhoto = sortedPhotos[0]?.image_url || p.image_url;
                const productTags = [
                  p.shoe_condition,
                  ...(p.selling_tags || []).slice(0, 2)
                ].filter(Boolean);
                return (
                  <article id={`product-${p.id}`} className={`smp-v2-product-card${sellerMemberships[p.seller_id] ? ` smp-v2-membership-${sellerMemberships[p.seller_id]}` : ""}`} key={p.id}>
                    <header className="smp-v2-card-heading">
                      <div className="smp-v2-seller-heading">
                        {sellerMemberships[p.seller_id]==="silver"?(
                          <Link
                            className="smp-v2-seller-profile-link"
                            href={`/seller-stock/${p.seller_id}?returnTo=${encodeURIComponent(`/#product-${p.id}`)}`} onClick={() => { try { sessionStorage.setItem("smp-seller-stock-return", JSON.stringify({ href: `/#product-${p.id}`, sellerId: p.seller_id, createdAt: Date.now() })); } catch {} }}
                            aria-label={`View ${p.seller_name||"seller"}'s stock`}
                            title="View seller's stock"
                          >
                            <span className="smp-v2-seller">
                              {p.seller_avatar_url?<img src={p.seller_avatar_url} alt="" loading="lazy"/>:<span className="smp-v2-seller-fallback">{(p.seller_name||"S").trim().slice(0,1).toUpperCase()}</span>}
                              <span className="smp-v2-seller-name" title={p.seller_name||"Marketplace seller"}>{p.seller_name||"Marketplace seller"}</span>
                              <b className="smp-v2-seller-link-arrow" aria-hidden="true">↗</b>
                              
                            </span>
                          </Link>
                        ):(
                          <div className="smp-v2-seller">
                            {p.seller_avatar_url?<img src={p.seller_avatar_url} alt="" loading="lazy"/>:<span className="smp-v2-seller-fallback">{(p.seller_name||"S").trim().slice(0,1).toUpperCase()}</span>}
                            <span className="smp-v2-seller-name" title={p.seller_name||"Marketplace seller"}>{p.seller_name||"Marketplace seller"}</span>
                            
                          </div>
                        )}
                        <span className="smp-v2-status-badge">✓ ON HAND</span>
                      </div>
                      <h3 className="smp-v2-product-title" onClick={() => void trackMarketplaceEvent({ eventType: "product_view", productId: p.id, pagePath: "/" })}>{p.title}</h3>
                    </header>
                    {(productTags.length > 0 || p.seller_video_call_open || p.seller_vouch_verification_open) && <div className="smp-v2-tag-groups" aria-label="Product details and seller links">
                      <div className="smp-v2-tag-list" aria-label="Product details">
                        {productTags.map((tag,index) => {
                          const t=String(tag).toLowerCase();
                          const kind=t.includes("brand")||t.includes("pre-loved")?"condition":"selling";
                          return <span className={`smp-v2-tag smp-v2-tag-${kind}`} key={String(tag)+index}><b aria-hidden="true">◆</b>{tag}</span>;
                        })}
                      </div>
                      {(p.seller_video_call_open || p.seller_vouch_verification_open) && <div className="smp-v2-seller-link-tags" aria-label="Seller links">
                        {p.seller_video_call_open && (p.messenger_url ? (
                          <a className="smp-v2-tag smp-v2-tag-video smp-v2-clickable-tag" href={p.messenger_url} target="_blank" rel="noopener noreferrer" title="Contact seller through Messenger for a video call">
                            <b aria-hidden="true">▣</b>Video Call ↗
                          </a>
                        ) : (
                          <span className="smp-v2-tag smp-v2-tag-video" aria-disabled="true" title="Seller contact unavailable"><b aria-hidden="true">▣</b>Video Call</span>
                        ))}
                        {p.seller_vouch_verification_open && (
                          <a className="smp-v2-tag smp-v2-tag-vouch smp-v2-clickable-tag" href="https://www.facebook.com/share/g/19rvbpYqBp/" target="_blank" rel="noopener noreferrer" title="View seller vouches in Sole Hype Community">
                            <b aria-hidden="true">◇</b>Vouch ↗
                          </a>
                        )}
                      </div>}
                    </div>}
                    <div className="smp-v2-main-content">
                      <div className="smp-v2-photo-column">
                        <div className="smp-v2-photo-wrap">
                          {primaryPhoto ? <img
                            className="smp-v2-product-image smp-v2-image-viewer-trigger"
                            src={primaryPhoto}
                            alt={p.title}
                            loading="lazy"
                            role="button"
                            tabIndex={0}
                            aria-label={`View full-size photos of ${p.title}`}
                            onClick={() => openImageViewer(sortedPhotos.length ? sortedPhotos.map(photo => photo.image_url) : [primaryPhoto], p.title)}
                            onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openImageViewer(sortedPhotos.length ? sortedPhotos.map(photo => photo.image_url) : [primaryPhoto], p.title); } }}
                          /> : <div className="smp-v2-photo-empty">👟</div>}
                          {sortedPhotos.length>1 && <span className="smp-v2-photo-count">+{sortedPhotos.length-1} photos</span>}
                        </div>
                        <p className="smp-v2-price">₱{Number(p.price).toLocaleString("en-PH")}</p>
                        {p.srp_price != null && Number(p.srp_price) > Number(p.price) && <p className="smp-v2-srp-price">SRP: <span>₱{Number(p.srp_price).toLocaleString("en-PH")}</span></p>}
                      </div>
                      <section className="smp-v2-size-section">
                        {p.size ? <>
                          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:6,flexWrap:"wrap"}}>
                            <h4 className="smp-v2-size-heading">Size Available:</h4>
                            <div role="group" aria-label={`Size display system for ${p.title}`} style={{display:"inline-flex",padding:2,border:"1px solid #dbe4f0",borderRadius:999,background:"#fff"}}>
                              {(["US","UK","EU","CM","GS"] as const).map(system=>{const activeSystem=sizeDisplaySystems[String(p.id)]??"US";return <button key={system} type="button" aria-pressed={activeSystem===system} onClick={()=>setSizeDisplaySystems(current=>({...current,[String(p.id)]:system}))} style={{minWidth:35,padding:"5px 8px",border:0,borderRadius:999,background:activeSystem===system?"#075ce5":"transparent",color:activeSystem===system?"#fff":"#26364c",fontSize:10,fontWeight:900,cursor:"pointer"}}>{system}</button>;})}
                            </div>
                          </div>
                          <div className="smp-v2-size-table">
                            {String(p.size).split("|").map((part,index)=>{
                              const [rawSystem,...rawValues]=part.split(":");
                              const system=rawValues.length?rawSystem.trim():"Sizes";
                              const originalSizes=(rawValues.length?rawValues.join(":"):part).split(",").map(value=>value.trim()).filter(Boolean).sort((a,b)=>{const an=Number(a.replace(/Y$/i,"")),bn=Number(b.replace(/Y$/i,""));return Number.isFinite(an)&&Number.isFinite(bn)?an-bn:a.localeCompare(b);});
                              const gender=system.toLowerCase().includes("women")?"women":system.toLowerCase().includes("men")?"men":"other";
                              const sourceGender=gender==="women"?"Women":"Men";
                              const activeSystem=sizeDisplaySystems[String(p.id)]??"US";
                              const canConvert=gender!=="other" && !!getBrandSizeSource(p.brand || "");
                              const shown=originalSizes.map(size=>({original:size,display:canConvert?convertBrandSize(p.brand || "",sourceGender,size,activeSystem):null})).filter(item=>activeSystem==="US"||(canConvert&&item.display!==null));
                              return <div className={`smp-v2-size-row smp-v2-size-${gender}`} key={`${p.id}-${system}-${index}`}>
                                <strong className="smp-v2-size-label"><span aria-hidden="true">{gender==="women"?"♀":gender==="men"?"♂":"•"}</span>{gender==="other"?system:sourceGender}</strong>
                                <div className="smp-v2-size-chips">{shown.length?shown.map(item=><span className="smp-v2-size-chip" key={item.original} title={activeSystem==="US"?item.original:`US ${sourceGender} ${item.original}`}>{activeSystem==="US"?item.original:formatBrandDisplaySize(item.display) ?? item.original}{activeSystem!=="US"&&item.display?<small style={{display:"block",fontSize:8,fontWeight:700,opacity:.7}}>US {item.original}</small>:null}</span>):activeSystem!=="US"?<small style={{fontSize:10,color:"#64748b",fontWeight:700}}>Verified {activeSystem} chart unavailable</small>:null}</div>
                              </div>;
                            })}
                            {!String(p.size).split("|").some(part=>{const key=part.split(":")[0].trim().toLowerCase();return key.includes("men")||key.includes("women");})?<small style={{display:"block",padding:"10px 8px",color:"#64748b",fontSize:10,fontWeight:700}}>No adult sizes added by seller.</small>:null}
                          </div>
                          {!getBrandSizeSource(p.brand || "")?<small style={{display:"block",marginTop:5,color:"#64748b",fontSize:10}}>Verified {p.brand || "brand"} conversion chart not yet available. Showing seller&apos;s original sizes.</small>:null}
                        </> : <div className="smp-v2-no-sizes">Size details available from seller</div>}
                      </section>
                    </div>
                    <footer className="smp-v2-card-footer">
                      {p.courier_options&&p.courier_options.length>0&&<div className="smp-v2-delivery">
                        <strong>♧ Delivery Options:</strong>
                        <div className="smp-v2-courier-list">{p.courier_options.map(courier=><span key={courier}>{courier}</span>)}</div>
                      </div>}
                      <div className="smp-v2-actions">
                        {sellerMemberships[p.seller_id]==="silver"?(
                          <Link
                            className="smp-v2-message-button smp-v2-stock-button"
                            href={`/seller-stock/${p.seller_id}?returnTo=${encodeURIComponent(`/#product-${p.id}`)}`} onClick={() => { try { sessionStorage.setItem("smp-seller-stock-return", JSON.stringify({ href: `/#product-${p.id}`, sellerId: p.seller_id, createdAt: Date.now() })); } catch {} }}
                            style={{display:"flex",position:"static",flexDirection:"row",alignItems:"center",justifyContent:"center",gap:"7px",width:"100%",height:"auto",minWidth:0,minHeight:"46px",margin:0,padding:"8px 9px",boxSizing:"border-box",border:"1px solid #075ce5",borderRadius:"11px",background:"#075ce5",color:"#fff",fontFamily:"inherit",fontSize:"12px",fontWeight:900,lineHeight:1.15,textAlign:"center",textDecoration:"none",whiteSpace:"normal",boxShadow:"none",transform:"none",opacity:1,filter:"none",cursor:"pointer"}}
                          ><span aria-hidden="true" style={{fontSize:"17px",lineHeight:1,color:"#fff"}}>◇</span>View Seller&apos;s Stock</Link>
                        ):(
                          <a
                            className="smp-v2-message-button smp-v2-stock-button smp-v2-disabled"
                            role="link" aria-disabled="true" tabIndex={-1}
                            title="Active Silver membership required"
                            style={{display:"flex",position:"static",flexDirection:"row",alignItems:"center",justifyContent:"center",gap:"7px",width:"100%",height:"auto",minWidth:0,minHeight:"46px",margin:0,padding:"8px 9px",boxSizing:"border-box",border:"1px solid #075ce5",borderRadius:"11px",background:"#075ce5",color:"#fff",fontFamily:"inherit",fontSize:"12px",fontWeight:900,lineHeight:1.15,textAlign:"center",textDecoration:"none",whiteSpace:"normal",boxShadow:"none",transform:"none",opacity:1,filter:"none",cursor:"not-allowed"}}
                          ><span aria-hidden="true" style={{fontSize:"17px",lineHeight:1,color:"#fff"}}>◇</span>View Seller&apos;s Stock</a>
                        )}
                        <button type="button" className="smp-v2-message-button smp-v2-chat-action" onClick={() => setMarketplaceChatSellerId(p.seller_id)} title="Open private SOLE MARKET PH chat"><span aria-hidden="true">▢</span> Chat Seller <small>Website chat</small></button>
                        <details className="smp-v2-contact-actions">
                          <summary className="smp-v2-contact-menu-trigger" aria-label="Contact seller through other channels" title="Choose a contact channel"><span aria-hidden="true">♧</span> Contact Seller <small>Other channels</small></summary>
                          <div className="smp-v2-contact-menu-panel">
                            <strong>Choose how to contact seller</strong>
                            {p.messenger_url && <a href={p.messenger_url} target="_blank" rel="noopener noreferrer">◉ Messenger ↗</a>}
                            {p.seller_contact_instagram_url && <a href={p.seller_contact_instagram_url} target="_blank" rel="noopener noreferrer">◎ Instagram ↗</a>}
                            {p.seller_contact_phone && <a href={`tel:${p.seller_contact_phone.replace(/[^+0-9]/g, "")}`}>☎ Contact Number <small>{p.seller_contact_phone}</small></a>}
                            {p.seller_contact_viber_url && <a href={p.seller_contact_viber_url} target="_blank" rel="noopener noreferrer">◉ Viber ↗</a>}
                            {p.seller_contact_email && <a href={`mailto:${p.seller_contact_email}`}>✉ Email <small>{p.seller_contact_email}</small></a>}
                            {!p.messenger_url && !p.seller_contact_instagram_url && !p.seller_contact_phone && !p.seller_contact_viber_url && !p.seller_contact_email && <span className="smp-v2-disabled" aria-disabled="true">No additional contact details available.</span>}
                          </div>
                        </details>
                      </div>
                      <div className="smp-v2-footer-notices">
                        <button type="button" className="smp-v2-report-button" onClick={()=>void reportProduct(p)}>Report Listing</button>
                        <button type="button" className="smp-v2-reminder-link" onClick={() => setShowTransactionReminder(true)}>ⓘ Reminder</button>
                      </div>
                    </footer>
                  </article>
                );
              })}
            </div>
          )}
            </div>
          </div>
        </section>
      </main>

      {marketplaceChatSellerId && (
        <div role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setMarketplaceChatSellerId(null); }} style={{ position: "fixed", inset: 0, zIndex: 12000, display: "flex", alignItems: "center", justifyContent: "center", padding: 12, background: "rgba(15,10,28,.42)", backdropFilter: "blur(3px)" }}>
          <section role="dialog" aria-modal="true" aria-label="Private buyer and seller chat" style={{ position: "relative", width: "min(94vw, 650px)", height: "min(82dvh, 860px)", minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden", border: "1px solid #e8d5ff", borderRadius: 24, background: "#fff", boxShadow: "0 22px 64px rgba(34,12,65,.28)" }}>
            <div style={{ flex: "0 0 42px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "0 12px 0 16px", background: "#fff", borderBottom: "1px solid #eee7f5" }}>
              <strong style={{ color: "#34204a", fontSize: 13 }}>SOLE MARKET PH · Private Chat</strong>
              <button type="button" aria-label="Close chat" title="Close chat" onClick={() => setMarketplaceChatSellerId(null)} style={{ width: 32, height: 32, display: "grid", placeItems: "center", border: 0, borderRadius: 16, background: "#f3e8ff", color: "#6b21a8", fontSize: 24, lineHeight: 1, fontWeight: 800, cursor: "pointer" }}>×</button>
            </div>
            <iframe key={marketplaceChatSellerId} title="Private buyer and seller conversation" allow="camera; microphone; autoplay; fullscreen" src={`/messages?to=${encodeURIComponent(marketplaceChatSellerId)}&embed=1`} style={{ display: "block", flex: "1 1 0", width: "100%", height: "100%", minHeight: 0, border: 0, background: "#fff" }} />
          </section>
        </div>
      )}

      {showTransactionReminder && (
        <div className="smp-transaction-reminder-backdrop" role="presentation" onClick={() => setShowTransactionReminder(false)}>
          <section className="smp-transaction-reminder" role="dialog" aria-modal="true" aria-labelledby="smp-transaction-reminder-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="smp-transaction-reminder-close" aria-label="Close reminder" onClick={() => setShowTransactionReminder(false)}>×</button>
            <div className="smp-transaction-reminder-icon" aria-hidden="true">ⓘ</div>
            <h2 id="smp-transaction-reminder-title">Marketplace Transaction Reminder</h2>
            <p>SOLE MARKET PH is an online marketplace that helps buyers discover listings and contact independent sellers. Unless expressly stated otherwise, SOLE MARKET PH is not the seller, buyer, payment processor, shipper, or a party to any separate sale between users.</p>
            <p>Buyers and sellers are responsible for checking product details, authenticity, condition, availability, price, payment arrangements, shipping, delivery, returns, and all other transaction terms before proceeding. Please verify the other party and keep your transaction records.</p>
            <p>To the extent permitted by applicable law, SOLE MARKET PH is not responsible for separate agreements, payments, delivery arrangements, product condition, or disputes between buyers and sellers. Nothing in these Terms excludes liability that cannot lawfully be excluded.</p>
            <Link href="/terms" className="smp-transaction-reminder-terms" onClick={() => setShowTransactionReminder(false)}>Read full Terms of Use ↗</Link>
            <button type="button" className="smp-transaction-reminder-ok" onClick={() => setShowTransactionReminder(false)}>I Understand</button>
          </section>
        </div>
      )}

      {imageViewer && (
        <div className="smp-image-viewer-backdrop" role="dialog" aria-modal="true" aria-label={`Photo viewer: ${imageViewer.title}`} onClick={() => setImageViewer(null)}>
          <div className="smp-image-viewer-panel" onClick={event => event.stopPropagation()}>
            <div className="smp-image-viewer-toolbar">
              <span className="smp-image-viewer-count">{imageViewer.index + 1} / {imageViewer.images.length}</span>
              <div className="smp-image-viewer-tools">
                <button type="button" aria-label="Zoom in" onClick={() => setImageZoom(value => Math.min(3, Number((value + 0.5).toFixed(1))))}>＋</button>
                <button type="button" aria-label="Zoom out" onClick={() => setImageZoom(value => Math.max(1, Number((value - 0.5).toFixed(1))))}>－</button>
                <button type="button" aria-label="Reset zoom" onClick={() => setImageZoom(1)}>↺</button>
                <button type="button" aria-label="Close photo viewer" onClick={() => setImageViewer(null)}>×</button>
              </div>
            </div>
            <div className="smp-image-viewer-stage"
              onTouchStart={event => { imageTouchStartX.current = event.touches[0]?.clientX ?? null; }}
              onTouchEnd={event => {
                const start = imageTouchStartX.current;
                const end = event.changedTouches[0]?.clientX;
                imageTouchStartX.current = null;
                if (start !== null && typeof end === "number" && Math.abs(end - start) > 45 && imageViewer.images.length > 1) changeViewerImage(end < start ? 1 : -1);
              }}>
              {imageViewer.images.length > 1 && <button className="smp-image-viewer-nav smp-image-viewer-prev" type="button" aria-label="Previous photo" onClick={() => changeViewerImage(-1)}>‹</button>}
              <img className="smp-image-viewer-image" src={imageViewer.images[imageViewer.index]} alt={imageViewer.title} draggable={false} style={{ transform: `scale(${imageZoom})` }} />
              {imageViewer.images.length > 1 && <button className="smp-image-viewer-nav smp-image-viewer-next" type="button" aria-label="Next photo" onClick={() => changeViewerImage(1)}>›</button>}
            </div>
            {imageViewer.images.length > 1 && <div className="smp-image-viewer-dots" aria-label="Photo selection">
              {imageViewer.images.map((_, index) => <button key={index} type="button" aria-label={`Show photo ${index + 1}`} aria-current={index === imageViewer.index ? "true" : undefined} className={index === imageViewer.index ? "active" : ""} onClick={() => { setImageZoom(1); setImageViewer(current => current ? { ...current, index } : current); }} />)}
            </div>}
          </div>
        </div>
      )}

      {showVisualSearch && (
        <div className="visual-search-backdrop" role="presentation" onClick={() => setShowVisualSearch(false)}>
          <section className="visual-search-modal" role="dialog" aria-modal="true" aria-labelledby="visual-search-title" onClick={event => event.stopPropagation()}>
            <button className="visual-search-close" type="button" aria-label="Close image search" onClick={() => setShowVisualSearch(false)}>×</button>
            <div className="visual-search-heading">
              <span className="visual-search-heading-icon" aria-hidden="true">⌕</span>
              <div><h2 id="visual-search-title">Search by Image</h2><p>Upload a photo of the shoes you’re looking for, and we’ll find matching listings from SOLE MARKET PH.</p></div>
            </div>
            <input ref={visualSearchInputRef} className="visual-search-file-input" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={event => {
              const file = event.target.files?.[0];
              if (!file) return;
              if (!file.type.startsWith("image/")) { setVisualSearchStatus("Please choose an image file."); return; }
              if (file.size > 4 * 1024 * 1024) { setVisualSearchStatus("Image must be 4 MB or smaller for secure search."); return; }
              if (visualSearchPreview) URL.revokeObjectURL(visualSearchPreview);
              setVisualSearchPreview(URL.createObjectURL(file));
              setVisualSearchFile(file);
              setVisualSearchFileName(file.name);
              setVisualSearchStatus("Photo ready. Tap Find Matching Shoes to search marketplace listings.");
            }} />
            <div className="visual-search-content">
              <div className="visual-search-upload">
                {visualSearchPreview ? <img className="visual-search-upload-preview" src={visualSearchPreview} alt="Selected shoe for visual search" /> : <div className="visual-search-empty"><span aria-hidden="true">▧</span><strong>Upload or Take a Photo</strong><small>JPG, PNG, WEBP, or HEIC (max 4MB)</small></div>}
                <div className="visual-search-upload-actions">
                  <button type="button" className="visual-search-choose" onClick={() => visualSearchInputRef.current?.click()}>↑ Choose Photo</button>
                  <button type="button" className="visual-search-take" onClick={() => { if (visualSearchInputRef.current) { visualSearchInputRef.current.setAttribute("capture","environment"); visualSearchInputRef.current.click(); } }}>◎ Take Photo</button>
                </div>
                {visualSearchFileName && <small className="visual-search-filename">{visualSearchFileName}</small>}
              </div>
              <div className="visual-search-example">
                <span>Photo Example</span>
                <div className="visual-search-example-frame"><img src="https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=85" alt="Example sneaker photo" /></div>
              </div>
            </div>
            {visualSearchStatus && <p className="visual-search-status" role="status">{visualSearchStatus}</p>}
            <div className="visual-search-footer">
              <div><strong>Matching Products</strong><small>AI-powered visual matches from marketplace listings</small></div>
              <button type="button" disabled={!visualSearchFile || visualSearchLoading} onClick={async () => {
                if (!visualSearchFile || visualSearchLoading) return;
                setVisualSearchLoading(true);
                setVisualSearchStatus("AI is identifying the shoe...");
                try {
                  const formData = new FormData();
                  formData.append("image", visualSearchFile);
                  const candidates = products
                    .filter(product => !blockedSellerIds.includes(product.seller_id))
                    .map(product => ({
                      id: product.id,
                      imageUrl: product.product_images?.slice().sort((a, b) => a.sort_order - b.sort_order)[0]?.image_url || product.image_url
                    }))
                    .filter((item): item is { id: string; imageUrl: string } => typeof item.imageUrl === "string" && item.imageUrl.startsWith("https://"))
                    .slice(0, 12);
                  formData.append("candidates", JSON.stringify(candidates));
                  const response = await fetch("/api/visual-search", { method: "POST", body: formData });
                  const result = await response.json();
                  if (!response.ok) throw new Error(result.error || "Visual search is temporarily unavailable.");
                  const rankedIds = Array.isArray(result.ranked)
                    ? result.ranked.map((item: { id?: string }) => item.id).filter((id: unknown): id is string => typeof id === "string")
                    : [];
                  if (!rankedIds.length) throw new Error("Wala pang visually similar listings sa available product photos. Try another angle or clearer photo.");
                  const modelName = [result.brand, result.model].filter((value: unknown) => typeof value === "string" && value.trim()).join(" ").trim();
                  setVisualSearchModel(modelName);
                  setVisualSearchProductIds(rankedIds);
                  setQuery("");
                  setVisualSearchStatus((modelName ? "Identified model: " + modelName + ". " : "") + rankedIds.length + " visually similar marketplace listing(s) found. Product titles and spelling are not used for visual ranking.");
                  setShowVisualSearch(false);
                  if (visualSearchPreview) URL.revokeObjectURL(visualSearchPreview);
                  setVisualSearchPreview("");
                  setVisualSearchFile(null);
                  setVisualSearchFileName("");
                } catch (error) {
                  setVisualSearchStatus(error instanceof Error ? error.message : "Visual search failed. Please try again.");
                } finally {
                  setVisualSearchLoading(false);
                }
              }}>{visualSearchLoading ? "Analyzing Photo..." : "⌕ Find Matching Shoes"}</button>
            </div>
            <p className="visual-search-note">Your uploaded photo is used only to search product listings. It is not posted publicly.</p>
          </section>
        </div>
      )}

<style jsx>{`  .marketplace-page .marketplace-search-input .visual-search-trigger{display:flex!important;align-items:center!important;justify-content:center!important;flex:0 0 52px!important;width:52px!important;height:52px!important;margin-left:8px!important;border:1px solid #d7e0eb!important;border-radius:14px!important;background:#fff!important;color:#1877F2!important;cursor:pointer!important;box-shadow:0 1px 3px rgba(15,23,42,.06)!important}
  .marketplace-page .marketplace-search-input .visual-search-trigger svg{width:27px;height:27px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  .visual-search-backdrop{position:fixed;inset:0;z-index:100000;background:rgba(5,8,20,.76);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto}
  .visual-search-modal{position:relative;width:min(900px,100%);max-height:92vh;overflow:auto;border:1px solid #b46aff;border-radius:24px;background:#fff;color:#101828;box-shadow:0 24px 90px rgba(0,0,0,.35);padding:24px}
  .visual-search-close{position:absolute;top:14px;right:16px;border:0;background:transparent;color:#20263a;font-size:30px;cursor:pointer}
  .visual-search-heading{display:flex;align-items:center;gap:14px;padding-right:38px;margin-bottom:22px}
  .visual-search-heading-icon{display:grid;place-items:center;width:58px;height:58px;flex:0 0 58px;border-radius:17px;background:#f2e7ff;color:#781bd1;font-size:42px;font-weight:900}
  .visual-search-heading h2{margin:0 0 5px;font-size:25px;font-weight:900;letter-spacing:-.5px}
  .visual-search-heading p{margin:0;color:#475467;font-size:14px;line-height:1.5}
  .visual-search-file-input{display:none}
  .visual-search-content{display:grid;grid-template-columns:1.1fr .9fr;gap:18px;align-items:stretch}
  .visual-search-upload{min-height:250px;border:1.5px dashed #a78bca;border-radius:18px;background:#faf8ff;padding:18px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px}
  .visual-search-empty{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center}
  .visual-search-empty span{font-size:48px;color:#791dd2}
  .visual-search-empty strong{font-size:18px;font-weight:900}
  .visual-search-empty small,.visual-search-filename{color:#667085;font-size:12px}
  .visual-search-upload-preview{width:100%;height:210px;object-fit:contain;border-radius:12px;background:#f1f2f5}
  .visual-search-upload-actions{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}
  .visual-search-choose,.visual-search-take{min-height:44px;padding:10px 17px;border-radius:12px;font-size:14px;font-weight:850;cursor:pointer}
  .visual-search-choose{border:1px solid #7619c9;background:linear-gradient(135deg,#9227e8,#5d16b5);color:#fff}
  .visual-search-take{border:1px solid #d0d5dd;background:#fff;color:#20263a}
  .visual-search-example{position:relative;min-height:250px;border-radius:18px;background:#f2f3f6;padding:18px;display:flex;align-items:center;justify-content:center}
  .visual-search-example>span{position:absolute;top:12px;left:14px;padding:5px 10px;border-radius:99px;background:#fff;color:#20263a;font-size:11px;font-weight:850}
  .visual-search-example-frame{width:100%;height:215px;border:3px solid #7b24ce;border-radius:15px;overflow:hidden}
  .visual-search-example-frame img{width:100%;height:100%;object-fit:contain;background:#e9e9ed}
  .visual-search-status{margin:14px 0 0;padding:10px 12px;border-radius:10px;background:#f4ebff;color:#55208a;font-size:13px;line-height:1.45}
  .visual-search-footer{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-top:20px;padding-top:18px;border-top:1px solid #e4e7ec}
  .visual-search-footer>div{display:flex;flex-direction:column;gap:4px}
  .visual-search-footer strong{font-size:20px;font-weight:900}
  .visual-search-footer small{color:#667085;font-size:12px}
  .visual-search-footer button{min-height:44px;padding:10px 18px;border:0;border-radius:12px;background:linear-gradient(135deg,#9227e8,#5d16b5);color:#fff;font-weight:900;white-space:nowrap;cursor:pointer}
  .visual-search-footer button:disabled{opacity:.45;cursor:not-allowed}
  .visual-search-note{margin:12px 0 0;color:#667085;font-size:11px;line-height:1.4}
  @media(max-width:640px){.marketplace-page .marketplace-search-input .visual-search-trigger{flex-basis:42px!important;width:42px!important;height:42px!important;margin-left:5px!important;border-radius:12px!important}.marketplace-page .marketplace-search-input .visual-search-trigger svg{width:23px;height:23px}.visual-search-backdrop{padding:9px;align-items:flex-start}.visual-search-modal{margin:12px 0;padding:17px;border-radius:19px;max-height:94vh}.visual-search-heading{gap:10px;margin-bottom:15px}.visual-search-heading-icon{width:44px;height:44px;flex-basis:44px;font-size:32px;border-radius:13px}.visual-search-heading h2{font-size:20px}.visual-search-heading p{font-size:12px}.visual-search-content{grid-template-columns:1fr;gap:12px}.visual-search-upload{min-height:205px;padding:13px}.visual-search-example{min-height:150px;padding:13px}.visual-search-example-frame{height:130px}.visual-search-upload-preview{height:160px}.visual-search-footer{align-items:stretch;flex-direction:column}.visual-search-footer strong{font-size:18px}.visual-search-footer button{width:100%}}
  .marketplace-results-layout{display:grid;grid-template-columns:minmax(0,1fr);gap:18px;align-items:start;margin-top:16px}
  .marketplace-results-layout .marketplace-sidebar-filters{display:none}
  .marketplace-results-layout.is-sidebar-visible{grid-template-columns:230px minmax(0,1fr)}
  .marketplace-results-layout.is-sidebar-visible .marketplace-sidebar-filters{display:block}

  .marketplace-sidebar-see-more{border:0;background:transparent;padding:2px 0 1px 24px;text-align:left;color:#075ce5;font-size:11px;font-weight:800;cursor:pointer}
  .marketplace-sidebar-filters{align-self:stretch}
  @media(min-width:761px){.marketplace-sidebar-filters{position:sticky;top:82px;max-height:calc(100vh - 96px);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;}}

  .marketplace-sidebar-filters{position:sticky;top:84px;max-height:calc(100vh - 100px);overflow:auto;background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:14px 13px;box-shadow:0 3px 14px rgba(15,23,42,.045)}
  .marketplace-sidebar-heading{display:flex;align-items:center;justify-content:space-between;padding:0 2px 12px;border-bottom:1px solid #edf0f5}
  .marketplace-sidebar-heading h3{margin:0;font-size:17px;font-weight:900;color:#101828;display:flex;align-items:center;gap:8px}
  .marketplace-sidebar-heading button{border:0;background:none;color:#6d28d9;font-size:12px;font-weight:800;cursor:pointer}
  .marketplace-sidebar-group{padding:11px 1px;border-bottom:1px solid #edf0f5}
  .marketplace-sidebar-group:last-child{border-bottom:0}
  .marketplace-sidebar-group-title{width:100%;display:flex;align-items:center;justify-content:space-between;border:0;background:transparent;padding:0;color:#111827;font-size:14px;font-weight:900;text-align:left;cursor:pointer}
  .marketplace-sidebar-group-title span{color:#64748b;font-size:16px}
  .marketplace-sidebar-options{display:grid;gap:8px;margin-top:10px}
  .marketplace-sidebar-options label{display:flex;align-items:center;gap:9px;min-height:20px;color:#263244;font-size:12px;font-weight:650;cursor:pointer}
  .marketplace-sidebar-options input{width:15px;height:15px;accent-color:#075ce5;flex:0 0 15px;margin:0}
  .marketplace-sidebar-inline input,.marketplace-sidebar-price input,.marketplace-sidebar-location select{width:100%;min-width:0;border:1px solid #dbe2ec;border-radius:8px;padding:8px 9px;font-size:12px;background:#fff;color:#172033}
  .marketplace-sidebar-price{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:10px}
  .marketplace-sidebar-location{display:grid;gap:7px;margin-top:10px}
  .marketplace-sidebar-location button{border:1px solid #dbe2ec;background:#f8fafc;border-radius:8px;padding:8px;color:#075ce5;font-size:12px;font-weight:800}
  .marketplace-results-main{min-width:0}
  .marketplace-results-main>.listing-type-switch{margin-top:0}
  @media(max-width:1100px){.marketplace-results-layout{grid-template-columns:205px minmax(0,1fr);gap:12px}.marketplace-sidebar-filters{padding:11px}}
  @media(max-width:760px){.marketplace-results-layout{display:block;margin-top:10px}.marketplace-sidebar-filters{display:none}.marketplace-results-main>.listing-type-switch{margin-top:0}}
  /* Temporarily hide the mobile filter UI only; desktop filters remain unchanged. */
  @media(max-width:760px){.mobile-filter-button,.mobile-filter-drawer,.marketplace-sidebar-filters{display:none!important}}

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
    background:#fff !important;
    border:1px solid #dbe3ed !important;
    box-shadow:0 2px 8px rgba(15,23,42,.04) !important;
  }
  .marketplace-page .marketplace-search-input .search-icon {
    color:#1877F2 !important;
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
    color:#111827 !important;
    font-size:16px !important;
    font-weight:650 !important;
    box-shadow:none !important;
  }
  .marketplace-page .marketplace-search-input input::placeholder { color:rgba(55,65,81,.68) !important; opacity:1; }
  .marketplace-page .marketplace-search-input .clear-search { color:#374151 !important; }
  .marketplace-page .marketplace-search-input .voice-search-trigger { background:#fff !important; color:#1877F2 !important; border:1px solid #d7e0eb !important; border-radius:12px !important; box-shadow:0 1px 3px rgba(15,23,42,.06) !important; } .marketplace-page .marketplace-search-input .voice-search-trigger.is-listening { background:rgba(239,68,68,.10) !important; color:#ef4444 !important; border-color:#ef4444 !important; animation:communityMicPulse 1s ease-in-out infinite !important; }
  .marketplace-page .marketplace-search-input .visual-search-trigger { background:#fff !important; color:#1877F2 !important; border:1px solid #d7e0eb !important; border-radius:13px !important; box-shadow:0 1px 3px rgba(15,23,42,.06) !important; }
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



      /* Mobile marketplace sizes: one horizontal swipe row per sizing system.
         Desktop sizing layout remains unchanged. */
      @media(max-width:640px){
        .smp-v2-size-row{
          position:relative!important;
          grid-template-columns:minmax(0,25%) minmax(0,1fr)!important;
          gap:4px!important;
          overflow:hidden!important;
        }
        .smp-v2-size-chips{
          display:flex!important;
          flex-flow:row nowrap!important;
          align-items:center!important;
          justify-content:flex-start!important;
          gap:5px!important;
          width:100%!important;
          min-width:0!important;
          overflow-x:auto!important;
          overflow-y:hidden!important;
          padding:1px 21px 4px 0!important;
          scrollbar-width:none!important;
          -webkit-overflow-scrolling:touch!important;
          overscroll-behavior-x:contain!important;
          scroll-snap-type:x proximity!important;
          touch-action:pan-x pan-y!important;
          cursor:grab!important;
        }
        .smp-v2-size-chips:active{cursor:grabbing!important}
        .smp-v2-size-chips::-webkit-scrollbar{display:none!important}
        .smp-v2-size-chip{
          flex:0 0 auto!important;
          scroll-snap-align:start!important;
        }
        .smp-v2-size-row::after{
          content:"›"!important;
          position:absolute!important;
          z-index:2!important;
          right:3px!important;
          top:50%!important;
          transform:translateY(-50%)!important;
          display:flex!important;
          align-items:center!important;
          justify-content:center!important;
          width:17px!important;
          height:25px!important;
          border-radius:999px!important;
          background:linear-gradient(90deg,rgba(246,248,251,.72),#f6f8fb 38%)!important;
          color:#075ce5!important;
          font-size:21px!important;
          font-weight:900!important;
          line-height:1!important;
          pointer-events:none!important;
        }
      }

      /* Final mobile override: prevent the later compact-card rules from wrapping size chips. */
      @media(max-width:640px){
        .smp-v2-size-row>.smp-v2-size-chips{
          display:flex!important;
          flex-direction:row!important;
          flex-wrap:nowrap!important;
          white-space:nowrap!important;
          box-sizing:border-box!important;
          width:100%!important;
          min-width:0!important;
          padding:1px 27px 5px 0!important;
          margin:0!important;
          overflow-x:auto!important;
          overflow-y:hidden!important;
          scrollbar-width:none!important;
          -webkit-overflow-scrolling:touch!important;
          overscroll-behavior-x:contain!important;
          scroll-padding-inline:0 12px!important;
          scroll-snap-type:x proximity!important;
          touch-action:pan-x pan-y!important;
        }
        .smp-v2-size-row>.smp-v2-size-chips::-webkit-scrollbar{display:none!important}
        .smp-v2-size-row>.smp-v2-size-chips>.smp-v2-size-chip{flex:0 0 auto!important;scroll-snap-align:start!important}
        .smp-v2-size-row::after{
          content:"›"!important;
          position:absolute!important;
          z-index:2!important;
          right:3px!important;
          top:50%!important;
          transform:translateY(-50%)!important;
          display:flex!important;
          align-items:center!important;
          justify-content:center!important;
          width:18px!important;
          height:25px!important;
          border-radius:999px!important;
          background:linear-gradient(90deg,rgba(246,248,251,.72),#f6f8fb 38%)!important;
          color:#075ce5!important;
          font-size:22px!important;
          font-weight:900!important;
          line-height:1!important;
          pointer-events:none!important;
        }
      }


  /* SOLE MARKET PH — refined product-card finish (visual-only, scoped to marketplace cards). */
  .marketplace-page .smp-v2-product-card{
    border:1.5px solid #b8d0ec!important;
    border-radius:18px!important;
    background:#fff!important;
    box-shadow:0 5px 18px rgba(21,72,132,.09)!important;
  }
  .marketplace-page .smp-v2-status-badge{
    background:#ffdf00!important;color:#111827!important;
    border:1px solid #f2cf00!important;border-radius:999px!important;
    font-weight:900!important;letter-spacing:.01em!important;
  }
  .marketplace-page .smp-v2-tag{
    min-height:29px!important;padding:6px 10px!important;
    border:1px solid #d7e3f2!important;border-radius:999px!important;
    background:#f5f8fd!important;color:#29415f!important;
    font-weight:800!important;
  }
  .marketplace-page .smp-v2-tag b{
    color:#1262cc!important;font-size:12px!important;
  }
  .marketplace-page .smp-v2-tag-video,
  .marketplace-page .smp-v2-tag-vouch{
    background:#edf5ff!important;border-color:#cbdff8!important;color:#174b91!important;
  }
  .marketplace-page .smp-v2-main-content{align-items:start!important}
  .marketplace-page .smp-v2-size-section{
    align-self:start!important;padding:10px!important;
    border:1px solid #dce7f5!important;border-radius:15px!important;
    background:#fbfdff!important;
  }
  .marketplace-page .smp-v2-size-heading{
    display:flex!important;align-items:center!important;gap:7px!important;
    color:#173f78!important;font-weight:900!important;
  }
  .marketplace-page .smp-v2-size-table{
    border:1px solid #dce8f7!important;border-radius:13px!important;
    background:#f1f7ff!important;
  }
  .marketplace-page .smp-v2-size-row+.smp-v2-size-row{border-top:1px solid #dce8f7!important}
  .marketplace-page .smp-v2-size-chip{
    min-width:36px!important;min-height:36px!important;
    border:1px solid #cbd9eb!important;border-radius:999px!important;
    background:#fff!important;color:#172b45!important;
    box-shadow:0 1px 3px rgba(23,59,104,.08)!important;
  }
  .marketplace-page .smp-v2-price{
    border-radius:12px!important;
    background:linear-gradient(135deg,#e7f2ff,#d9eaff)!important;
    color:#064eae!important;font-weight:950!important;
  }
  .marketplace-page .smp-v2-card-footer{
    gap:9px!important;padding-top:9px!important;border-top:1px solid #dce7f5!important;
  }
  .marketplace-page .smp-v2-delivery{
    grid-template-columns:max-content minmax(0,1fr)!important;gap:9px!important;
  }
  .marketplace-page .smp-v2-delivery>strong{
    display:flex!important;align-items:center!important;gap:6px!important;
    color:#173d70!important;font-weight:900!important;
  }
  .marketplace-page .smp-v2-courier-list{gap:6px!important}
  .marketplace-page .smp-v2-courier-list span{
    min-height:30px!important;padding:6px 11px!important;
    border-radius:999px!important;background:#f8fbff!important;
    border-color:#d4e1f1!important;color:#23466f!important;
  }
  .marketplace-page .smp-v2-courier-list span:nth-child(4n+1){background:#fff7ed!important;border-color:#fed7aa!important;color:#c2410c!important}
  .marketplace-page .smp-v2-courier-list span:nth-child(4n+2){background:#fff1f2!important;border-color:#fecdd3!important;color:#be123c!important}
  .marketplace-page .smp-v2-courier-list span:nth-child(4n+3){background:#f0fdf4!important;border-color:#bbf7d0!important;color:#15803d!important}
  .marketplace-page .smp-v2-courier-list span:nth-child(4n){background:#faf5ff!important;border-color:#e9d5ff!important;color:#7e22ce!important}
  .marketplace-page .smp-v2-actions{
    display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;
    align-items:stretch!important;gap:10px!important;
  }
  .marketplace-page .smp-v2-actions>.smp-v2-stock-button{
    min-height:48px!important;padding:8px 10px!important;
    border:1.5px solid #075ce5!important;border-radius:13px!important;
    background:#fff!important;color:#0751c4!important;
    box-shadow:none!important;font-weight:900!important;
  }
  .marketplace-page .smp-v2-actions>.smp-v2-stock-button span{color:#0751c4!important}
  .marketplace-page .smp-v2-contact-actions>.smp-v2-message-button,
  .marketplace-page .smp-v2-contact-actions>span.smp-v2-message-button{
    min-height:48px!important;border:1px solid #075ce5!important;
    border-radius:13px!important;background:#075ce5!important;
    color:#fff!important;font-weight:900!important;
    box-shadow:0 3px 9px rgba(7,92,229,.14)!important;
  }
  .marketplace-page .smp-v2-contact-menu{border-radius:0 13px 13px 0!important}
  .marketplace-page .smp-v2-contact-menu-trigger{border-radius:0 13px 13px 0!important}
  .marketplace-page .smp-v2-footer-notices{
    display:flex!important;align-items:center!important;justify-content:space-between!important;
    gap:12px!important;width:100%!important;
  }
  .marketplace-page .smp-v2-report-button,
  .marketplace-page .smp-v2-reminder-link{
    display:inline-flex!important;align-items:center!important;gap:5px!important;
    min-height:26px!important;padding:3px 4px!important;
    color:#526174!important;font-size:11px!important;font-weight:750!important;
  }
  .marketplace-page .smp-v2-stock-button:focus-visible,
  .marketplace-page .smp-v2-message-button:focus-visible,
  .marketplace-page .smp-v2-contact-menu-trigger:focus-visible{
    outline:3px solid #93c5fd!important;outline-offset:2px!important;
  }
  @media(max-width:640px){
    .marketplace-page .smp-v2-product-card{padding:11px!important;gap:8px!important;border-radius:16px!important}
    .marketplace-page .smp-v2-size-section{padding:7px!important;border-radius:12px!important}
    .marketplace-page .smp-v2-size-chip{min-width:27px!important;min-height:27px!important;padding:4px!important}
    .marketplace-page .smp-v2-delivery{grid-template-columns:max-content minmax(0,1fr)!important;gap:6px!important}
    .marketplace-page .smp-v2-courier-list{flex-wrap:nowrap!important;overflow-x:auto!important}
    .marketplace-page .smp-v2-actions{grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;gap:7px!important}
    .marketplace-page .smp-v2-actions>.smp-v2-stock-button,
    .marketplace-page .smp-v2-contact-actions>.smp-v2-message-button,
    .marketplace-page .smp-v2-contact-actions>span.smp-v2-message-button{min-height:44px!important;padding:6px 5px!important;font-size:11px!important}
    .marketplace-page .smp-v2-footer-notices{gap:8px!important}
    .marketplace-page .smp-v2-report-button,
    .marketplace-page .smp-v2-reminder-link{font-size:10px!important}
  }

  /* Keep product condition, selling tags, and seller links on one compact row on phones. */
  @media(max-width:600px){
    .marketplace-page .smp-v2-tag-groups{
      display:flex!important;
      flex-flow:row nowrap!important;
      align-items:center!important;
      justify-content:flex-start!important;
      gap:3px!important;
      width:100%!important;
      min-width:0!important;
      overflow:visible!important;
    }
    .marketplace-page .smp-v2-tag-groups>.smp-v2-tag-list{
      display:flex!important;
      flex:0 1 auto!important;
      flex-flow:row nowrap!important;
      align-items:center!important;
      gap:3px!important;
      width:auto!important;
      min-width:0!important;
      white-space:nowrap!important;
    }
    .marketplace-page .smp-v2-seller-link-tags{
      display:flex!important;
      flex:0 0 auto!important;
      flex-flow:row nowrap!important;
      align-items:center!important;
      justify-content:flex-start!important;
      gap:3px!important;
      margin:0!important;
      min-width:0!important;
    }
    .marketplace-page .smp-v2-tag-groups .smp-v2-tag{
      flex:0 0 auto!important;
      min-height:21px!important;
      padding:3px 4px!important;
      gap:3px!important;
      font-size:8px!important;
      line-height:1!important;
      white-space:nowrap!important;
    }
    .marketplace-page .smp-v2-tag-groups .smp-v2-tag b{
      font-size:8px!important;
    }
  }


  .marketplace-page .smp-v2-srp-price{
    display:block!important;
    width:100%!important;
    margin:-2px 0 0!important;
    padding:1px 4px 3px!important;
    color:#64748b!important;
    font-size:clamp(10px,1.2vw,13px)!important;
    font-weight:750!important;
    line-height:1.2!important;
    text-align:center!important;
    white-space:nowrap!important;
  }
  .marketplace-page .smp-v2-srp-price span{
    color:#64748b!important;
    text-decoration:line-through!important;
    text-decoration-thickness:1.5px!important;
    text-decoration-color:#64748b!important;
  }
/* Mobile marketplace controls: remove the duplicate sort outline and align all three controls. */
  @media (max-width:640px) {
    .marketplace-page .mobile-filter-controls {
      display:grid!important;
      grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1fr)!important;
      align-items:stretch!important;
      gap:8px!important;
      width:100%!important;
      min-width:0!important;
    }
    .marketplace-page .mobile-filter-controls > .mobile-filter-button,
    .marketplace-page .mobile-filter-controls > .mobile-sort-control,
    .marketplace-page .mobile-filter-controls > .mobile-near-me-button {
      display:flex!important;
      position:relative!important;
      align-items:center!important;
      justify-content:center!important;
      width:100%!important;
      min-width:0!important;
      min-height:46px!important;
      height:46px!important;
      max-height:46px!important;
      box-sizing:border-box!important;
      margin:0!important;
      padding:0 8px!important;
      border-radius:11px!important;
      box-shadow:none!important;
      outline:0!important;
    }
    .marketplace-page .mobile-filter-controls > .mobile-sort-control {
      border:0!important;
      background:transparent!important;
      overflow:hidden!important;
      appearance:none!important;
      -webkit-appearance:none!important;
    }
    .marketplace-page .mobile-filter-controls > .mobile-sort-control::before {
      content:none!important;
      display:none!important;
    }
    .marketplace-page .mobile-filter-controls > .mobile-sort-control::after {
      content:""!important;
      position:absolute!important;
      right:12px!important;
      top:50%!important;
      width:7px!important;
      height:7px!important;
      margin-top:-5px!important;
      border-right:1.5px solid #64748b!important;
      border-bottom:1.5px solid #64748b!important;
      transform:rotate(45deg)!important;
      pointer-events:none!important;
    }
    .marketplace-page .mobile-filter-controls > .mobile-sort-control select,
    .marketplace-page .mobile-filter-controls > .mobile-sort-control .marketplace-filter-select {
      display:block!important;
      position:relative!important;
      width:100%!important;
      min-width:0!important;
      min-height:46px!important;
      height:46px!important;
      max-height:46px!important;
      box-sizing:border-box!important;
      margin:0!important;
      padding:0 27px 0 10px!important;
      border:1px solid #d7dee8!important;
      border-radius:11px!important;
      background:#fff!important;
      background-image:none!important;
      color:#172033!important;
      font-size:12px!important;
      font-weight:750!important;
      line-height:normal!important;
      text-align:center!important;
      white-space:nowrap!important;
      text-overflow:ellipsis!important;
      box-shadow:none!important;
      outline:none!important;
      appearance:none!important;
      -webkit-appearance:none!important;
    }
  }



      `}
      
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
              <p style={{margin:"0 0 16px",color:"#4B5563",fontSize:14,lineHeight:1.75}}>SOLE MARKET PH is a Philippine sneaker marketplace built to make buying and selling shoes easier, safer, and more convenient by connecting buyers with sellers nationwide. Buyers can contact sellers directly through available messaging links to ask questions and discuss their purchases.</p>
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

  /* Mobile-only: make the stock action match the Message Seller button sizing. */
  @media(max-width:640px){
    .marketplace-page .product-info-compact .seller-stock-action{
      display:flex!important;
      width:100%!important;max-width:100%!important;min-width:0!important;
      min-height:46px!important;height:auto!important;max-height:none!important;
      box-sizing:border-box!important;align-items:center!important;
      justify-content:center!important;gap:7px!important;
      margin-top:7px!important;padding:10px 8px!important;
      border-radius:11px!important;font-size:12px!important;
      line-height:1.2!important;font-weight:850!important;
      white-space:normal!important;overflow-wrap:anywhere!important;
    }
    .marketplace-page .product-info-compact .seller-stock-action span{
      display:inline-block!important;flex:0 1 auto!important;
      min-width:0!important;font-size:12px!important;
      line-height:1.2!important;letter-spacing:0!important;
      text-align:center!important;white-space:normal!important;
    }
    .marketplace-page .product-info-compact .seller-stock-action svg{
      display:block!important;flex:0 0 18px!important;
      width:18px!important;height:18px!important;
    }
    .marketplace-page .product-info-compact .seller-stock-action .message-arrow{
      display:inline-block!important;font-size:16px!important;
    }
  }

  /* Screenshot-matched horizontal marketplace cards on mobile. */
  @media(max-width:640px) {
    .marketplace-page .product-grid {
      display:grid !important;
      grid-template-columns:minmax(0,1fr) !important;
      gap:14px !important;
      align-items:stretch !important;
    }
    .marketplace-page .product-card {
      position:relative !important;
      display:grid !important;
      grid-template-columns:minmax(72px,27%) minmax(0,1fr) minmax(0,1fr) !important;
      grid-template-rows:auto auto auto auto auto !important;
      align-items:center !important;
      gap:7px !important;
      width:100% !important;
      min-width:0 !important;
      min-height:224px !important;
      height:auto !important;
      padding:9px !important;
      overflow:hidden !important;
      border:1.5px solid #3478BD !important;
      border-radius:19px !important;
      background:#fff !important;
      box-shadow:0 4px 13px rgba(20,64,120,.07) !important;
      box-sizing:border-box !important;
    }
    .marketplace-page .product-card > .approved-pill {
      position:absolute !important;
      z-index:3 !important;
      top:10px !important;
      left:10px !important;
      width:max-content !important;
      max-width:calc(27% - 12px) !important;
      padding:6px 8px !important;
      border-radius:999px !important;
      background:#FFD900 !important;
      color:#172033 !important;
      font-size:9px !important;
      line-height:1 !important;
      white-space:nowrap !important;
    }
    .marketplace-page .product-card > .product-photo-wrap {
      grid-column:1 !important;
      grid-row:1 / 6 !important;
      align-self:stretch !important;
      width:100% !important;
      height:100% !important;
      min-height:0 !important;
      aspect-ratio:auto !important;
      margin:0 !important;
      padding:5px !important;
      border-radius:14px !important;
      background:#F1F3F5 !important;
      box-sizing:border-box !important;
    }
    .marketplace-page .product-card > .product-photo-wrap > .product-photo {
      width:100% !important;
      height:100% !important;
      object-fit:contain !important;
      border-radius:9px !important;
    }
    .marketplace-page .product-card > .product-info-compact {
      display:contents !important;
    }
    .marketplace-page .product-info-compact > .product-brand {
      grid-column:2 !important;
      grid-row:1 !important;
      align-self:end !important;
      margin:0 !important;
      color:#2466AE !important;
      font-size:10px !important;
      line-height:1.15 !important;
      font-weight:900 !important;
      letter-spacing:.35px !important;
      overflow-wrap:anywhere !important;
    }
    .marketplace-page .product-info-compact > h3 {
      grid-column:2 !important;
      grid-row:2 !important;
      align-self:start !important;
      margin:0 !important;
      color:#182235 !important;
      font-size:clamp(11px,3.2vw,14px) !important;
      line-height:1.2 !important;
      font-weight:850 !important;
      overflow-wrap:anywhere !important;
    }
    .marketplace-page .product-info-compact > .product-condition-tags {
      grid-column:2 !important;
      grid-row:3 !important;
      display:flex !important;
      flex-wrap:wrap !important;
      align-items:center !important;
      gap:4px !important;
      min-width:0 !important;
      margin:0 !important;
    }
    .marketplace-page .product-info-compact .product-condition-badge,
    .marketplace-page .product-info-compact .product-selling-tag {
      min-height:24px !important;
      padding:4px 6px !important;
      border:1px solid #75A9E0 !important;
      border-radius:999px !important;
      background:#EDF6FF !important;
      color:#214F7C !important;
      font-size:8px !important;
      line-height:1.1 !important;
      font-weight:800 !important;
      white-space:nowrap !important;
    }
    .marketplace-page .product-info-compact > .product-size-pill {
      grid-column:2 !important;
      grid-row:4 !important;
      display:block !important;
      align-self:center !important;
      min-width:0 !important;
      margin:0 !important;
      padding:5px 0 !important;
      border:0 !important;
      border-radius:0 !important;
      border-top:1px solid #E4EAF1 !important;
      border-bottom:1px solid #E4EAF1 !important;
      background:transparent !important;
      color:#182235 !important;
      font-size:clamp(9px,2.7vw,11px) !important;
      line-height:1.3 !important;
      font-weight:850 !important;
      overflow-wrap:anywhere !important;
    }
    .marketplace-page .product-info-compact > .product-bottom-compact {
      grid-column:2 !important;
      grid-row:5 !important;
      display:flex !important;
      flex-direction:column !important;
      align-items:flex-start !important;
      justify-content:center !important;
      gap:4px !important;
      min-width:0 !important;
      margin:0 !important;
      padding:3px 0 0 !important;
      border:0 !important;
    }
    .marketplace-page .product-bottom-compact .price-label {
      display:none !important;
    }
    .marketplace-page .product-bottom-compact .product-price {
      margin:0 !important;
      color:#D9272E !important;
      font-size:clamp(15px,4.4vw,19px) !important;
      line-height:1.1 !important;
      font-weight:950 !important;
      letter-spacing:-.4px !important;
      white-space:nowrap !important;
    }
    .marketplace-page .product-bottom-compact .seller-identity-main {
      display:flex !important;
      align-items:center !important;
      gap:5px !important;
      min-width:0 !important;
    }
    .marketplace-page .product-bottom-compact .seller-avatar-mini {
      width:25px !important;
      height:25px !important;
      min-width:25px !important;
      max-width:25px !important;
      border-radius:50% !important;
      object-fit:cover !important;
    }
    .marketplace-page .product-bottom-compact .seller-profile-name {
      display:block !important;
      max-width:65px !important;
      color:#3B4655 !important;
      font-size:8px !important;
      line-height:1.15 !important;
      font-weight:800 !important;
      white-space:nowrap !important;
      overflow:hidden !important;
      text-overflow:ellipsis !important;
    }
    .marketplace-page .product-info-compact > .seller-transaction-badges {
      grid-column:3 !important;
      grid-row:1 !important;
      display:flex !important;
      flex-flow:row nowrap !important;
      align-items:center !important;
      justify-content:stretch !important;
      gap:4px !important;
      width:100% !important;
      min-width:0 !important;
      margin:0 !important;
    }
    .marketplace-page .seller-transaction-badge {
      display:inline-flex !important;
      flex:1 1 0 !important;
      min-width:0 !important;
      min-height:27px !important;
      max-width:none !important;
      padding:4px 3px !important;
      border:1.3px solid #75A9E0 !important;
      border-radius:999px !important;
      background:#EDF6FF !important;
      color:#214F7C !important;
      font-size:clamp(7px,2.15vw,9px) !important;
      line-height:1 !important;
      white-space:nowrap !important;
    }
    .marketplace-page .seller-transaction-label { font-size:inherit !important; }
    .marketplace-page .seller-transaction-check { font-size:12px !important; }
    .marketplace-page .product-info-compact > .listing-couriers {
      grid-column:3 !important;
      grid-row:2 !important;
      display:flex !important;
      flex-direction:column !important;
      justify-content:center !important;
      width:100% !important;
      min-width:0 !important;
      margin:0 !important;
      padding:6px !important;
      border:1.3px solid #B7CDE3 !important;
      border-radius:12px !important;
      background:#F3F8FE !important;
      overflow:hidden !important;
      box-sizing:border-box !important;
    }
    .marketplace-page .product-info-compact .listing-couriers-heading {
      display:block !important;
      width:100% !important;
      margin:0 0 4px !important;
      padding:0 !important;
      border:0 !important;
      background:transparent !important;
      color:#53677D !important;
      font-size:8px !important;
      line-height:1.1 !important;
      font-weight:900 !important;
      text-align:left !important;
      white-space:nowrap !important;
    }
    .marketplace-page .product-info-compact .listing-courier-chips {
      display:flex !important;
      flex-flow:row nowrap !important;
      align-items:center !important;
      gap:5px !important;
      width:100% !important;
      min-width:0 !important;
      padding:0 0 2px !important;
      overflow-x:auto !important;
      overflow-y:hidden !important;
    }
    .marketplace-page .product-info-compact .listing-courier-chip {
      flex:0 0 auto !important;
      min-height:25px !important;
      padding:4px 7px !important;
      border:1px solid #D2DFEC !important;
      border-radius:10px !important;
      background:#fff !important;
      color:#244A75 !important;
      font-size:8px !important;
      line-height:1 !important;
      white-space:nowrap !important;
    }
    .marketplace-page .product-info-compact > .seller-stock-action {
      grid-column:3 !important;
      grid-row:3 !important;
      display:flex !important;
      align-items:center !important;
      justify-content:center !important;
      gap:5px !important;
      width:100% !important;
      min-width:0 !important;
      min-height:39px !important;
      margin:0 !important;
      padding:6px 4px !important;
      border:1.4px solid #A7C9E8 !important;
      border-radius:12px !important;
      background:#EEF7FF !important;
      color:#4779AA !important;
      font-size:clamp(8px,2.35vw,10px) !important;
      line-height:1.1 !important;
      font-weight:850 !important;
      text-align:center !important;
      text-decoration:none !important;
      white-space:normal !important;
      box-sizing:border-box !important;
    }
    .marketplace-page .product-info-compact > .seller-stock-action svg {
      width:17px !important;
      height:17px !important;
      flex:0 0 17px !important;
      stroke-width:2.1 !important;
    }
    .marketplace-page .product-info-compact > .message-seller-btn-messenger {
      grid-column:3 !important;
      grid-row:4 !important;
      display:flex !important;
      align-items:center !important;
      justify-content:center !important;
      gap:4px !important;
      width:100% !important;
      min-width:0 !important;
      min-height:40px !important;
      margin:0 !important;
      padding:6px 4px !important;
      border-radius:12px !important;
      background:#075CE5 !important;
      color:#fff !important;
      font-size:clamp(8px,2.35vw,10px) !important;
      line-height:1.1 !important;
      font-weight:900 !important;
      text-align:center !important;
      white-space:nowrap !important;
      box-sizing:border-box !important;
    }
    .marketplace-page .product-info-compact > .message-seller-btn-messenger .messenger-logo {
      width:15px !important;
      height:15px !important;
      flex:0 0 15px !important;
    }
    .marketplace-page .product-info-compact > .message-seller-btn-messenger .message-arrow {
      font-size:12px !important;
    }
    .marketplace-page .product-info-compact > div:has(> .report-listing-btn) {
      grid-column:3 !important;
      grid-row:5 !important;
      display:flex !important;
      align-items:center !important;
      justify-content:center !important;
      min-width:0 !important;
      margin:0 !important;
    }
    .marketplace-page .product-info-compact .report-listing-btn {
      margin:0 !important;
      padding:3px 4px !important;
      color:#687386 !important;
      font-size:9px !important;
      line-height:1.1 !important;
      font-weight:750 !important;
      white-space:nowrap !important;
    }
  }

  /* Final mobile refinements: prevent clipped badges and overlapping actions. */
  @media(max-width:640px) {
    .marketplace-page .product-card {
      grid-template-columns:minmax(0,26%) minmax(0,1fr) minmax(0,1fr) !important;
      grid-template-rows:auto auto auto auto auto auto !important;
      row-gap:9px !important;
      overflow:visible !important;
    }
    .marketplace-page .product-info-compact > .product-condition-tags {
      display:flex !important;
      flex-flow:row nowrap !important;
      align-items:center !important;
      gap:4px !important;
      width:100% !important;
      overflow:visible !important;
      white-space:nowrap !important;
    }
    .marketplace-page .product-info-compact > .product-condition-tags > * {
      flex:0 1 auto !important;
      width:auto !important;
      min-width:0 !important;
      max-width:none !important;
      padding:4px 6px !important;
      font-size:clamp(7px,2vw,9px) !important;
      line-height:1.1 !important;
      white-space:nowrap !important;
      overflow-wrap:normal !important;
    }
    .marketplace-page .product-info-compact > .seller-transaction-badges {
      flex-flow:row nowrap !important;
      gap:4px !important;
      overflow:visible !important;
    }
    .marketplace-page .seller-transaction-badge {
      flex:1 1 0 !important;
      min-width:0 !important;
      padding:4px 2px !important;
      font-size:clamp(7px,1.9vw,9px) !important;
      white-space:nowrap !important;
      overflow:visible !important;
    }
    .marketplace-page .seller-transaction-badge .seller-transaction-label {
      min-width:0 !important;
      font-size:inherit !important;
      white-space:nowrap !important;
    }
    .marketplace-page .seller-transaction-badge .seller-transaction-check {
      font-size:11px !important;
    }
    .marketplace-page .product-info-compact .seller-stock-action,
    .marketplace-page .product-info-compact .message-seller-btn,
    .marketplace-page .product-info-compact .message-seller-btn-messenger {
      position:relative !important;
      inset:auto !important;
      float:none !important;
      transform:none !important;
      clear:both !important;
      display:flex !important;
      grid-column:3 !important;
      width:100% !important;
      min-width:0 !important;
      max-width:100% !important;
      height:auto !important;
      max-height:none !important;
      margin:0 !important;
      box-sizing:border-box !important;
      align-items:center !important;
      justify-content:center !important;
      text-align:center !important;
      white-space:normal !important;
      overflow-wrap:anywhere !important;
      z-index:1 !important;
    }
    .marketplace-page .product-info-compact .seller-stock-action {
      grid-row:3 !important;
      min-height:42px !important;
      padding:6px 4px !important;
      border:1.4px solid #A7C9E8 !important;
      border-radius:12px !important;
      background:#EEF7FF !important;
      color:#4779AA !important;
      font-size:clamp(8px,2.2vw,10px) !important;
      line-height:1.15 !important;
    }
    .marketplace-page .product-info-compact .message-seller-btn,
    .marketplace-page .product-info-compact .message-seller-btn-messenger {
      grid-row:4 !important;
      min-height:42px !important;
      padding:6px 4px !important;
      border-radius:12px !important;
      background:#075CE5 !important;
      color:#fff !important;
      font-size:clamp(8px,2.2vw,10px) !important;
      line-height:1.15 !important;
    }
    .marketplace-page .product-info-compact .report-listing-btn {
      grid-column:3 !important;
      grid-row:5 !important;
      position:static !important;
      transform:none !important;
      margin:0 auto !important;
    }
  }


  /* Hard reset mobile seller actions: each action occupies its own grid row. */
  @media (max-width:640px) {
    .marketplace-page .product-card .product-info-compact > a.message-seller-btn-messenger:not(.seller-stock-action),
    .marketplace-page .product-card .product-info-compact > span.message-seller-btn,
    .marketplace-page .product-card .product-info-compact > .seller-stock-action,
    .marketplace-page .product-card .product-info-compact > .seller-stock-action-disabled {
      position:static !important;
      inset:auto !important;
      top:auto !important;
      right:auto !important;
      bottom:auto !important;
      left:auto !important;
      float:none !important;
      transform:none !important;
      translate:none !important;
      display:flex !important;
      grid-column:3 !important;
      width:100% !important;
      min-width:0 !important;
      max-width:100% !important;
      height:auto !important;
      max-height:none !important;
      margin:0 !important;
      box-sizing:border-box !important;
      align-self:stretch !important;
      justify-self:stretch !important;
      overflow:visible !important;
      z-index:1 !important;
    }
    .marketplace-page .product-card .product-info-compact > .seller-stock-action,
    .marketplace-page .product-card .product-info-compact > .seller-stock-action-disabled {
      grid-row:3 !important;
      min-height:44px !important;
      padding:7px 5px !important;
      border:1.5px solid #8CB9E3 !important;
      border-radius:12px !important;
      background:#EDF6FF !important;
      color:#285B91 !important;
      box-shadow:none !important;
      font-size:10px !important;
      line-height:1.15 !important;
      font-weight:850 !important;
      white-space:normal !important;
      text-align:center !important;
    }
    .marketplace-page .product-card .product-info-compact > a.message-seller-btn-messenger:not(.seller-stock-action),
    .marketplace-page .product-card .product-info-compact > span.message-seller-btn {
      grid-row:4 !important;
      min-height:44px !important;
      padding:7px 5px !important;
      border:0 !important;
      border-radius:12px !important;
      background:#075CE5 !important;
      color:#fff !important;
      box-shadow:none !important;
      font-size:10px !important;
      line-height:1.15 !important;
      font-weight:900 !important;
      white-space:normal !important;
      text-align:center !important;
    }
    .marketplace-page .product-card .product-info-compact > .seller-stock-action > span,
    .marketplace-page .product-card .product-info-compact > a.message-seller-btn-messenger:not(.seller-stock-action) > span {
      position:static !important;
      display:inline !important;
      flex:0 1 auto !important;
      min-width:0 !important;
      width:auto !important;
      height:auto !important;
      margin:0 !important;
      padding:0 !important;
      transform:none !important;
      white-space:normal !important;
      text-align:center !important;
      line-height:1.15 !important;
      overflow-wrap:anywhere !important;
    }
    .marketplace-page .product-card .product-info-compact > .seller-stock-action .message-arrow,
    .marketplace-page .product-card .product-info-compact > a.message-seller-btn-messenger:not(.seller-stock-action) .message-arrow {
      position:static !important;
      flex:0 0 auto !important;
      transform:none !important;
      margin:0 !important;
    }
    .marketplace-page .product-card .product-info-compact > .seller-stock-action > svg,
    .marketplace-page .product-card .product-info-compact > a.message-seller-btn-messenger:not(.seller-stock-action) > svg {
      position:static !important;
      flex:0 0 17px !important;
      width:17px !important;
      height:17px !important;
      transform:none !important;
      margin:0 !important;
    }
  }

  /* SOLE MARKET PH — clean v2 product card system. Isolated from legacy card styles. */
  .smp-v2-card-grid{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:16px!important;align-items:start!important}
  .smp-v2-product-card,.smp-v2-product-card *{box-sizing:border-box!important}
  .smp-v2-product-card{
    display:flex!important;flex-direction:column!important;align-items:stretch!important;
    width:100%!important;min-width:0!important;height:auto!important;min-height:0!important;
    margin:0!important;padding:15px!important;gap:11px!important;overflow:hidden!important;
    border:1.5px solid #1670e8!important;border-radius:18px!important;background:#fff!important;
    box-shadow:0 3px 13px rgba(22,112,232,.09)!important;transform:none!important;
  }
  .smp-v2-card-heading{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:9px!important;width:100%!important;min-width:0!important}
  .smp-v2-seller-heading{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:space-between!important;gap:10px!important;width:100%!important;min-width:0!important}
  .smp-v2-status-badge{display:inline-flex!important;align-items:center!important;flex:0 0 auto!important;min-height:29px!important;padding:6px 12px!important;border-radius:999px!important;background:#ffdf00!important;color:#172033!important;font-size:12px!important;font-weight:900!important;line-height:1!important;white-space:nowrap!important}
  .smp-v2-product-title{display:block!important;width:100%!important;margin:0!important;color:#111827!important;font-size:clamp(19px,2vw,25px)!important;font-weight:900!important;line-height:1.2!important;overflow-wrap:anywhere!important}
  .smp-v2-tag-groups{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;width:100%!important;min-width:0!important}
  .smp-v2-tag-groups>.smp-v2-tag-list{display:flex!important;flex:1 1 auto!important;flex-flow:row wrap!important;align-items:center!important;gap:7px!important;width:auto!important;min-width:0!important}
  .smp-v2-seller-link-tags{display:flex!important;flex:0 0 auto!important;align-items:center!important;justify-content:flex-end!important;gap:7px!important;margin-left:auto!important}
  .smp-v2-clickable-tag{
    display:inline-flex!important;align-items:center!important;justify-content:center!important;
    text-decoration:none!important;cursor:pointer!important;touch-action:manipulation!important;
    -webkit-tap-highlight-color:transparent!important;
    transition:transform .18s cubic-bezier(.2,.8,.2,1),box-shadow .18s ease,background-color .18s ease,filter .18s ease!important;
    will-change:transform;
  }
  .smp-v2-clickable-tag:hover{filter:brightness(.97)!important;transform:translateY(-1px)!important;box-shadow:0 3px 9px rgba(22,91,180,.12)!important}
  .smp-v2-clickable-tag:active{filter:brightness(.94)!important;transform:scale(.95)!important;box-shadow:0 1px 3px rgba(22,91,180,.10)!important}
  .smp-v2-clickable-tag:focus-visible{outline:2px solid #1262d6!important;outline-offset:3px!important}
  @media(prefers-reduced-motion:reduce){.smp-v2-clickable-tag{transition:none!important}.smp-v2-clickable-tag:hover,.smp-v2-clickable-tag:active{transform:none!important}}
  .smp-v2-tag-list{display:flex!important;flex-flow:row wrap!important;align-items:center!important;gap:7px!important;width:100%!important;min-width:0!important}
  .smp-v2-tag{display:inline-flex!important;flex:0 0 auto!important;align-items:center!important;gap:6px!important;min-height:29px!important;padding:6px 10px!important;border:1px solid #e2e8f0!important;border-radius:999px!important;background:#f8fafc!important;color:#26364c!important;font-size:12px!important;font-weight:800!important;line-height:1.1!important;white-space:nowrap!important}
  .smp-v2-tag b{color:#075ce5!important;font-size:12px!important}
  .smp-v2-tag-video,.smp-v2-tag-vouch{background:#eff6ff!important;border-color:#d8e7fb!important;color:#174b91!important}
  .smp-v2-main-content{display:grid!important;grid-template-columns:minmax(0, min(34%, 300px)) minmax(0,1fr)!important;align-items:stretch!important;gap:14px!important;width:100%!important;min-width:0!important}
  .smp-v2-photo-wrap{position:relative!important;display:block!important;width:100%!important;min-width:0!important;height:auto!important;min-height:0!important;max-height:none!important;aspect-ratio:4/5!important;margin:0!important;padding:0!important;overflow:hidden!important;border-radius:13px!important;background:#f3f6fa!important}
  .smp-v2-image-viewer-trigger{cursor:zoom-in!important}
  .smp-image-viewer-backdrop{position:fixed!important;inset:0!important;z-index:100000!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:18px!important;background:rgba(5,10,20,.82)!important;backdrop-filter:blur(5px)!important}
  .smp-image-viewer-panel{display:flex!important;flex-direction:column!important;width:min(100%,900px)!important;max-height:92dvh!important;min-height:0!important;overflow:hidden!important;border-radius:18px!important;background:#111!important;box-shadow:0 24px 70px rgba(0,0,0,.4)!important}
  .smp-image-viewer-toolbar{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:12px!important;min-height:58px!important;padding:8px 14px!important;color:#fff!important}
  .smp-image-viewer-count{font-size:14px!important;font-weight:800!important;white-space:nowrap!important}
  .smp-image-viewer-tools{display:flex!important;align-items:center!important;gap:8px!important}
  .smp-image-viewer-tools button,.smp-image-viewer-nav{display:grid!important;place-items:center!important;width:38px!important;height:38px!important;padding:0!important;border:0!important;border-radius:50%!important;background:rgba(255,255,255,.12)!important;color:#fff!important;font-size:25px!important;font-weight:700!important;line-height:1!important;cursor:pointer!important}
  .smp-image-viewer-stage{position:relative!important;display:flex!important;align-items:center!important;justify-content:center!important;min-height:0!important;height:min(72dvh,760px)!important;overflow:hidden!important;background:#080808!important;touch-action:pan-y!important}
  .smp-image-viewer-image{display:block!important;max-width:100%!important;max-height:100%!important;width:auto!important;height:auto!important;object-fit:contain!important;transition:transform .18s ease!important;user-select:none!important}
  .smp-image-viewer-nav{position:absolute!important;top:50%!important;z-index:2!important;transform:translateY(-50%)!important;width:46px!important;height:46px!important;background:rgba(0,0,0,.48)!important;font-size:34px!important}
  .smp-image-viewer-prev{left:10px!important}.smp-image-viewer-next{right:10px!important}
  .smp-image-viewer-dots{display:flex!important;justify-content:center!important;align-items:center!important;gap:10px!important;min-height:44px!important;padding:8px!important}
  .smp-image-viewer-dots button{width:10px!important;height:10px!important;padding:0!important;border:0!important;border-radius:50%!important;background:#888!important}
  .smp-image-viewer-dots button.active{background:#1670ff!important}
  @media(max-width:640px){.smp-image-viewer-backdrop{padding:10px!important}.smp-image-viewer-panel{width:100%!important;max-height:88dvh!important;border-radius:15px!important}.smp-image-viewer-toolbar{min-height:50px!important;padding:6px 10px!important}.smp-image-viewer-tools{gap:5px!important}.smp-image-viewer-tools button{width:34px!important;height:34px!important;font-size:22px!important}.smp-image-viewer-stage{height:70dvh!important;max-height:70dvh!important}.smp-image-viewer-nav{width:40px!important;height:40px!important}}
  .smp-v2-product-image{display:block!important;width:100%!important;height:100%!important;min-width:0!important;min-height:0!important;max-width:none!important;max-height:none!important;object-fit:contain!important;object-position:center!important;padding:0!important;margin:0!important}
  .smp-v2-photo-empty{display:grid!important;place-items:center!important;width:100%!important;height:100%!important;font-size:40px!important}
  .smp-v2-photo-count{position:absolute!important;right:7px!important;bottom:7px!important;padding:4px 7px!important;border-radius:999px!important;background:#101828cc!important;color:#fff!important;font-size:10px!important;font-weight:800!important}
  .smp-v2-size-section{display:flex!important;flex-direction:column!important;align-items:stretch!important;justify-content:flex-start!important;gap:7px!important;width:100%!important;min-width:0!important;margin:0!important;padding:0!important}
  .smp-v2-size-heading{display:block!important;margin:0!important;padding:0!important;color:#172033!important;font-size:15px!important;font-weight:900!important;line-height:1.25!important;white-space:normal!important}
  .smp-v2-size-table{display:flex!important;flex-direction:column!important;width:100%!important;min-width:0!important;margin:0!important;padding:0!important;border-radius:13px!important;background:#f6f8fb!important;overflow:hidden!important}
  .smp-v2-size-row{display:grid!important;grid-template-columns:minmax(0, 28%) minmax(0,1fr)!important;align-items:center!important;gap:6px!important;width:100%!important;min-width:0!important;margin:0!important;padding:10px 8px!important}
  .smp-v2-size-row+.smp-v2-size-row{border-top:1px solid #e4eaf1!important}
  .smp-v2-size-label{display:flex!important;align-items:center!important;gap:5px!important;min-width:0!important;margin:0!important;color:#26364c!important;font-size:12px!important;font-weight:900!important;line-height:1.2!important;overflow-wrap:anywhere!important}
  .smp-v2-size-label span{flex:0 0 auto!important;color:#075ce5!important;font-size:17px!important;line-height:1!important}
  .smp-v2-size-women .smp-v2-size-label,.smp-v2-size-women .smp-v2-size-label span{color:#c21865!important}
  .smp-v2-size-chips{display:flex!important;flex-flow:row wrap!important;align-items:center!important;justify-content:flex-start!important;gap:5px!important;width:100%!important;min-width:0!important;margin:0!important;padding:0!important}
  .smp-v2-size-chip{display:inline-flex!important;flex:0 0 auto!important;align-items:center!important;justify-content:center!important;min-width:35px!important;min-height:32px!important;margin:0!important;padding:5px 7px!important;border:1px solid #dce2ea!important;border-radius:999px!important;background:#fff!important;color:#172033!important;font-size:12px!important;font-weight:850!important;line-height:1!important}
  .smp-v2-no-sizes{padding:10px!important;border-radius:11px!important;background:#f6f8fb!important;color:#687386!important;font-size:12px!important}
  .smp-v2-photo-column{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:7px!important;width:100%!important;min-width:0!important}
  .smp-v2-price{display:block!important;flex:0 0 auto!important;width:100%!important;margin:0!important;padding:8px 10px!important;border-radius:11px!important;background:#eaf4ff!important;color:#0755c9!important;font-size:clamp(20px,2.5vw,28px)!important;font-weight:950!important;line-height:1.05!important;text-align:center!important;white-space:nowrap!important}
  .smp-v2-seller-profile-link{display:inline-flex!important;align-items:center!important;max-width:min(78%,420px)!important;min-width:0!important;padding:5px 10px 5px 5px!important;border-radius:999px!important;background:#edf5ff!important;color:#0755c9!important;text-decoration:underline!important;text-decoration-thickness:1.5px!important;text-underline-offset:2px!important;cursor:pointer!important;transition:background .15s ease,box-shadow .15s ease!important}
  .smp-v2-seller-profile-link:focus-visible{outline:3px solid #7db5ff!important;outline-offset:2px!important}
  .smp-v2-seller-profile-link:active{background:#dcecff!important}
  .smp-v2-seller-link-arrow{flex:0 0 auto!important;color:#0755c9!important;font-size:16px!important;font-weight:900!important;line-height:1!important}
  .smp-v2-seller{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;gap:8px!important;min-width:0!important;margin:0!important;color:#253247!important;font-size:13px!important;font-weight:850!important}
  .smp-v2-seller img,.smp-v2-seller-fallback{display:block!important;flex:0 0 34px!important;width:34px!important;height:34px!important;min-width:34px!important;max-width:34px!important;border-radius:50%!important;object-fit:cover!important}
  .smp-v2-seller-fallback{display:grid!important;place-items:center!important;background:#e8f1fb!important;color:#1456a0!important}
  .smp-v2-seller>span:last-child{display:block!important;min-width:0!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}
  .smp-v2-card-footer{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:9px!important;width:100%!important;min-width:0!important;margin:0!important;padding:9px 0 0!important;border-top:1px solid #edf0f4!important}
  .smp-v2-delivery{display:grid!important;grid-template-columns:max-content minmax(0,1fr)!important;align-items:center!important;gap:8px!important;width:100%!important;min-width:0!important;margin:0!important}
  .smp-v2-delivery>strong{color:#26364c!important;font-size:13px!important;font-weight:900!important;white-space:nowrap!important}
  .smp-v2-courier-list{display:flex!important;flex-flow:row nowrap!important;align-items:center!important;justify-content:flex-start!important;gap:6px!important;width:100%!important;min-width:0!important;max-width:100%!important;margin:0!important;overflow-x:auto!important;overflow-y:hidden!important;overscroll-behavior-x:contain!important;scrollbar-width:none!important;-webkit-overflow-scrolling:touch!important;touch-action:pan-x!important;padding:1px 0 4px!important}
  .smp-v2-courier-list::-webkit-scrollbar{display:none!important}
  .smp-v2-courier-list span{display:inline-flex!important;align-items:center!important;flex:0 0 auto!important;min-height:30px!important;margin:0!important;padding:6px 10px!important;border:1px solid #dce2ea!important;border-radius:999px!important;background:#fff!important;color:#26364c!important;font-size:11px!important;font-weight:800!important;white-space:nowrap!important}

  .smp-v2-contact-actions{display:grid!important;grid-template-columns:minmax(0,1fr)!important;align-items:stretch!important;gap:0!important;width:100%!important;height:100%!important;min-width:0!important;position:relative!important}
  .smp-v2-contact-actions>.smp-v2-message-button,.smp-v2-contact-actions>span.smp-v2-message-button{width:100%!important;min-width:0!important;min-height:46px!important;height:100%!important;box-sizing:border-box!important;border-radius:11px!important;padding-right:46px!important}
  .smp-v2-contact-menu{position:absolute!important;top:0!important;right:0!important;display:block!important;width:42px!important;min-width:42px!important;height:100%!important;min-height:46px!important;border-left:1px solid rgba(255,255,255,.28)!important}
  .smp-v2-contact-menu-trigger{display:flex!important;align-items:center!important;justify-content:center!important;width:100%!important;height:100%!important;min-height:46px!important;box-sizing:border-box!important;border:0!important;border-radius:0 11px 11px 0!important;background:transparent!important;color:#fff!important;font-size:19px!important;font-weight:900!important;cursor:pointer!important;list-style:none!important}
  .smp-v2-contact-menu-trigger::-webkit-details-marker{display:none}
  .smp-v2-contact-menu-panel{position:absolute!important;right:0!important;bottom:calc(100% + 8px)!important;z-index:50!important;width:220px!important;max-width:min(78vw,260px)!important;padding:12px!important;border:1px solid #dbe5f2!important;border-radius:13px!important;background:#fff!important;box-shadow:0 12px 32px rgba(15,23,42,.2)!important;display:grid!important;gap:7px!important}
  .smp-v2-contact-menu-panel strong{font-size:12px!important;color:#172033!important;padding:2px 3px 5px!important}
  .smp-v2-contact-menu-panel a{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;padding:9px 10px!important;border:1px solid #e5eaf2!important;border-radius:9px!important;background:#f8fafc!important;color:#174ea6!important;text-decoration:none!important;font-size:12px!important;font-weight:800!important}
  .smp-v2-contact-menu-panel a small{color:#64748b!important;font-size:10px!important;font-weight:650!important}
  @media(max-width:640px){.smp-v2-contact-menu{width:38px!important;min-width:38px!important}.smp-v2-contact-actions>.smp-v2-message-button,.smp-v2-contact-actions>span.smp-v2-message-button{padding-right:42px!important}.smp-v2-contact-menu-panel{right:0!important;width:205px!important}}
  .smp-v2-actions{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;align-items:stretch!important;gap:9px!important;width:100%!important;min-width:0!important;margin:0!important;padding:0!important}
  .smp-v2-actions .smp-v2-stock-button,
  .smp-v2-actions .smp-v2-message-button,
  .smp-v2-actions div.smp-v2-stock-button[aria-disabled="true"]{
    display:flex!important;position:static!important;flex-direction:row!important;align-items:center!important;justify-content:center!important;
    gap:7px!important;width:100%!important;height:auto!important;min-width:0!important;min-height:46px!important;
    margin:0!important;padding:8px 9px!important;box-sizing:border-box!important;
    border:1px solid #075ce5!important;border-radius:11px!important;background:#075ce5!important;color:#fff!important;
    font-family:inherit!important;font-size:12px!important;font-weight:900!important;line-height:1.15!important;text-align:center!important;
    text-decoration:none!important;white-space:normal!important;box-shadow:none!important;transform:none!important;
    opacity:1!important;filter:none!important;cursor:default!important;
  }
  .smp-v2-actions .smp-v2-stock-button span,.smp-v2-actions .smp-v2-message-button svg{flex:0 0 auto!important}
  .smp-v2-actions .smp-v2-message-button svg{width:17px!important;height:17px!important}
  .smp-v2-actions .smp-v2-disabled{opacity:1!important;filter:none!important;cursor:not-allowed!important;background:#075ce5!important;color:#fff!important;border-color:#075ce5!important}
  .smp-v2-actions .smp-v2-stock-button span{font-size:17px!important;line-height:1!important;color:#fff!important}
  .smp-v2-actions .smp-v2-stock-button:focus-visible,.smp-v2-actions .smp-v2-message-button:focus-visible{outline:3px solid #93c5fd!important;outline-offset:2px!important}
  .smp-transaction-reminder-backdrop{position:fixed!important;inset:0!important;z-index:100100!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:18px!important;background:rgba(8,18,35,.62)!important;backdrop-filter:blur(4px)!important}
  .smp-transaction-reminder{position:relative!important;width:min(100%,480px)!important;max-height:85dvh!important;overflow:auto!important;padding:24px!important;border:1px solid #dbe5f2!important;border-radius:20px!important;background:#fff!important;color:#203047!important;box-shadow:0 22px 70px rgba(0,0,0,.25)!important}
  .smp-transaction-reminder-close{position:absolute!important;top:12px!important;right:14px!important;width:34px!important;height:34px!important;border:0!important;border-radius:50%!important;background:#eef3fa!important;color:#24364d!important;font-size:24px!important;cursor:pointer!important}
  .smp-transaction-reminder-icon{display:grid!important;place-items:center!important;width:42px!important;height:42px!important;border-radius:50%!important;background:#eaf2ff!important;color:#075ce5!important;font-size:24px!important;font-weight:900!important}
  .smp-transaction-reminder h2{margin:14px 38px 12px 0!important;color:#172b46!important;font-size:20px!important;font-weight:900!important;line-height:1.2!important}
  .smp-transaction-reminder p{margin:0 0 12px!important;color:#46566b!important;font-size:13px!important;line-height:1.6!important}
  .smp-transaction-reminder-terms{display:inline-block!important;margin:2px 0 16px!important;color:#075ce5!important;font-size:13px!important;font-weight:800!important;text-decoration:underline!important}
  .smp-transaction-reminder-ok{display:block!important;width:100%!important;min-height:44px!important;border:0!important;border-radius:11px!important;background:#075ce5!important;color:#fff!important;font-size:14px!important;font-weight:850!important;cursor:pointer!important}
  @media(max-width:640px){.smp-transaction-reminder{padding:20px!important;border-radius:17px!important}.smp-transaction-reminder h2{font-size:18px!important}.smp-transaction-reminder p{font-size:12px!important}}
  .smp-v2-footer-notices{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;width:100%!important;min-width:0!important;margin-top:2px!important}
  .smp-v2-reminder-link{min-width:0!important;padding:0!important;border:0!important;background:transparent!important;color:#52657b!important;font-family:inherit!important;font-size:10px!important;font-weight:750!important;line-height:1.35!important;text-decoration:underline!important;cursor:pointer!important}
  .smp-v2-reminder-link:hover{color:#075ce5!important}
  .smp-v2-report-button{flex:0 0 auto!important;align-self:flex-end!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;color:#657181!important;font-size:10px!important;font-weight:750!important;text-decoration:underline!important;cursor:pointer!important}
  @media(min-width:900px){
    .smp-v2-product-card{padding:17px!important;gap:12px!important}
    .smp-v2-main-content{grid-template-columns:minmax(250px,30%) minmax(0,1fr)!important;gap:17px!important}
    .smp-v2-photo-wrap{max-width:340px!important}
    .smp-v2-size-row{grid-template-columns:minmax(140px,24%) minmax(0,1fr)!important;padding:12px!important}
    .smp-v2-size-chip{min-width:40px!important;min-height:35px!important;font-size:13px!important}
    .smp-v2-actions .smp-v2-stock-button,.smp-v2-actions .smp-v2-message-button{min-height:50px!important;font-size:14px!important}
  }
  /* Desktop marketplace: compact, even three-column product cards.
     Scoped only to the main listing grid; Featured and other sections are untouched. */
  @media(min-width:1280px){
    .smp-v2-card-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:16px!important;align-items:stretch!important;grid-auto-rows:1fr!important}
    .smp-v2-product-card{height:100%!important;min-height:0!important;padding:13px!important;gap:9px!important;border-radius:15px!important}
    .smp-v2-card-heading{gap:6px!important}
    .smp-v2-seller{font-size:11px!important;gap:6px!important}
    .smp-v2-seller img,.smp-v2-seller-fallback{flex-basis:29px!important;width:29px!important;height:29px!important;min-width:29px!important;max-width:29px!important}
    .smp-v2-status-badge{min-height:25px!important;padding:5px 9px!important;font-size:10px!important}
    .smp-v2-product-title{font-size:clamp(16px,1.15vw,19px)!important;line-height:1.18!important}
    .smp-v2-tag-groups{gap:5px!important}
    .smp-v2-tag-groups>.smp-v2-tag-list{gap:4px!important}
    .smp-v2-tag{min-height:24px!important;padding:4px 7px!important;font-size:10px!important;gap:4px!important}
    .smp-v2-main-content{grid-template-columns:minmax(0,31%) minmax(0,1fr)!important;gap:10px!important;align-items:start!important}
    .smp-v2-photo-wrap{max-width:none!important;aspect-ratio:4/5!important}
    .smp-v2-size-section{gap:5px!important}
    .smp-v2-size-heading{font-size:12px!important}
    .smp-v2-size-row{grid-template-columns:minmax(0,25%) minmax(0,1fr)!important;gap:4px!important;padding:7px 5px!important}
    .smp-v2-size-label{font-size:10px!important;gap:3px!important}
    .smp-v2-size-label span{font-size:14px!important}
    .smp-v2-size-chips{gap:4px!important}
    .smp-v2-size-chip{min-width:27px!important;min-height:27px!important;padding:4px 5px!important;font-size:10px!important}
    .smp-v2-price{padding:7px 6px!important;font-size:clamp(17px,1.4vw,22px)!important}
    .smp-v2-card-footer{gap:7px!important;margin-top:auto!important;padding-top:7px!important}
    .smp-v2-delivery{grid-template-columns:1fr!important;gap:4px!important}
    .smp-v2-delivery>strong{font-size:10px!important}
    .smp-v2-courier-list{gap:4px!important}
    .smp-v2-courier-list span{min-height:24px!important;padding:4px 6px!important;font-size:9px!important}
    .smp-v2-actions{gap:6px!important}
    .smp-v2-actions .smp-v2-stock-button,.smp-v2-actions .smp-v2-message-button{min-height:42px!important;padding:6px 5px!important;font-size:11px!important;gap:4px!important}
    .smp-v2-actions .smp-v2-message-button svg{width:15px!important;height:15px!important}
  }
  @media(min-width:768px) and (max-width:1279px){
    .smp-v2-card-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:14px!important;align-items:stretch!important}
    .smp-v2-product-card{height:100%!important}
    .smp-v2-main-content{grid-template-columns:minmax(0,32%) minmax(0,1fr)!important;gap:11px!important}
    .smp-v2-photo-wrap{max-width:none!important}
    .smp-v2-size-row{grid-template-columns:minmax(0,25%) minmax(0,1fr)!important;padding:8px 6px!important}
    .smp-v2-size-chip{min-width:30px!important;min-height:29px!important;font-size:11px!important}
  }
  @media(max-width:640px){
    .smp-v2-card-grid{gap:13px!important}
    .smp-v2-product-card{padding:11px!important;gap:8px!important;border-radius:16px!important}
    .smp-v2-card-heading{gap:7px!important}
    .smp-v2-seller-heading{gap:7px!important}
    .smp-v2-seller-profile-link{max-width:72%!important;padding:4px 7px 4px 4px!important}.smp-v2-seller{gap:5px!important;max-width:100%!important;font-size:10px!important}.smp-v2-seller-link-arrow{font-size:14px!important}
    .smp-v2-seller img,.smp-v2-seller-fallback{flex:0 0 29px!important;width:29px!important;height:29px!important;min-width:29px!important;max-width:29px!important}
    .smp-v2-status-badge{min-height:25px!important;padding:5px 9px!important;font-size:10px!important}
    .smp-v2-product-title{font-size:17px!important;line-height:1.18!important}
    .smp-v2-tag-groups{gap:5px!important;flex-wrap:wrap!important}
     .smp-v2-tag-groups>.smp-v2-tag-list{gap:4px!important}
     .smp-v2-seller-link-tags{gap:4px!important;margin-left:auto!important}
     .smp-v2-clickable-tag{font-size:8.5px!important;padding:3px 5px!important}
     .smp-v2-tag-list{gap:4px!important}
    .smp-v2-tag{min-height:24px!important;padding:4px 6px!important;font-size:9px!important;gap:4px!important}
    .smp-v2-main-content{grid-template-columns:minmax(0,34%) minmax(0,1fr)!important;gap:8px!important;align-items:start!important}
    .smp-v2-photo-wrap{width:100%!important;aspect-ratio:4/5!important;max-width:none!important}
    .smp-v2-size-section{gap:5px!important}
    .smp-v2-size-heading{font-size:12px!important}
    .smp-v2-size-row{grid-template-columns:minmax(0,26%) minmax(0,1fr)!important;gap:4px!important;padding:7px 5px!important}
    .smp-v2-size-label{font-size:9px!important;gap:3px!important}
    .smp-v2-size-label span{font-size:14px!important}
    .smp-v2-size-chips{gap:4px!important}
    .smp-v2-size-chip{min-width:25px!important;min-height:25px!important;padding:4px!important;font-size:9px!important}
    .smp-v2-photo-column{gap:6px!important}
    .smp-v2-price{padding:7px 6px!important;font-size:clamp(16px,5vw,20px)!important}
    .smp-v2-card-footer{gap:7px!important;padding-top:7px!important}
    .smp-v2-delivery{grid-template-columns:max-content minmax(0,1fr)!important;gap:6px!important}
    .smp-v2-delivery>strong{font-size:10px!important}
    .smp-v2-courier-list{gap:5px!important}
    .smp-v2-courier-list span{min-height:27px!important;padding:5px 8px!important;font-size:9px!important}
    .smp-v2-courier-list::-webkit-scrollbar{display:none!important}
    .smp-v2-courier-list span{min-height:27px!important;padding:5px 8px!important;font-size:9px!important}
    .smp-v2-actions{gap:6px!important}
    .smp-v2-actions .smp-v2-stock-button,.smp-v2-actions .smp-v2-message-button{min-height:41px!important;padding:6px 4px!important;font-size:10px!important;gap:5px!important}
    .smp-v2-actions .smp-v2-message-button svg{width:15px!important;height:15px!important}
    .smp-v2-report-button{font-size:9px!important}
    .smp-v2-reminder-link{font-size:9px!important;max-width:72%!important}
    /* Extra-compact mobile card: preserve all content and structure. */
    .smp-v2-product-card{padding:9px!important;gap:6px!important;border-radius:14px!important}
    .smp-v2-card-grid{gap:10px!important}
    .smp-v2-card-heading{gap:5px!important}
    .smp-v2-seller-heading{gap:5px!important}
    .smp-v2-seller-profile-link{padding:3px 6px 3px 3px!important}
    .smp-v2-seller img,.smp-v2-seller-fallback{flex-basis:26px!important;width:26px!important;height:26px!important;min-width:26px!important;max-width:26px!important}
    .smp-v2-status-badge{min-height:23px!important;padding:4px 8px!important;font-size:9px!important}
    .smp-v2-product-title{font-size:16px!important;line-height:1.15!important}
    .smp-v2-tag-list{gap:4px!important}
    .smp-v2-tag{min-height:22px!important;padding:3px 5px!important;font-size:8.5px!important;gap:3px!important}
    .smp-v2-tag b{font-size:9px!important}
    .smp-v2-main-content{grid-template-columns:minmax(0,32%) minmax(0,1fr)!important;gap:7px!important}
    .smp-v2-photo-wrap{aspect-ratio:1/1!important}
    .smp-v2-size-section{gap:4px!important;align-self:start!important;height:fit-content!important;min-height:0!important}
    .marketplace-page .smp-v2-main-content{align-items:start!important}
    .marketplace-page .smp-v2-main-content>.smp-v2-size-section{align-self:start!important;display:flex!important;height:max-content!important;min-height:0!important;max-height:max-content!important;flex:0 0 auto!important}
    .marketplace-page .smp-v2-main-content>.smp-v2-size-section>.smp-v2-size-table{display:flex!important;height:max-content!important;min-height:0!important;max-height:max-content!important;flex:0 0 auto!important;align-self:start!important}
    .marketplace-page .smp-v2-size-table>.smp-v2-size-row{height:auto!important;min-height:0!important;flex:0 0 auto!important}
    .smp-v2-size-table{height:fit-content!important;min-height:0!important;flex:0 0 auto!important;align-self:start!important}
    .smp-v2-size-row{height:auto!important;min-height:0!important;flex:0 0 auto!important}
    .smp-v2-size-heading{font-size:11px!important;line-height:1.15!important}
    /* Restore previous compact size chips and original rounded-circle appearance. */
    .smp-v2-size-row{grid-template-columns:minmax(0,25%) minmax(0,1fr)!important;gap:4px!important;min-height:43px!important;padding:8px 5px!important;align-items:center!important}
    .smp-v2-size-label{font-size:9px!important;line-height:1.15!important;align-items:center!important}
    .smp-v2-size-label span{font-size:13px!important}
    .smp-v2-size-chips{gap:4px!important;align-items:center!important}
    .smp-v2-size-chip{min-width:28px!important;min-height:28px!important;padding:4px!important;font-size:9px!important;align-items:center!important;justify-content:center!important}
    .smp-v2-photo-column{gap:4px!important}
    .smp-v2-price{padding:6px 4px!important;font-size:clamp(15px,4.6vw,18px)!important}
    .smp-v2-card-footer{gap:5px!important;padding-top:5px!important}
    .smp-v2-delivery{gap:5px!important}
    .smp-v2-delivery>strong{font-size:9px!important}
    .smp-v2-courier-list{gap:4px!important;padding:0 0 3px!important}
    .smp-v2-courier-list span{min-height:24px!important;padding:4px 7px!important;font-size:8px!important}
    .smp-v2-actions{gap:5px!important}
    .smp-v2-actions .smp-v2-stock-button,.smp-v2-actions .smp-v2-message-button{min-height:38px!important;padding:5px 3px!important;font-size:12px!important;font-weight:900!important;line-height:1.15!important;gap:4px!important}
    .smp-v2-actions .smp-v2-stock-button span{font-size:14px!important}
    .smp-v2-actions .smp-v2-message-button svg{width:14px!important;height:14px!important}
  }
  /* Consistent marketplace action row: equal primary buttons and aligned dropdown. */
  .smp-v2-actions{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;align-items:stretch!important;gap:8px!important}
  .smp-v2-actions>.smp-v2-stock-button,.smp-v2-actions>.smp-v2-contact-actions{min-width:0!important;width:100%!important;min-height:46px!important;height:100%!important;box-sizing:border-box!important}
  .smp-v2-actions>.smp-v2-stock-button{align-self:stretch!important}
  .smp-v2-contact-actions>.smp-v2-message-button,.smp-v2-contact-actions>span.smp-v2-message-button{min-height:46px!important;height:100%!important}
  @media(max-width:640px){.smp-v2-actions{gap:6px!important}.smp-v2-actions>.smp-v2-stock-button,.smp-v2-actions>.smp-v2-contact-actions{min-height:44px!important}.smp-v2-contact-actions>.smp-v2-message-button,.smp-v2-contact-actions>span.smp-v2-message-button,.smp-v2-contact-menu-trigger{min-height:44px!important}}

  /* Clean, brighter white-and-blue product card finish — visual-only overrides. */
  .smp-v2-product-card{
    border-color:#2d78d4!important;
    background:linear-gradient(180deg,#ffffff 0%,#fbfdff 100%)!important;
    box-shadow:0 4px 16px rgba(25,91,170,.10)!important;
  }
  .smp-v2-product-title{color:#10233f!important;letter-spacing:-.015em!important}
  .smp-v2-tag{background:#f3f7fd!important;border-color:#d8e5f5!important;color:#263d5c!important}
  .smp-v2-tag-video,.smp-v2-tag-vouch{background:#eaf3ff!important;border-color:#cbdff8!important;color:#124b91!important}
  .smp-v2-size-heading{color:#123f78!important;font-weight:950!important;letter-spacing:.005em!important}
  .smp-v2-size-table{background:#f0f6ff!important;border:1px solid #d9e8fb!important}
  .smp-v2-size-row+.smp-v2-size-row{border-top:1px solid #d4e3f6!important}
  .smp-v2-size-label{color:#173d70!important}
  .smp-v2-size-label span{color:#1261c5!important}
  .smp-v2-size-women .smp-v2-size-label,.smp-v2-size-women .smp-v2-size-label span{color:#b32668!important}
  .smp-v2-size-chip{border-color:#cbdcf1!important;background:#fff!important;color:#142b49!important;box-shadow:0 1px 2px rgba(24,68,120,.05)!important}
  .smp-v2-price{background:linear-gradient(135deg,#e5f1ff 0%,#d9eaff 100%)!important;color:#064cae!important}
  .smp-v2-card-footer{border-top-color:#dce8f6!important}
  .smp-v2-delivery>strong{color:#173d70!important}
  .smp-v2-courier-list span{border-color:#d3e1f3!important;background:#f8fbff!important;color:#23466f!important}

  @media(min-width:1200px){
    .smp-v2-seller{font-size:12px!important;font-weight:750!important;line-height:1.3!important;color:#172b45!important}
    .smp-v2-product-title{font-size:19px!important;line-height:1.25!important;font-weight:850!important;letter-spacing:-.01em!important;color:#10233f!important}
    .smp-v2-status-badge{font-size:11px!important;font-weight:850!important}
    .smp-v2-tag{font-size:11px!important;line-height:1.25!important;font-weight:750!important;padding:5px 8px!important}
    .smp-v2-clickable-tag{font-size:10px!important;font-weight:750!important}
    .smp-v2-size-heading{font-size:13px!important;line-height:1.3!important;font-weight:850!important}
    .smp-v2-size-label{font-size:11px!important;line-height:1.25!important;font-weight:750!important}
    .smp-v2-size-label span{font-size:15px!important}
    .smp-v2-size-chip{font-size:11px!important;font-weight:750!important;min-width:29px!important;min-height:29px!important}
    .smp-v2-price{font-size:21px!important;line-height:1.2!important;font-weight:900!important}
    .smp-v2-delivery>strong{font-size:11px!important;font-weight:800!important;line-height:1.3!important}
    .smp-v2-courier-list span{font-size:10px!important;font-weight:700!important;min-height:26px!important;padding:5px 8px!important}
    .smp-v2-actions .smp-v2-stock-button,.smp-v2-actions .smp-v2-message-button{font-size:12px!important;font-weight:850!important;line-height:1.25!important}
    .smp-v2-report-button,.smp-v2-reminder-link{font-size:10px!important;font-weight:700!important}

  /* Desktop-only readability and alignment polish for marketplace product cards.
     Scoped to the v2 listing cards; does not touch Featured, filters, or mobile. */
  @media(min-width:1280px){
    .smp-v2-product-card{
      padding:14px!important;
      gap:10px!important;
      border-width:1.5px!important;
      border-radius:16px!important;
      box-shadow:0 5px 18px rgba(20,78,150,.11)!important;
    }
    .smp-v2-card-heading{gap:7px!important}
    .smp-v2-seller{font-size:12px!important;line-height:1.35!important;font-weight:800!important}
    .smp-v2-seller img,.smp-v2-seller-fallback{
      flex-basis:31px!important;width:31px!important;height:31px!important;
      min-width:31px!important;max-width:31px!important
    }
    .smp-v2-product-title{font-size:20px!important;line-height:1.22!important;letter-spacing:-.012em!important}
    .smp-v2-tag-groups{align-items:center!important;gap:7px!important}
    .smp-v2-tag-groups>.smp-v2-tag-list{gap:5px!important}
    .smp-v2-tag{min-height:26px!important;padding:5px 8px!important;font-size:11px!important;line-height:1.2!important}
    .smp-v2-clickable-tag{font-size:10.5px!important;min-height:27px!important;padding:5px 8px!important}
    .smp-v2-main-content{grid-template-columns:minmax(0,32%) minmax(0,1fr)!important;gap:11px!important}
    .smp-v2-size-section{gap:6px!important}
    .smp-v2-size-heading{font-size:14px!important;line-height:1.3!important}
    .smp-v2-size-row{grid-template-columns:minmax(0,25%) minmax(0,1fr)!important;gap:5px!important;padding:8px 6px!important}
    .smp-v2-size-label{font-size:11px!important;line-height:1.25!important}
    .smp-v2-size-label span{font-size:15px!important}
    .smp-v2-size-chips{gap:4px!important}
    .smp-v2-size-chip{min-width:29px!important;min-height:29px!important;padding:4px 6px!important;font-size:11px!important;font-weight:850!important}
    .smp-v2-price{padding:8px 7px!important;font-size:22px!important;line-height:1.2!important}
    .smp-v2-card-footer{gap:8px!important;padding-top:8px!important}
    .smp-v2-delivery{grid-template-columns:1fr!important;gap:5px!important}
    .smp-v2-delivery>strong{font-size:11px!important;line-height:1.3!important}
    .smp-v2-courier-list{gap:5px!important}
    .smp-v2-courier-list span{min-height:25px!important;padding:5px 7px!important;font-size:10px!important}
    .smp-v2-actions{gap:7px!important}
    .smp-v2-actions .smp-v2-stock-button,.smp-v2-actions .smp-v2-message-button{
      min-height:44px!important;padding:7px 6px!important;font-size:12px!important;line-height:1.2!important
    }
    .smp-v2-actions .smp-v2-message-button svg{width:16px!important;height:16px!important}
    .smp-v2-report-button,.smp-v2-reminder-link{font-size:10.5px!important;line-height:1.35!important}
  }

  }



  /* Mobile seller header: keep seller identity on row one and location directly below on every card. */
  .marketplace-page .smp-v2-seller-location{display:none!important}
  @media(max-width:640px){
    .marketplace-page .smp-v2-seller-heading{
      align-items:flex-start!important;
      justify-content:space-between!important;
      gap:8px!important;
    }
    .marketplace-page .smp-v2-seller-profile-link{
      display:block!important;
      flex:1 1 auto!important;
      min-width:0!important;
      max-width:calc(100% - 88px)!important;
      text-decoration:none!important;
    }
    .marketplace-page .smp-v2-seller{
      display:grid!important;
      grid-template-columns:34px minmax(0,1fr) auto!important;
      grid-template-rows:34px auto!important;
      align-items:center!important;
      justify-content:start!important;
      column-gap:6px!important;
      row-gap:4px!important;
      width:100%!important;
      min-width:0!important;
      margin:0!important;
    }
    .marketplace-page .smp-v2-seller>img,
    .marketplace-page .smp-v2-seller>.smp-v2-seller-fallback{
      grid-column:1!important;
      grid-row:1!important;
    }

    .marketplace-page .smp-v2-seller>.smp-v2-seller-name{
      grid-column:2!important;
      grid-row:1!important;
      display:block!important;
      visibility:visible!important;
      opacity:1!important;
      min-width:0!important;
      max-width:100%!important;
      color:#253247!important;
      overflow:hidden!important;
      text-overflow:ellipsis!important;
      white-space:nowrap!important;
    }
    .marketplace-page .smp-v2-seller>.smp-v2-seller-name{
      grid-column:2!important;
      grid-row:1!important;
      display:block!important;
      min-width:0!important;
      max-width:100%!important;
      overflow:hidden!important;
      text-overflow:ellipsis!important;
      white-space:nowrap!important;
    }
    .marketplace-page .smp-v2-seller>.smp-v2-seller-link-arrow{
      grid-column:3!important;
      grid-row:1!important;
      justify-self:start!important;
    }
    .marketplace-page .smp-v2-seller-location{
      display:inline-flex!important;
      grid-column:2 / 4!important;
      grid-row:2!important;
      justify-self:start!important;
      align-items:center!important;
      flex:0 0 auto!important;
      gap:4px!important;
      width:max-content!important;
      max-width:100%!important;
      min-width:0!important;
      box-sizing:border-box!important;
      padding:4px 9px!important;
      border:1px solid #d5e6fb!important;
      border-radius:999px!important;
      background:#edf5ff!important;
      color:#174b91!important;
      font-size:10px!important;
      font-weight:850!important;
      line-height:1.2!important;
      white-space:nowrap!important;
      overflow:hidden!important;
      text-overflow:ellipsis!important;
      word-break:keep-all!important;
    }
    .marketplace-page .smp-v2-seller-location svg{
      display:block!important;
      flex:0 0 13px!important;
      width:13px!important;
      height:13px!important;
      fill:none!important;
      stroke:currentColor!important;
      stroke-width:2!important;
      stroke-linecap:round!important;
      stroke-linejoin:round!important;
    }
    .marketplace-page .smp-v2-status-badge{
      flex:0 0 auto!important;
      align-self:flex-start!important;
      margin-top:2px!important;
    }
  }


  /* Marketplace action layout: full-width stock button above two equal seller actions. */
  .marketplace-page .smp-v2-actions{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;grid-template-rows:auto auto!important;gap:9px!important;align-items:stretch!important;width:100%!important;}
  .marketplace-page .smp-v2-actions>.smp-v2-stock-button{grid-column:1 / -1!important;grid-row:1!important;width:100%!important;min-height:52px!important;border-radius:13px!important;}
  .marketplace-page .smp-v2-actions>.smp-v2-chat-action{grid-column:1!important;grid-row:2!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:5px!important;width:100%!important;min-width:0!important;min-height:92px!important;padding:12px 8px!important;border-radius:13px!important;font-size:16px!important;}
  .marketplace-page .smp-v2-actions>.smp-v2-chat-action small,.marketplace-page .smp-v2-contact-menu-trigger small{display:block!important;font-size:12px!important;font-weight:600!important;opacity:.9!important;}
  .marketplace-page .smp-v2-actions>.smp-v2-contact-actions{grid-column:2!important;grid-row:2!important;position:relative!important;display:block!important;width:100%!important;min-width:0!important;min-height:92px!important;height:auto!important;border-radius:13px!important;}
  .marketplace-page .smp-v2-contact-menu-trigger{display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:5px!important;width:100%!important;height:100%!important;min-height:92px!important;padding:12px 8px!important;border:1px solid #075ce5!important;border-radius:13px!important;background:#075ce5!important;color:#fff!important;font-size:16px!important;font-weight:900!important;line-height:1.2!important;text-align:center!important;white-space:normal!important;list-style:none!important;cursor:pointer!important;}
  .marketplace-page .smp-v2-contact-menu-trigger::-webkit-details-marker{display:none!important;}
  .marketplace-page .smp-v2-contact-menu-panel{position:absolute!important;right:0!important;bottom:calc(100% + 8px)!important;z-index:100!important;width:220px!important;max-width:85vw!important;}
  @media(max-width:640px){.marketplace-page .smp-v2-actions{gap:8px!important}.marketplace-page .smp-v2-actions>.smp-v2-stock-button{min-height:48px!important}.marketplace-page .smp-v2-actions>.smp-v2-chat-action,.marketplace-page .smp-v2-actions>.smp-v2-contact-actions,.marketplace-page .smp-v2-contact-menu-trigger{min-height:76px!important}.marketplace-page .smp-v2-actions>.smp-v2-chat-action,.marketplace-page .smp-v2-contact-menu-trigger{font-size:14px!important}.marketplace-page .smp-v2-actions>.smp-v2-chat-action small,.marketplace-page .smp-v2-contact-menu-trigger small{font-size:10px!important}}

  /* Final action layout override: full-width stock, two equal contact cards below. */
  .smp-v2-actions{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;grid-template-rows:auto auto!important;grid-auto-flow:row!important;align-items:stretch!important;gap:9px!important;width:100%!important;}
  .smp-v2-actions>a.smp-v2-stock-button,.smp-v2-actions>a.smp-v2-stock-button.smp-v2-message-button,.smp-v2-actions>a[aria-disabled="true"].smp-v2-stock-button{grid-column:1 / 3!important;grid-row:1!important;width:100%!important;min-width:0!important;}
  .smp-v2-actions>button.smp-v2-chat-action{grid-column:1!important;grid-row:2!important;width:100%!important;min-width:0!important;}
  .smp-v2-actions>details.smp-v2-contact-actions{grid-column:2!important;grid-row:2!important;display:block!important;position:relative!important;width:100%!important;min-width:0!important;max-width:none!important;height:auto!important;}
  .smp-v2-actions>details.smp-v2-contact-actions>summary.smp-v2-contact-menu-trigger{width:100%!important;min-width:0!important;max-width:none!important;box-sizing:border-box!important;}
  @media(max-width:640px){.smp-v2-actions{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important}.smp-v2-actions>button.smp-v2-chat-action,.smp-v2-actions>details.smp-v2-contact-actions,.smp-v2-actions>details.smp-v2-contact-actions>summary.smp-v2-contact-menu-trigger{min-height:76px!important}.smp-v2-actions>details.smp-v2-contact-actions>summary.smp-v2-contact-menu-trigger{padding:10px 5px!important}}
  /* Location pill temporarily removed from all marketplace product cards. */
  .marketplace-page .smp-v2-seller-location{display:none!important}
      `}
</style>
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