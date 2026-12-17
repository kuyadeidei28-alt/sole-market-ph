

"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type SellerProfile = {
  display_name: string | null; location: string | null; bio: string | null; messenger_url: string | null; avatar_url: string | null; video_call_open: boolean | null; vouch_verification_open: boolean | null;
};

type Product = {
  id: string;
  seller_id: string;
  title: string;
  brand: string | null;
  category: string | null;
  size: string | null;
  price: number;
  srp_price: number | null;
  description: string | null;
  messenger_url: string;
  seller_name: string | null;
  image_url: string | null;
  product_images?: { image_url: string; sort_order: number }[];
  shoe_condition?: string | null;
  selling_tags?: string[] | null;
  courier_options?: string[] | null;
  listing_type: "on_hand" | "pre_order";
  estimated_arrival: string | null;
  status: string;
};

const navigation = [
  ["⌂", "Dashboard", "/dashboard"],
  ["◇", "My Products", "/my-products"],
  ["＋", "Post a Product", "/seller"],
  ["⚙", "Profile Settings", "/settings"]
];

function getSizeGroups(raw: string | null | undefined) {
  if (!raw?.trim()) return [{ label: "Sizes", values: ["Not specified"] }];
  const groups = raw.split("|").map(part => {
    const splitAt = part.indexOf(":");
    if (splitAt < 0) return { label: "Sizes", values: part.split(",").map(v => v.trim()).filter(Boolean) };
    return {
      label: part.slice(0, splitAt).trim().replace(/^US\s*/i, ""),
      values: part.slice(splitAt + 1).split(",").map(v => v.trim()).filter(Boolean)
    };
  }).filter(group => group.values.length);
  return groups.length ? groups : [{ label: "Sizes", values: [raw] }];
}

export default function MyProducts() {
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [sellerId, setSellerId] = useState("");
  const [sellerProfile, setSellerProfile] = useState<SellerProfile | null>(null);
  const [copyNotice, setCopyNotice] = useState("");
  const [editing, setEditing] = useState<Product | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [manageOpenId, setManageOpenId] = useState<string | null>(null);
  const [typeEditorId, setTypeEditorId] = useState<string | null>(null);
  const [typeDraft, setTypeDraft] = useState<"on_hand" | "pre_order">("on_hand");
  const [etaDraft, setEtaDraft] = useState("");
  const [actionBusy, setActionBusy] = useState(false);

  const loadProducts = useCallback(async () => {
    if (!supabase) {
      setMessage("Database is not configured.");
      setLoading(false);
      return;
    }

    const { data: auth, error: authError } = await supabase.auth.getSession();
    if (authError) { setMessage(authError.message); setLoading(false); return; }
    const user = auth.session?.user;

    if (!user) {
      router.replace("/login");
      return;
    }

    setSellerId(user.id);
    const { data: profile } = await supabase.from("profiles").select("display_name,location,bio,messenger_url,avatar_url,video_call_open,vouch_verification_open").eq("id", user.id).maybeSingle();
    setSellerProfile((profile || null) as SellerProfile | null);

    const { data, error } = await supabase
      .from("products")
      .select("*, product_images(image_url, sort_order)")
      .eq("seller_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
    } else {
      setProducts((data || []) as Product[]);
    }

    setLoading(false);
  }, [router]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  async function deleteProduct(id: string) {
    if (!supabase || !confirm("Delete this product?")) return;

    setMessage("");

    const { data, error } = await supabase
      .from("products")
      .delete()
      .eq("id", id)
      .eq("seller_id", sellerId)
      .select("id");

    if (error) {
      setMessage("Unable to delete product: " + error.message);
      return;
    }

    if (!data || data.length === 0) {
      setMessage("Product was not deleted. Please check your seller permissions or refresh and try again.");
      await loadProducts();
      return;
    }

    setProducts(current => current.filter(product => product.id !== id));
    setEditing(current => current?.id === id ? null : current);
    setMessage("Product deleted successfully.");
  }

  function openProductEditor(product: Product) {
    setManageOpenId(null);
    setTypeEditorId(null);
    setEditing(product);
  }

  function openListingTypeEditor(product: Product) {
    setTypeDraft(product.listing_type || "on_hand");
    setEtaDraft(product.estimated_arrival || "");
    setTypeEditorId(current => current === product.id ? null : product.id);
  }

  async function saveListingType(product: Product) {
    if (!supabase || product.seller_id !== sellerId || actionBusy) return;
    if (typeDraft === "pre_order" && !etaDraft) {
      setMessage("Please choose an estimated arrival date for a Pre-Order listing.");
      return;
    }
    setActionBusy(true);
    setMessage("");
    const nextArrival = typeDraft === "pre_order" ? etaDraft : null;
    const { data, error } = await supabase
      .from("products")
      .update({
        listing_type: typeDraft,
        estimated_arrival: nextArrival,
        status: "pending"
      })
      .eq("id", product.id)
      .eq("seller_id", sellerId)
      .select("id");
    setActionBusy(false);
    if (error || !data?.length) {
      setMessage(error?.message || "Unable to update this listing. Please refresh and try again.");
      return;
    }
    setProducts(current => current.map(item => item.id === product.id
      ? { ...item, listing_type: typeDraft, estimated_arrival: nextArrival, status: "pending" }
      : item));
    setTypeEditorId(null);
    setManageOpenId(null);
    setMessage("Listing type updated and sent for admin review.");
  }

  async function duplicateProduct(product: Product) {
    if (!supabase || product.seller_id !== sellerId || actionBusy) return;
    setActionBusy(true);
    setMessage("");
    const { data: created, error } = await supabase.from("products").insert({
      seller_id: sellerId,
      title: product.title + " (Copy)",
      brand: product.brand,
      category: product.category,
      size: product.size,
      price: product.price,
      srp_price: product.srp_price ?? null,
      shoe_condition: product.shoe_condition ?? null,
      selling_tags: product.selling_tags ?? [],
      description: product.description,
      messenger_url: product.messenger_url,
      courier_options: product.courier_options ?? [],
      seller_name: product.seller_name,
      image_url: product.image_url,
      listing_type: product.listing_type,
      estimated_arrival: product.estimated_arrival,
      status: "pending"
    }).select("id").single();

    if (error || !created) {
      setActionBusy(false);
      setMessage("Unable to duplicate this product: " + (error?.message || "Please try again."));
      return;
    }

    setActionBusy(false);
    setManageOpenId(null);
    setMessage("Product duplicated as a new Pending listing. Review it before resubmission.");
    await loadProducts();
  }

  async function copyCollectionLink() {
    if (!supabase || !sellerId) return;
    try {
      const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
      const bytes = crypto.getRandomValues(new Uint8Array(48));
      const token = Array.from(bytes, b => alphabet[b & 63]).join("");
      const { error } = await supabase.rpc("create_seller_store_link", { p_token: token });
      if (error) throw error;
      const url = window.location.origin + "/s/" + token;
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url);
      else {
        const field = document.createElement("textarea");
        field.value = url; field.setAttribute("readonly", "");
        field.style.position = "fixed"; field.style.opacity = "0";
        document.body.appendChild(field); field.select();
        const copied = document.execCommand("copy"); field.remove();
        if (!copied) throw new Error("Clipboard copy failed");
      }
      setCopyNotice("Collection link copied!");
      window.setTimeout(() => setCopyNotice(""), 2500);
    } catch {
      setCopyNotice("Unable to create or copy your collection link. Please try again.");
      window.setTimeout(() => setCopyNotice(""), 3500);
    }
  }

  async function saveProduct(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!supabase || !editing) return;

    if (editing.srp_price != null && Number(editing.srp_price) > 0 && Number(editing.srp_price) <= Number(editing.price)) {
      setMessage("SRP must be higher than the selling price, or leave it blank to hide SRP.");
      return;
    }

    const { error } = await supabase
      .from("products")
      .update({
        title: editing.title,
        brand: editing.brand,
        category: editing.category,
        size: editing.size,
        price: editing.price,
        srp_price: editing.srp_price == null || editing.srp_price === 0 ? null : Number(editing.srp_price),
        description: editing.description,
        messenger_url: editing.messenger_url,
        // Every seller edit must be reviewed again by an administrator.
        status: "pending"
      })
      .eq("id", editing.id)
      .eq("seller_id", sellerId);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage(
        "Product updated and sent for admin review. It will appear in the marketplace again after approval."
      );
      setEditing(null);
      loadProducts();
    }
  }

  const pending = products.filter(p => p.status === "pending").length;
  const approved = products.filter(p => p.status === "approved").length;
  const rejected = products.filter(p => p.status === "rejected").length;

  const filteredProducts = products.filter(p => {
    const matchesSearch =
      `${p.title} ${p.brand || ""} ${p.category || ""}`
        .toLowerCase()
        .includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === "all" || p.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  if (loading) {
    return (
      <main className="loading-page">
        <p>Loading your products...</p>
      </main>
    );
  }

  return (
    <div className="seller-layout my-products-light">
      <style jsx>{`
        
        .seller-layout{min-height:100vh;background:radial-gradient(ellipse at 5% 3%,rgba(255,92,125,.30) 0%,transparent 36%),radial-gradient(ellipse at 96% 9%,rgba(0,211,220,.26) 0%,transparent 38%),radial-gradient(ellipse at 82% 92%,rgba(255,153,58,.22) 0%,transparent 40%),radial-gradient(ellipse at 10% 88%,rgba(130,91,255,.28) 0%,transparent 42%),linear-gradient(132deg,#21133f 0%,#38205a 34%,#172c55 68%,#073e56 100%);background-attachment:scroll;color:#f8fafc;padding:18px;box-sizing:border-box;font-family:Arial,sans-serif;display:block}
        .seller-sidebar,.mobile-menu-button,.mobile-overlay{display:none!important}
        .seller-main{max-width:1400px;margin:0 auto;padding:0!important;min-width:0}
        .seller-brandbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0;margin:0 auto 16px;border:0;border-radius:0;background:transparent;box-shadow:none}
        .seller-brand{display:flex;align-items:center;gap:10px;color:white;font-size:16px;font-weight:900;letter-spacing:.1px}
        .seller-brand-mark{display:grid;place-items:center;width:44px;height:44px;flex:0 0 44px;border-radius:0;background:#050b18;color:white;font-size:0}
        .seller-brand-mark:after{content:"";display:block;width:36px;height:36px;background:url('/sole-market-logo.svg') center/contain no-repeat}
        .seller-brand>span:last-child{white-space:nowrap}.seller-brand>span:last-child span{color:#60a5fa}
        .seller-dashboard-link{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:9px 15px;border:1px solid #a855f7;border-radius:14px;background:rgba(30,20,65,.55);color:#e9d5ff;text-decoration:none;font-size:12px;font-weight:800;white-space:nowrap}
        .seller-brandbar .top-post-button{display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:9px 16px;border:1px solid #a855f7;border-radius:11px;background:#7e22ce;color:#fff;text-decoration:none;font-size:13px;font-weight:850;white-space:nowrap;box-shadow:0 5px 14px rgba(126,34,206,.24)}
        .seller-brandbar .top-post-button:hover{background:#9333ea;border-color:#c084fc}
        .seller-brandbar>.seller-top-actions{display:flex!important;visibility:visible!important;opacity:1!important;position:relative!important;z-index:50!important;align-items:center!important;justify-content:flex-end!important;gap:9px!important;min-width:max-content!important;flex:0 0 auto!important;margin-left:auto!important}
        .seller-brandbar>.seller-top-actions>a.top-dashboard-button,.seller-brandbar>.seller-top-actions>a.top-post-button{display:inline-flex!important;visibility:visible!important;opacity:1!important;position:relative!important;z-index:51!important;align-items:center!important;justify-content:center!important;min-height:42px!important;padding:9px 15px!important;border:1px solid #a855f7!important;border-radius:11px!important;background:#7e22ce!important;color:#fff!important;text-decoration:none!important;font-size:13px!important;font-weight:850!important;white-space:nowrap!important;line-height:1.2!important;box-shadow:0 5px 14px rgba(126,34,206,.24)!important;flex:0 0 auto!important}
        .seller-brandbar>.seller-top-actions>a.top-dashboard-button:hover,.seller-brandbar>.seller-top-actions>a.top-post-button:hover{background:#9333ea!important;border-color:#c084fc!important}
        .seller-header-row{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;margin:0 0 13px}
        .page-heading{margin:0!important;color:#f8fafc!important;font-size:clamp(23px,3vw,32px)!important;line-height:1.15;letter-spacing:-.4px}
        .page-subtitle{margin:5px 0 0;color:#aebbd0;font-size:14px;line-height:1.4}
        .seller-header-actions{display:flex;align-items:center;gap:8px;flex:0 0 auto}
        .seller-header-actions .post-button,.seller-header-actions .share-stock-button{display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:9px 12px;border-radius:10px;font-size:12px;font-weight:850;text-decoration:none;white-space:nowrap}
        .seller-header-actions .post-button{background:#087cf0!important;color:#fff!important;border:1px solid #2797ff}
        .seller-header-actions .share-stock-button{background:#7e22ce!important;color:#fff!important;border:1px solid #a855f7}
        .seller-profile{display:grid;grid-template-columns:100px minmax(0,1fr);align-items:center;column-gap:20px;row-gap:15px;margin:0 auto 20px;padding:22px 24px 18px;border:1.5px solid rgba(167,139,250,.72);border-radius:24px;background:linear-gradient(115deg,rgba(27,20,54,.98),rgba(15,23,48,.98) 58%,rgba(26,35,76,.98));box-shadow:0 12px 30px rgba(5,8,28,.2),inset 0 1px 0 rgba(255,255,255,.07)}
        .seller-avatar{width:96px;height:96px;display:grid;place-items:center;overflow:hidden;border:3px solid #a78bfa;border-radius:50%;background:linear-gradient(135deg,#312e81,#1d4ed8);font-size:28px;font-weight:900}
        .seller-avatar img{width:100%;height:100%;object-fit:cover}
        .seller-profile-copy{min-width:0;display:flex;flex-direction:column;align-items:flex-start}
        .seller-profile-eyebrow{margin:0 0 5px;color:#c4b5fd;font-size:10px;font-weight:900;letter-spacing:1.15px}
        .seller-profile h2{margin:0 0 7px;color:#fff;font-size:clamp(22px,3vw,29px);line-height:1.15}
        .seller-profile-location{margin:0;color:#dbe4f4;font-size:14px;line-height:1.4}
        .seller-profile-bio{margin-top:7px;color:#cbd5e1;font-size:12px;line-height:1.4}
        .seller-profile-prefs{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
        .seller-profile-prefs span{display:inline-flex;align-items:center;min-height:32px;padding:6px 11px;border:1px solid rgba(74,222,128,.72);border-radius:999px;background:rgba(20,83,45,.36);color:#bbf7d0;font-size:10px;font-weight:900}
        .seller-profile-reminder{grid-column:1/-1;display:flex;align-items:flex-start;gap:9px;margin:0;padding:12px 14px;border:1px solid rgba(148,163,184,.22);border-radius:13px;background:rgba(8,15,34,.45);color:#d2dbea;font-size:12px;line-height:1.45}
        .seller-profile-reminder span:first-child{color:#c4b5fd;font-size:17px}
        .seller-primary-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:0 0 18px}
        .seller-primary-actions a{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:104px;padding:16px 20px;border-radius:22px;text-decoration:none;font-size:20px;font-weight:900;line-height:1.2;box-shadow:0 8px 22px rgba(0,0,0,.2);transition:transform .15s ease,filter .15s ease}
        .seller-primary-actions a:active{transform:scale(.985)}
        .seller-primary-dashboard{border:1px solid #2797ff;background:linear-gradient(135deg,#087cf0,#0754bd);color:#fff}
        .seller-primary-post{border:1px solid #ffe45c;background:linear-gradient(135deg,#ffe52b,#ffbf00);color:#101827}
        .seller-primary-icon{display:grid;place-items:center;flex:0 0 42px;width:42px;height:42px;font-size:30px}
        .seller-primary-arrow{font-size:34px;font-weight:400;line-height:1}
        .seller-primary-actions a:focus-visible{outline:3px solid #fff;outline-offset:3px}
        .stats-grid,.listing-heading{display:none!important}
        .seller-collection-share{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 14px;padding:10px 12px;border:1.5px solid #a855f7;border-radius:14px;background:rgba(15,23,42,.82)}
        .seller-collection-share-copy{display:flex;align-items:center;gap:10px;min-width:0}
        .seller-collection-share-copy strong{display:block;font-size:14px;line-height:1.2}
        .seller-collection-share-copy small{display:block;margin-top:3px;color:#cbd5e1;font-size:11px}
        .seller-collection-share button{min-height:40px;padding:8px 13px;border:1px solid #a855f7;border-radius:10px;background:#7e22ce;color:#fff;font-size:12px;font-weight:900;white-space:nowrap}
        .search-row{display:flex;align-items:stretch;gap:10px;margin:0 0 16px}
        .search-input,.status-select{min-height:48px;box-sizing:border-box;padding:11px 14px;border:1px solid #475569;border-radius:12px;background:#111827;color:#fff;font-size:15px}
        .search-input{flex:1 1 0%;width:100%;min-width:0}.search-input::placeholder{color:#94a3b8}
        .status-select{width:260px;min-width:220px;flex:0 0 260px}
        .listing-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;margin:0 0 13px}
        .listing-heading h2{margin:0 0 5px;color:#f8fafc;font-size:clamp(23px,3vw,32px);line-height:1.15}
        .listing-heading p{margin:0;color:#aebbd0;font-size:14px;line-height:1.4}
        .listing-count{padding:2px 0;color:#facc15;font-size:19px;font-weight:850;white-space:nowrap}
        .product-list{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:11px}
        .product-card{position:relative;display:flex!important;flex-direction:column;align-items:stretch;gap:0!important;overflow:visible;min-width:0;padding:0!important;border:1px solid rgba(191,208,255,.32)!important;border-radius:14px!important;background:rgba(13,22,48,.96)!important;color:#f8fafc!important;box-shadow:0 8px 22px rgba(5,8,28,.18)!important}
        .product-card.is-editing{grid-column:span 2;border-color:#60a5fa!important;box-shadow:0 0 0 2px rgba(96,165,250,.18),0 12px 28px rgba(0,0,0,.24)!important}
        .product-image-wrap{width:100%!important;height:160px!important;min-height:0!important;max-width:none!important;border-radius:13px 13px 0 0!important;background:rgba(235,238,248,.98)!important}
        .product-image-wrap>.my-product-gallery,.product-image-wrap>.product-image{width:100%;height:100%;min-height:0!important}
        .product-image-wrap .product-image{object-fit:contain!important}
        .product-info{display:flex;flex-direction:column;align-items:stretch;gap:5px;min-width:0;padding:10px!important}
        .product-info h3{order:1;margin:0!important;color:#fff!important;font-size:14px!important;line-height:1.25!important;white-space:normal;overflow-wrap:anywhere}
        .product-info .product-price{order:2;margin:0!important;color:#facc15!important;font-size:17px!important;line-height:1.2;font-weight:850}
        .product-info .product-meta{order:3;display:block;margin:0!important;color:#cbd5e1!important;font-size:12px!important;line-height:1.45!important;white-space:normal!important;overflow-wrap:anywhere!important;word-break:normal!important;min-width:0}
        .product-size-groups{display:flex;flex-direction:column;gap:7px;min-width:0;width:100%;margin-top:2px}
        .product-size-row{display:flex;align-items:center;gap:7px;min-width:0;width:100%}
        .product-size-label{flex:0 0 58px;color:#cbd5e1;font-size:10px;font-weight:850;white-space:nowrap}
        .product-size-track{display:flex;align-items:center;gap:5px;min-width:0;flex:1;overflow-x:auto;overflow-y:hidden;white-space:nowrap;padding:2px 1px 5px;scroll-snap-type:x proximity;scrollbar-width:thin;scrollbar-color:#64748b transparent}
        .product-size-track::-webkit-scrollbar{height:5px}
        .product-size-track::-webkit-scrollbar-track{background:transparent;border-radius:99px}
        .product-size-track::-webkit-scrollbar-thumb{background:#64748b;border-radius:99px}
        .product-size-track::-webkit-scrollbar-thumb:hover{background:#94a3b8}
        .product-size-chip{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;min-width:25px;padding:4px 7px;border:1px solid rgba(148,163,184,.35);border-radius:7px;background:rgba(30,45,72,.95);color:#f8fafc;font-size:10px;font-weight:750;scroll-snap-align:start}
        .product-size-chip:focus-visible{outline:2px solid #93c5fd;outline-offset:2px}
        .product-info h3{overflow-wrap:anywhere;word-break:normal}
        .product-info .product-brand,.product-info .seller-name{display:none!important}
        .product-info .product-status{order:0;align-self:flex-start;padding:4px 9px!important;border-radius:99px!important;font-size:10px!important;font-weight:900!important}
        .product-info .product-listing-type{order:4;align-self:flex-start;margin-top:3px!important;padding:4px 9px;border-radius:99px;background:#15803d;color:#fff;font-size:10px;font-weight:900}
        .product-card-menu{right:8px!important;top:8px!important;z-index:8;width:31px!important;height:31px!important;border:1px solid #d5deea!important;border-radius:9px!important;background:#fff!important;color:#1e3a5f!important}
        .product-actions{display:grid!important;grid-template-columns:1fr!important;gap:7px!important;margin:0 10px 10px!important;min-width:0}
        .product-actions .action-button{width:100%!important;min-height:39px!important;padding:8px 9px!important;border-radius:9px!important;font-size:12px!important;font-weight:850!important}
        .product-actions .edit-product-action{background:#087cf0!important;border:1px solid #2797ff!important;color:#fff!important}
        .product-actions .manage-product-action{display:none!important}
        .product-manage-menu{right:8px;top:45px;z-index:20;width:min(300px,calc(100% - 16px));max-height:70vh;overflow:auto;padding:8px;border:1px solid #475569;border-radius:14px;background:#101a32;box-shadow:0 16px 42px rgba(0,0,0,.4)}
        .manage-menu-item{color:#f8fafc!important;background:transparent!important}.manage-menu-item:hover{background:#1d2b4b!important}.manage-menu-item small{color:#b9c7dc!important}.manage-menu-item>span:first-child{background:#26375a!important;color:#93c5fd!important}
        .manage-delete-item{color:#fecaca!important;background:rgba(127,29,29,.18)!important}
        .manage-type-editor{background:#16243e!important;border-color:#475569!important}.manage-type-editor label,.manage-type-editor p{color:#dbeafe!important}
        .manage-type-editor select,.manage-type-editor input{background:#0f172a!important;color:#fff!important;border-color:#475569!important}
        .inline-edit-panel{position:relative!important;inset:auto!important;left:auto!important;top:auto!important;transform:none!important;z-index:1!important;display:block!important;width:calc(100% - 20px)!important;max-width:none!important;max-height:none!important;overflow:visible!important;margin:4px 10px 10px!important;padding:18px!important;border:1px solid #64748b!important;border-radius:14px!important;background:#f8fbff!important;color:#172b45!important;box-shadow:none!important;box-sizing:border-box!important}
        .inline-edit-panel::before{display:none!important}
        .inline-edit-panel .edit-fields{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:14px!important}
        .inline-edit-panel label{min-width:0;color:#172b45!important}
        .inline-edit-panel input,.inline-edit-panel textarea{width:100%!important;max-width:100%!important;min-width:0!important;box-sizing:border-box!important;background:#fff!important;color:#172b45!important}
        .empty-state{padding:28px 18px;text-align:center;border:1px solid #475569;border-radius:14px;background:rgba(13,22,48,.96);color:#cbd5e1}
        .empty-state strong{color:#fff}
        .copy-notice{position:fixed;z-index:40;left:50%;bottom:20px;transform:translateX(-50%);max-width:calc(100vw - 28px);padding:11px 16px;border:1px solid #22c55e;border-radius:12px;background:#052e24;color:#f0fdf4;font-size:13px;font-weight:800;text-align:center}
        @media(max-width:1100px){.product-list{grid-template-columns:repeat(4,minmax(0,1fr))}}
        @media(max-width:680px){
          .seller-layout{padding:14px 14px 18px}.seller-brandbar{margin-bottom:15px}
          .seller-primary-actions{gap:10px;margin:0 0 14px}
          .seller-primary-actions a{min-height:88px;padding:12px 11px;border-radius:18px;gap:7px;font-size:16px}
          .seller-primary-icon{flex-basis:32px;width:32px;height:32px;font-size:24px}
          .seller-primary-arrow{font-size:28px}
          .seller-brand{gap:8px;font-size:14px}.seller-brand-mark{width:38px;height:38px;flex-basis:38px}.seller-brand-mark:after{width:32px;height:32px}
          .seller-dashboard-link{min-height:38px;padding:7px 9px;font-size:10px}
          .seller-brandbar .top-post-button{min-height:38px;padding:7px 10px;font-size:11px}
          .seller-brandbar>.seller-top-actions{gap:6px!important;min-width:0!important}
          .seller-brandbar>.seller-top-actions>a.top-dashboard-button,.seller-brandbar>.seller-top-actions>a.top-post-button{min-height:38px!important;padding:7px 9px!important;font-size:10px!important}
          .product-size-label{flex-basis:52px;font-size:9px}
          .product-size-chip{min-width:23px;padding:4px 6px;font-size:9px}
          .seller-header-row{display:block;margin-bottom:13px}.page-heading{font-size:24px!important}.page-subtitle{font-size:13px}
          .seller-header-actions{display:flex;justify-content:flex-start;margin-top:12px}
          .seller-header-actions .post-button,.seller-header-actions .share-stock-button{min-height:42px;padding:8px 6px;font-size:11px;white-space:normal;text-align:center}
          .seller-profile{grid-template-columns:76px minmax(0,1fr);column-gap:13px;row-gap:12px;padding:17px 15px 14px;margin-bottom:18px;border-radius:20px}
          .seller-avatar{width:74px;height:74px}.seller-profile-eyebrow{font-size:9px}.seller-profile h2{font-size:20px;margin-bottom:5px}
          .seller-profile-location{font-size:12px}.seller-profile-bio{font-size:11px}.seller-profile-prefs{gap:6px;margin-top:9px}
          .seller-profile-prefs span{min-height:29px;padding:5px 8px;font-size:9px}.seller-profile-reminder{padding:10px 11px;font-size:10px}
          .seller-collection-share{gap:8px;padding:9px 10px;margin-bottom:12px}.seller-collection-share-copy strong{font-size:12px}
          .seller-collection-share-copy small{font-size:10px}.seller-collection-share button{min-height:38px;padding:7px 10px;font-size:11px}
          .search-row{flex-direction:row;gap:8px;margin-bottom:13px}.search-input,.status-select{min-height:44px;padding:10px 11px;font-size:13px}
          .search-input{flex:1 1 58%;width:58%}.status-select{flex:0 1 42%;width:42%;min-width:0}
          .listing-heading h2{font-size:24px}.listing-heading p{font-size:13px}.listing-count{font-size:16px}
          .product-list{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.product-card{border-radius:13px!important}
          .product-image-wrap{height:clamp(112px,34vw,150px)!important}.product-info{padding:9px!important;gap:4px}
          .product-info h3{font-size:13px!important;line-height:1.2!important}.product-info .product-price{font-size:16px!important}
          .product-info .product-meta{font-size:11px!important}.product-info .product-status,.product-info .product-listing-type{font-size:9px!important}
          .product-actions{margin:0 9px 9px!important;gap:6px!important}.product-actions .action-button{min-height:36px!important;padding:7px 5px!important;font-size:10px!important}
          .product-card-menu{width:27px!important;height:27px!important;right:7px!important;top:7px!important}
          .product-card.is-editing{grid-column:span 2}
          .inline-edit-panel{width:calc(100% - 18px)!important;max-width:none!important;max-height:none!important;margin:4px 9px 9px!important;padding:14px!important;border-radius:13px!important}
          .inline-edit-panel .edit-fields{grid-template-columns:minmax(0,1fr)!important;gap:12px!important}
        }
        @media(max-width:380px){
          .seller-profile{grid-template-columns:64px minmax(0,1fr);column-gap:10px;padding:14px 12px}.seller-avatar{width:62px;height:62px}
          .seller-profile h2{font-size:18px}.seller-profile-location{font-size:11px}
          .seller-primary-actions a{min-height:80px;padding:10px 8px;font-size:14px;border-radius:15px}
          .seller-primary-icon{flex-basis:27px;width:27px;height:27px;font-size:21px}
          .seller-primary-arrow{font-size:24px}
          .product-info h3{font-size:12px!important}.product-info .product-price{font-size:15px!important}
        }
/* MANAGE PRODUCTS VISUAL REBUILD — scoped to this page */
        .my-products-light{background:#f4f7fb!important;color:#172b45!important;padding:20px!important}
        .my-products-light .seller-main{max-width:1320px!important}
        .my-products-light .seller-brandbar{padding:13px 16px!important;margin:0 auto 18px!important;border:1px solid #e2e8f0!important;border-radius:16px!important;background:#10213b!important;box-shadow:0 5px 18px rgba(15,35,65,.08)!important}
        .my-products-light .seller-brand{color:#fff!important}
        .my-products-light .seller-profile{background:#fff!important;border:1px solid #dbe4f0!important;border-left:5px solid #7c3aed!important;border-radius:18px!important;box-shadow:0 7px 22px rgba(15,35,65,.07)!important;color:#172b45!important}
        .my-products-light .seller-profile-eyebrow{color:#6d28d9!important}
        .my-products-light .seller-profile h2{color:#10213b!important}
        .my-products-light .seller-profile-location{color:#52647d!important}
        .my-products-light .seller-profile-location strong{color:#6d28d9!important}
        .my-products-light .seller-profile-bio{color:#52647d!important}
        .my-products-light .seller-profile-prefs span{background:#ecfdf5!important;color:#166534!important;border-color:#86efac!important}
        .my-products-light .seller-primary-actions{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:14px!important;margin:0 0 18px!important;opacity:1!important;visibility:visible!important;filter:none!important}
        .my-products-light .seller-primary-actions a,
        .my-products-light .seller-primary-actions a:link,
        .my-products-light .seller-primary-actions a:visited{display:flex!important;align-items:center!important;justify-content:space-between!important;min-height:92px!important;padding:16px 20px!important;border-radius:16px!important;text-decoration:none!important;font-size:19px!important;font-weight:900!important;line-height:1.2!important;opacity:1!important;visibility:visible!important;filter:none!important;box-shadow:0 7px 18px rgba(15,35,65,.12)!important;position:relative!important;z-index:2!important}
        .my-products-light .seller-primary-actions a.seller-primary-dashboard{background:#087cf0!important;background-image:linear-gradient(115deg,#1687ff,#0758c7)!important;border:1px solid #0758c7!important;color:#fff!important}
        .my-products-light .seller-primary-actions a.seller-primary-post{background:#ffcf24!important;background-image:linear-gradient(115deg,#ffe45c,#ffbf00)!important;border:1px solid #e7a900!important;color:#172b45!important}
        .my-products-light .seller-primary-actions a span{opacity:1!important;visibility:visible!important}
        .my-products-light .seller-primary-actions a:focus-visible{outline:3px solid #7c3aed!important;outline-offset:3px!important}
        .my-products-light .seller-collection-share{background:#fff!important;border:1px solid #dbe4f0!important;border-radius:16px!important;box-shadow:0 5px 16px rgba(15,35,65,.05)!important;color:#172b45!important;padding:13px 15px!important}
        .my-products-light .seller-collection-share-copy strong{color:#172b45!important;font-size:14px!important}
        .my-products-light .seller-collection-share-copy small{color:#64748b!important}
        .my-products-light .seller-collection-share button{background:#7c2bd9!important;border:1px solid #6d28d9!important;color:#fff!important;border-radius:11px!important;min-height:42px!important}
        .my-products-light .search-row{gap:12px!important;margin:0 0 18px!important}
        .my-products-light .search-input,.my-products-light .status-select{background:#fff!important;color:#172b45!important;border:1px solid #cbd5e1!important;border-radius:12px!important;min-height:50px!important;box-shadow:0 2px 7px rgba(15,35,65,.04)!important}
        .my-products-light .search-input::placeholder{color:#8291a6!important}
        .my-products-light .product-list{gap:14px!important}
        .my-products-light .product-card{background:#fff!important;border:1px solid #dbe4f0!important;border-radius:16px!important;color:#172b45!important;box-shadow:0 5px 16px rgba(15,35,65,.07)!important;overflow:hidden!important}
        .my-products-light .product-card:hover{box-shadow:0 9px 22px rgba(15,35,65,.12)!important;transform:translateY(-1px)}
        .my-products-light .product-image-wrap{background:#f1f5f9!important;border-bottom:1px solid #e2e8f0!important;border-radius:15px 15px 0 0!important}
        .my-products-light .product-info h3{color:#172b45!important;font-size:15px!important}
        .my-products-light .product-info .product-price{color:#d97706!important;font-size:18px!important;font-weight:900!important}
        .my-products-light .product-size-label{color:#52647d!important}
        .my-products-light .product-size-chip{background:#f1f5f9!important;color:#172b45!important;border:1px solid #cbd5e1!important}
        .my-products-light .product-card-menu{background:#fff!important;color:#172b45!important;border:1px solid #cbd5e1!important;box-shadow:0 2px 7px rgba(15,35,65,.1)!important}
        .my-products-light .product-actions .edit-product-action{background:#087cf0!important;border:1px solid #0758c7!important;color:#fff!important}
        .my-products-light .product-manage-menu{background:#fff!important;border:1px solid #dbe4f0!important;box-shadow:0 14px 35px rgba(15,35,65,.18)!important}
        .my-products-light .manage-menu-item{color:#172b45!important}
        .my-products-light .manage-menu-item:hover{background:#f1f5f9!important}
        .my-products-light .manage-menu-item small{color:#64748b!important}
        .my-products-light .manage-menu-item>span:first-child{background:#eaf2ff!important;color:#0758c7!important}
        .my-products-light .manage-delete-item{color:#b91c1c!important;background:#fff7f7!important}
        .my-products-light .manage-type-editor{background:#f8fafc!important;border-color:#cbd5e1!important}
        .my-products-light .manage-type-editor label,.my-products-light .manage-type-editor p{color:#334155!important}
        .my-products-light .manage-type-editor select,.my-products-light .manage-type-editor input{background:#fff!important;color:#172b45!important;border-color:#cbd5e1!important}
        .my-products-light .empty-state{background:#fff!important;border:1px solid #dbe4f0!important;color:#64748b!important}
        .my-products-light .empty-state strong{color:#172b45!important}
        .my-products-light .inline-edit-panel{background:#fff!important;border:1px solid #cbd5e1!important;box-shadow:0 5px 16px rgba(15,35,65,.06)!important}
        .my-products-light .copy-notice{box-shadow:0 8px 24px rgba(15,35,65,.18)!important}
        @media(max-width:680px){
          .my-products-light{padding:12px!important}
          .my-products-light .seller-brandbar{padding:10px 12px!important;margin-bottom:14px!important}
          .my-products-light .seller-profile{padding:15px 13px!important;margin-bottom:14px!important}
          .my-products-light .seller-primary-actions{gap:9px!important;margin-bottom:14px!important}
          .my-products-light .seller-primary-actions a{min-height:82px!important;padding:11px 10px!important;border-radius:14px!important;font-size:14px!important;gap:6px!important}
          .my-products-light .seller-primary-icon{font-size:22px!important}
          .my-products-light .seller-primary-arrow{font-size:25px!important}
          .my-products-light .seller-collection-share{padding:10px!important}
          .my-products-light .seller-collection-share-copy strong{font-size:11px!important;line-height:1.3!important}
          .my-products-light .seller-collection-share button{min-height:38px!important;padding:7px 9px!important;font-size:11px!important}
          .my-products-light .search-row{gap:8px!important}
          .my-products-light .search-input,.my-products-light .status-select{min-height:45px!important;font-size:13px!important}
          .my-products-light .product-list{gap:9px!important}
          .my-products-light .product-card{border-radius:13px!important}
          .my-products-light .product-info{padding:9px!important}
          .my-products-light .product-info h3{font-size:13px!important}
          .my-products-light .product-info .product-price{font-size:16px!important}
        }

      
      `}
        </style>

      {mobileMenuOpen && (
        <button
          className="mobile-overlay"
          aria-label="Close navigation menu"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={
          mobileMenuOpen
            ? "seller-sidebar mobile-open"
            : "seller-sidebar"
        }
      >
        <div style={{ marginBottom: "35px" }}>
          <h2 style={{ color: "#075CE5" }}>🏪 Seller Account</h2>
          <span
            style={{
              background: "#075CE5",
              color: "white",
              padding: "6px 15px",
              borderRadius: "20px",
              fontWeight: "bold"
            }}
          >
            Seller
          </span>
        </div>

        <button
          className="mobile-close-button"
          onClick={() => setMobileMenuOpen(false)}
          style={{
            display: "none",
            width: "100%",
            padding: "10px",
            marginBottom: "15px",
            border: "1px solid #cbd5e1",
            borderRadius: "8px",
            background: "white",
            fontWeight: "bold"
          }}
        >
          ✕ Close Menu
        </button>

        {navigation.map(([icon, name, url]) => (
          <Link
            key={name}
            href={url}
            onClick={() => setMobileMenuOpen(false)}
            style={{
              display: "block",
              padding: "15px",
              marginBottom: "8px",
              borderRadius: "10px",
              background: name === "My Products" ? "#075CE5" : "white",
              color: name === "My Products" ? "white" : "#17243A",
              textDecoration: "none",
              fontWeight: "bold"
            }}
          >
            {icon}　{name}
          </Link>
        ))}

        <hr
          style={{
            border: 0,
            borderTop: "1px solid #e2e8f0",
            margin: "25px 0"
          }}
        />

        <Link
          href="/"
          onClick={() => setMobileMenuOpen(false)}
          style={{
            display: "block",
            padding: "13px",
            border: "1px solid #075CE5",
            borderRadius: "10px",
            color: "#075CE5",
            textDecoration: "none",
            textAlign: "center",
            fontWeight: "bold"
          }}
        >
          🏪 Back to Marketplace
        </Link>
      </aside>

      <main className="seller-main">
        <div className="seller-brandbar">
          <div className="seller-brand">
            <span className="seller-brand-mark" aria-hidden="true">SM</span>
            <span>SOLE MARKET <span>PH</span></span>
          </div>
        </div>
        <section className="seller-profile" aria-label="Seller profile">
          <div className="seller-avatar">
            {sellerProfile?.avatar_url ? <img src={sellerProfile.avatar_url} alt="Your seller profile" /> : <span>{(sellerProfile?.display_name || "S").slice(0,1).toUpperCase()}</span>}
          </div>
          <div className="seller-profile-copy">
            <span className="seller-profile-eyebrow">SELLER PROFILE</span>
            <h2>{sellerProfile?.display_name || "SOLE MARKET PH Seller"}</h2>
            <p className="seller-profile-location">⌖ {sellerProfile?.location || "Sneaker seller"} <span style={{color:"#8b9bb5"}}>·</span> <strong style={{color:"#c4b5fd"}}>My collection</strong></p>
            {sellerProfile?.bio && <small className="seller-profile-bio">{sellerProfile.bio}</small>}
            {(sellerProfile?.video_call_open || sellerProfile?.vouch_verification_open) && (
              <div className="seller-profile-prefs">
                {sellerProfile.video_call_open && <span>▣ VIDEO CALL: YES</span>}
                {sellerProfile.vouch_verification_open && <span>✓ VOUCH: YES</span>}
              </div>
            )}
          </div>
        </section>

        <div className="seller-primary-actions" aria-label="Seller actions">
          <Link className="seller-primary-dashboard" href="/dashboard">
            <span className="seller-primary-icon" aria-hidden="true">▦</span>
            <span>Seller<br />Dashboard</span>
            <span className="seller-primary-arrow" aria-hidden="true">›</span>
          </Link>
          <Link className="seller-primary-post" href="/seller">
            <span className="seller-primary-icon" aria-hidden="true">◇＋</span>
            <span>Post a<br />Product</span>
            <span className="seller-primary-arrow" aria-hidden="true">›</span>
          </Link>
        </div>

        <div className="seller-collection-share">
          <div className="seller-collection-share-copy">
            <span aria-hidden="true" style={{display:"grid",placeItems:"center",width:34,height:34,flex:"0 0 34px",borderRadius:10,background:"rgba(168,85,247,.18)",color:"#e9d5ff",fontSize:22}}>↗</span>
            <div><strong>Share your available stock with buyers</strong></div>
          </div>
          <button type="button" onClick={() => void copyCollectionLink()}>▣ Copy Link</button>
        </div>
        {copyNotice && <div className="copy-notice" role="status" aria-live="polite">{copyNotice}</div>}

        <div className="stats-grid">
          {[
            { number: products.length, label: "Total Listings", icon: "◇", bg: "#E5F1FF", color: "#075CE5" },
            { number: approved, label: "Approved", icon: "✓", bg: "#DCFCE7", color: "#15803D" },
            { number: pending, label: "Pending", icon: "◷", bg: "#FEF3C7", color: "#B45309" },
            { number: rejected, label: "Rejected", icon: "×", bg: "#FEE2E2", color: "#B91C1C" }
          ].map(item => (
            <div className="stat-card" key={item.label} style={{background:item.bg,border:"1px solid #E2E8F0",borderRadius:"15px",padding:"22px"}}>
              <div className="stat-content">
                <span className="stat-icon" style={{background:"rgba(255,255,255,.72)",color:item.color,border:"1px solid rgba(80,110,150,.14)"}}>{item.icon}</span>
                <div className="stat-copy">
                  <h2 className="stat-number" style={{fontSize:"34px",color:item.color,margin:"0 0 8px"}}>{item.number}</h2>
                  <strong style={{color:item.color}}>{item.label}</strong>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="search-row">
          <input
            className="search-input"
            placeholder="⌕ Search your products..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />

          <select
            className="status-select"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="approved">Approved</option>
            <option value="pending">Pending</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        {message && (
          <p
            style={{
              padding: "12px",
              background: "#E5F1FF",
              borderRadius: "8px",
              color: "#075CE5"
            }}
          >
            {message}
          </p>
        )}

        {filteredProducts.length === 0 ? (
          <div className="empty-state">
            <div style={{fontSize:30}}>👟</div>
            <strong>No matching products</strong>
            <p>Try another search or change the status filter.</p>
          </div>
        ) : (
          <div className="product-list">
            {filteredProducts.map(product => (
              <article className={`product-card ${editing?.id === product.id ? "is-editing" : ""}`} key={product.id}>
                <button type="button" className="product-card-menu" aria-label="Open product management menu" aria-expanded={manageOpenId === product.id} title="Manage product" onClick={() => setManageOpenId(current => current === product.id ? null : product.id)}>⋮</button>
                <div
                  className="product-image-wrap"
                  style={{
                    width: "200px",
                    height: "155px",
                    flexShrink: 0,
                    background: "#F1F5F9",
                    borderRadius: "10px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden"
                  }}
                >
                  {(product.product_images && product.product_images.length > 0 ? [...product.product_images].sort((a,b) => a.sort_order - b.sort_order)[0]?.image_url : product.image_url) ? (
                    <img className="product-image" src={(product.product_images && product.product_images.length > 0 ? [...product.product_images].sort((a,b) => a.sort_order - b.sort_order)[0]?.image_url : product.image_url) || ""} alt={product.title} />
                  ) : (
                    <span style={{ fontSize: "42px" }}>👟</span>
                  )}
                </div>

                <div className="product-info">
                  <span
                    style={{
                      background:
                        product.status === "approved"
                          ? "#DCFCE7"
                          : product.status === "rejected"
                          ? "#FEE2E2"
                          : "#FEF3C7",
                      color:
                        product.status === "approved"
                          ? "#15803D"
                          : product.status === "rejected"
                          ? "#B91C1C"
                          : "#B45309",
                      padding: "5px 12px",
                      borderRadius: "20px",
                      fontWeight: "bold",
                      fontSize: "12px"
                    }}
                  >
                    {product.status?.toUpperCase()}
                  </span>

                  <h3>{product.title}</h3>
                  <p className="product-brand">{product.brand}</p>
                  <span className="product-listing-type">{product.listing_type === "pre_order" ? "PRE-ORDER" : "ON-HAND"}</span>
                  {product.listing_type === "pre_order" && <p className="product-meta">Estimated Arrival: {product.estimated_arrival ? new Date(product.estimated_arrival + "T00:00:00").toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" }) : "Not provided"}</p>}

                  <p className="seller-name">Seller: {product.seller_name || "Seller"}</p>

                  <div className="product-price">
                    ₱{Number(product.price).toLocaleString("en-PH")}
                  </div>

                  <div className="product-size-groups" aria-label="Available shoe sizes">
                    {getSizeGroups(product.size).map((group, groupIndex) => (
                      <div className="product-size-row" key={`${group.label}-${groupIndex}`}>
                        <span className="product-size-label">{group.label}</span>
                        <div className="product-size-track" aria-label={group.label + " sizes"}>
                          {group.values.map((size, sizeIndex) => (
                            <span className="product-size-chip" key={`${size}-${sizeIndex}`}>{size}</span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="product-actions">
                  <button
                    className="action-button edit-product-action"
                    onClick={() => editing?.id === product.id ? setEditing(null) : openProductEditor(product)}
                    type="button"
                  >
                    {editing?.id === product.id ? "✕ Close Editor" : "✎ Edit Product"}
                  </button>
                  <button
                    className="action-button manage-product-action"
                    onClick={() => setManageOpenId(current => current === product.id ? null : product.id)}
                    type="button"
                    aria-expanded={manageOpenId === product.id}
                  >
                    Manage⌄
                  </button>
                </div>

                {manageOpenId === product.id && (
                  <div className="product-manage-menu" role="menu" aria-label={`Manage ${product.title}`}>
                    {product.status === "approved" ? (
                      <Link role="menuitem" className="manage-menu-item" href={`/#product-${product.id}`} onClick={() => setManageOpenId(null)}>
                        <span aria-hidden="true">↗</span><span><strong>View Listing</strong><small>See this product in the Marketplace</small></span>
                      </Link>
                    ) : (
                      <div className="manage-menu-item manage-menu-disabled" aria-disabled="true">
                        <span aria-hidden="true">↗</span><span><strong>View Listing</strong><small>Available after admin approval</small></span>
                      </div>
                    )}
                    <button type="button" role="menuitem" className="manage-menu-item" onClick={() => openProductEditor(product)}>
                      <span aria-hidden="true">✎</span><span><strong>Edit Product</strong><small>Update details, price, sizes and photos</small></span>
                    </button>
                    <button type="button" role="menuitem" className="manage-menu-item" onClick={() => openListingTypeEditor(product)}>
                      <span aria-hidden="true">↻</span><span><strong>Change Status</strong><small>Switch between On-Hand and Pre-Order</small></span>
                    </button>
                    {typeEditorId === product.id && (
                      <div className="manage-type-editor">
                        <label>Listing type
                          <select value={typeDraft} onChange={e => setTypeDraft(e.target.value as "on_hand" | "pre_order")}>
                            <option value="on_hand">On-Hand</option>
                            <option value="pre_order">Pre-Order</option>
                          </select>
                        </label>
                        {typeDraft === "pre_order" && (
                          <label>Estimated arrival
                            <input type="date" value={etaDraft} onChange={e => setEtaDraft(e.target.value)} />
                          </label>
                        )}
                        <button type="button" className="manage-type-save" disabled={actionBusy} onClick={() => void saveListingType(product)}>
                          {actionBusy ? "Saving..." : "Save Listing Type"}
                        </button>
                        <p>Changing the listing type sends it for admin review again.</p>
                      </div>
                    )}
                    <button type="button" role="menuitem" className="manage-menu-item" disabled={actionBusy} onClick={() => void duplicateProduct(product)}>
                      <span aria-hidden="true">▢</span><span><strong>Duplicate Listing</strong><small>Create a Pending copy of this product</small></span>
                    </button>
                    {product.status === "rejected" && (
                      <Link role="menuitem" className="manage-menu-item" href="/support" onClick={() => setManageOpenId(null)}>
                        <span aria-hidden="true">ⓘ</span><span><strong>Get Rejection Help</strong><small>Contact Support about this rejected listing</small></span>
                      </Link>
                    )}
                    <button type="button" role="menuitem" className="manage-menu-item manage-delete-item" disabled={actionBusy} onClick={() => { setManageOpenId(null); void deleteProduct(product.id); }}>
                      <span aria-hidden="true">⌫</span><span><strong>Delete Product</strong><small>Permanently remove this listing</small></span>
                    </button>
                  </div>
                )}

                {editing?.id === product.id && (
                  <section
                    className="inline-edit-panel"
                    style={{
                      display: "block",
                      width: "100%",
                      minWidth: 0,
                      boxSizing: "border-box",
                      marginTop: "8px",
                      padding: "18px",
                      borderRadius: "12px",
                      border: "1px solid #93C5FD",
                      background: "#F8FBFF"
                    }}
                  >
                    <div style={{display:"flex",alignItems:"center",gap:"14px",marginBottom:"16px"}}>
                      {product.image_url ? (
                        <img src={product.image_url} alt={product.title} style={{width:"76px",height:"76px",objectFit:"contain",borderRadius:"9px",background:"#EAF1FA"}} />
                      ) : (
                        <div style={{width:"76px",height:"76px",display:"grid",placeItems:"center",fontSize:"34px",background:"#EAF1FA",borderRadius:"9px"}}>👟</div>
                      )}
                      <div>
                        <span style={{fontSize:"11px",fontWeight:800,color:"#075CE5",letterSpacing:".7px"}}>EDITING THIS PRODUCT</span>
                        <h3 style={{margin:"4px 0",fontSize:"18px"}}>{product.title}</h3>
                        <p style={{margin:0,color:"#64748B",fontSize:"13px"}}>{product.brand || "Brand not set"} · Size {product.size || "N/A"}</p>
                      </div>
                    </div>

                    <form onSubmit={saveProduct}>
                      <div className="edit-fields">
                        {[
                          ["Product Title", "title"],
                          ["Brand", "brand"],
                          ["Size", "size"],
                          ["Messenger URL", "messenger_url"]
                        ].map(([label, field]) => (
                          <label key={field} style={{display:"block",fontWeight:700,fontSize:"13px"}}>
                            {label}
                            <input
                              required={field === "title"}
                              value={(editing[field as keyof Product] as string) || ""}
                              onChange={e => setEditing({...editing,[field]:e.target.value})}
                              style={{display:"block",width:"100%",padding:"12px",marginTop:"6px",border:"1px solid #CBD5E1",borderRadius:"8px",boxSizing:"border-box",fontSize:"14px"}}
                            />
                          </label>
                        ))}
                        <label style={{display:"block",fontWeight:700,fontSize:"13px"}}>
                          SRP / Original Price (PHP) — Optional
                          <input type="number" min="0.01" step="0.01" value={editing.srp_price ?? ""} onChange={e=>setEditing({...editing,srp_price:e.target.value===""?null:Number(e.target.value)})} placeholder="Leave blank to hide SRP" style={{display:"block",width:"100%",padding:"12px",marginTop:"6px",border:"1px solid #CBD5E1",borderRadius:"8px",boxSizing:"border-box",fontSize:"14px"}} />
                          <small style={{display:"block",color:"#64748B",fontWeight:500,marginTop:4}}>Must be higher than the selling price.</small>
                        </label>
                        <label style={{display:"block",fontWeight:700,fontSize:"13px"}}>
                          Selling Price (PHP)
                          <input type="number" min="1" required value={editing.price} onChange={e=>setEditing({...editing,price:Number(e.target.value)})} style={{display:"block",width:"100%",padding:"12px",marginTop:"6px",border:"1px solid #CBD5E1",borderRadius:"8px",boxSizing:"border-box",fontSize:"14px"}} />
                        </label>
                      </div>
                      <div style={{display:"flex",gap:"10px",flexWrap:"wrap",marginTop:"15px"}}>
                        <button type="submit" style={{background:"#075CE5",color:"white",border:0,padding:"12px 18px",borderRadius:"8px",fontWeight:800,cursor:"pointer"}}>Save Changes</button>
                        <button type="button" onClick={()=>setEditing(null)} style={{padding:"12px 18px",borderRadius:"8px",border:"1px solid #CBD5E1",background:"white",fontWeight:700,cursor:"pointer"}}>Cancel</button>
                      </div>
                      <p style={{fontSize:"12px",color:"#64748B",marginBottom:0}}>After saving, this listing will be sent for admin review again.</p>
                    </form>
                  </section>
                )}
              </article>
            ))}
          </div>
        )}

      </main>
    </div>
  );
}
