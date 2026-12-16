

"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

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

export default function MyProducts() {
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [sellerId, setSellerId] = useState("");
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
        .seller-layout {
          display: flex;
          min-height: 100vh;
          background: #f4f7fc;
          color: #111827;
          font-family: Arial, sans-serif;
        }

        .seller-sidebar {
          width: 260px;
          min-width: 260px;
          background: white;
          border-right: 1px solid #e2e8f0;
          padding: 25px 18px;
          flex-shrink: 0;
        }

        .seller-main {
          flex: 1;
          min-width: 0;
          padding: 30px;
        }

        .mobile-menu-button {
          display: none;
        }

        .mobile-overlay {
          display: none;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 16px;
          margin-bottom: 22px;
        }

        .product-card {
          display: grid;
          grid-template-columns: 200px minmax(0, 1fr) auto;
          align-items: center;
          gap: 20px;
          background: white;
          border: 1px solid #e2e8f0;
          border-radius: 15px;
          padding: 18px;
        }


        .my-product-gallery{position:relative;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));gap:4px;width:100%;height:100%;padding:4px;box-sizing:border-box;min-width:0;min-height:0}
        .my-product-gallery--1-photos{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
        .my-product-gallery--2-photos{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:minmax(0,1fr)}
        .my-product-gallery--3-photos,.my-product-gallery--4-photos{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr))}
        .my-product-gallery .product-image{display:block;width:100%;height:100%;min-width:0;min-height:0;object-fit:cover;object-position:center;border-radius:7px;background:#101b2c}
        .my-product-gallery-more{position:absolute;right:8px;bottom:8px;padding:4px 7px;border-radius:999px;background:rgba(15,23,42,.8);color:white;font-size:11px;font-weight:800}
        .product-image {
          width: 200px;
          height: 155px;
          flex-shrink: 0;
          object-fit: contain;
          background: #f1f5f9;
          border-radius: 10px;
        }

        .product-info {
          flex: 1;
          min-width: 180px;
        }

        .edit-fields {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }

        @media (max-width: 520px) {
          .edit-fields { grid-template-columns: 1fr; }
        }

        .product-actions {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
        }

        .action-button {
          padding: 12px;
          border-radius: 9px;
          background: white;
          font-weight: bold;
          cursor: pointer;
        }

        .seller-name {
          color: #075ce5;
          font-weight: 800;
          margin: 8px 0;
        }

        .search-row {
          display: flex;
          gap: 15px;
          flex-wrap: wrap;
          margin-bottom: 22px;
        }

        .search-input {
          flex: 1;
          min-width: 200px;
          padding: 14px;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          font-size: 15px;
        }

        .status-select {
          padding: 14px;
          min-width: 180px;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          background: white;
          font-weight: bold;
        }

        .marketplace-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
          gap: 15px;
          padding: 20px;
        }

        .marketplace-card {
          border: 1px solid #e2e8f0;
          border-radius: 13px;
          padding: 12px;
          background: white;
          min-width: 0;
        }

        @media (max-width: 768px) {
          .seller-layout {
            display: block;
            width: 100%;
            overflow-x: hidden;
          }

          .seller-sidebar {
            display: none;
          }

          .seller-sidebar.mobile-open {
            display: block;
            position: fixed;
            top: 0;
            left: 0;
            height: 100dvh;
            width: 270px;
            max-width: 85vw;
            overflow-y: auto;
            z-index: 1002;
            box-shadow: 3px 0 20px rgba(0, 0, 0, 0.2);
          }

          .mobile-overlay {
            display: block;
            position: fixed;
            inset: 0;
            z-index: 1001;
            background: rgba(15, 23, 42, 0.5);
            border: 0;
            padding: 0;
          }

          .seller-main {
            width: 100%;
            padding: 16px;
            box-sizing: border-box;
          }

          .mobile-menu-button {
            display: inline-flex;
            align-items: center;
            gap: 9px;
            padding: 11px 16px;
            background: #075ce5;
            color: white;
            border: 0;
            border-radius: 9px;
            font-size: 16px;
            font-weight: bold;
            cursor: pointer;
            margin-bottom: 18px;
          }

          .stats-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
          }

          .product-card {
            display: grid;
            grid-template-columns: minmax(0, 1fr);
            align-items: stretch;
            gap: 12px;
            padding: 14px;
            width: 100%;
            min-width: 0;
            box-sizing: border-box;
          }

          .product-card > div:first-child {
            width: 100% !important;
            max-width: 100%;
          }

          .inline-edit-panel {
            display: block;
            grid-column: 1 / -1;
            width: 100% !important;
            max-width: 100%;
            min-width: 0;
            box-sizing: border-box;
            overflow: hidden;
          }

          .inline-edit-panel input,
          .inline-edit-panel textarea {
            max-width: 100%;
            min-width: 0;
          }

          .product-image {
            width: 100%;
            height: 190px;
          }

          .product-info {
            min-width: 0;
          }

          .product-actions {
            display: grid;
            grid-template-columns: 1fr 1fr;
          }

          .action-button {
            width: 100%;
            padding: 12px 6px;
          }

          .search-row {
            flex-direction: column;
            gap: 10px;
          }

          .search-input,
          .status-select {
            width: 100%;
            min-width: 0;
            box-sizing: border-box;
          }

          .marketplace-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
            padding: 12px;
          }

          .marketplace-card img {
            width: 100%;
            height: 120px;
            object-fit: contain;
          }

          .page-heading {
            font-size: 25px !important;
          }

          .post-button {
            display: inline-block;
            padding: 12px 15px !important;
          }
        }

        @media (max-width: 380px) {
          .seller-main {
            padding: 12px;
          }

          .stats-grid {
            gap: 8px;
          }

          .stat-card {
            padding: 14px !important;
          }

          .stat-number {
            font-size: 27px !important;
          }

          .marketplace-grid {
            grid-template-columns: 1fr;
          }
        }

        /* Clean, compact My Products layout */
        .seller-main{max-width:1440px;margin:0 auto;padding:24px 34px 56px;box-sizing:border-box}
.seller-brandbar{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:12px 16px;margin:0 0 20px;border:1px solid #dbe7f6;border-radius:16px;background:linear-gradient(110deg,#fff,#f0f6ff);box-shadow:0 5px 18px rgba(22,68,130,.06)}
.seller-brand{display:flex;align-items:center;gap:11px;font-size:20px;font-weight:900;letter-spacing:-.5px;color:#10233e}
.seller-brand img{width:42px;height:42px;object-fit:contain}.seller-brand span span{color:#0875ec}
.seller-hero{position:relative;display:flex;align-items:center;justify-content:space-between;gap:20px;min-height:132px;overflow:hidden;padding:20px 24px;margin:0 0 22px;border-radius:18px;border:1px solid #b9d8ff;background:linear-gradient(110deg,#e9f4ff,#d8eaff 55%,#c6e0ff);box-sizing:border-box}
.seller-hero-copy{position:relative;z-index:1;max-width:68%}.seller-hero-kicker{font-size:10px;font-weight:900;letter-spacing:1.6px;color:#1266bd;text-transform:uppercase}
.seller-hero h2{margin:7px 0 5px;font-size:22px;line-height:1.15;color:#102b50;letter-spacing:-.6px}.seller-hero p{margin:0;color:#526b89;font-size:12px}
.seller-hero img{position:relative;z-index:1;width:150px;height:112px;object-fit:contain;mix-blend-mode:multiply;filter:drop-shadow(0 12px 10px rgba(16,45,90,.18))}
.stat-content{display:flex;align-items:center;gap:16px}.stat-icon{width:44px;height:44px;display:grid;place-items:center;border-radius:13px;font-size:23px;flex-shrink:0}.stat-copy{min-width:0}
.stat-copy .stat-number{margin:0 0 3px!important;font-size:31px!important;line-height:1.05}.stat-copy strong{font-size:13px}
.product-card{position:relative}.product-card-menu{position:absolute;right:15px;top:13px;width:32px;height:32px;border:1px solid #d5e2f2;border-radius:9px;background:#fff;color:#31506f;font-size:20px;line-height:1;cursor:pointer}
.product-info{padding-right:24px}.product-actions{align-self:end}
.product-actions .action-button:first-child{background:linear-gradient(110deg,#eaf4ff,#fff);border:1.5px solid #0875ec!important;color:#075fc8!important}
.product-actions .action-button:last-child{background:linear-gradient(110deg,#fff0f1,#fff);border:1.5px solid #dc5361!important;color:#b42332!important}
        .stats-grid{grid-template-columns:repeat(4,minmax(0,1fr));gap:13px;margin-bottom:22px}
        .stat-card{min-height:104px;display:flex;flex-direction:column;justify-content:center;gap:4px;padding:17px 19px!important;border-radius:15px!important;box-shadow:0 3px 12px rgba(20,40,80,.035)}
        .stat-number{font-size:29px!important;line-height:1.1;margin:0 0 4px!important}
        .stat-card strong{font-size:13px}
        .page-heading{font-size:30px!important;letter-spacing:-.7px;color:#101828}
        .page-subtitle{margin:7px 0 0;color:#667085;font-size:14px}
        .post-button{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:12px 17px!important;border-radius:11px!important;box-shadow:0 5px 12px rgba(7,92,229,.15);font-size:14px}
        .search-row{display:grid;grid-template-columns:minmax(0,1fr) 190px;gap:11px;margin:0 0 24px}
        .search-input,.status-select{width:100%;min-width:0;min-height:47px;box-sizing:border-box;padding:12px 14px;border:1px solid #d7deea;border-radius:11px;background:#fff;color:#172033;font-size:14px}
        .search-input:focus,.status-select:focus{outline:none;border-color:#2876e8;box-shadow:0 0 0 3px rgba(7,92,229,.1)}
        .listing-heading{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:0 0 13px}
        .listing-heading h2{margin:0;font-size:20px;letter-spacing:-.35px;color:#172033}
        .listing-count{font-size:12px;color:#667085;font-weight:650}
        .product-list{display:grid;gap:12px}
        .product-card{grid-template-columns:145px minmax(0,1fr) auto;gap:17px;padding:14px;border-radius:16px;box-shadow:0 4px 15px rgba(16,38,75,.035)}
        .product-image-wrap{width:145px!important;height:124px!important;min-width:0;overflow:hidden;border-radius:11px;background:#f4f6fa}
        .product-image{display:block;width:100%;height:100%;object-fit:contain;background:#f4f6fa;border-radius:11px}
        .product-info{min-width:0}
        .product-info h3{margin:9px 0 4px;font-size:17px;line-height:1.3;overflow-wrap:anywhere}
        .product-info>p,.product-info .seller-name,.product-meta{font-size:12px}
        .product-price{margin:8px 0 4px;color:#075ce5;font-size:21px;font-weight:850}
        .product-status{display:inline-flex;align-items:center;padding:5px 9px;border-radius:999px;font-size:10px;font-weight:850;letter-spacing:.35px}
        .product-actions{display:flex;flex-direction:column;gap:8px;min-width:118px}
        .action-button{display:inline-flex;align-items:center;justify-content:center;min-height:39px;padding:9px 11px;border-radius:9px;font-size:12px;font-weight:750;white-space:nowrap}
        .inline-edit-panel{grid-column:1/-1;min-width:0}
        .empty-state{padding:34px 18px;text-align:center;border:1px dashed #cbd5e1;border-radius:15px;background:#fff;color:#667085}
        .empty-state strong{display:block;margin:8px 0 4px;color:#172033;font-size:15px}
        .empty-state p{margin:0;font-size:13px}
        @media(max-width:900px){
          .seller-main{padding:24px 22px 45px}
          .stats-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
          .product-card{grid-template-columns:125px minmax(0,1fr);gap:13px}
          .product-image-wrap{width:125px!important;height:112px!important}
          .product-actions{grid-column:1/-1;display:flex;flex-direction:row;min-width:0}
          .action-button{flex:1}
        }
        @media(max-width:768px){
          .seller-main{width:100%;padding:14px 16px 42px}
          .seller-brandbar{padding:9px 11px;margin-bottom:15px;border-radius:13px}
          .seller-brand{font-size:16px}.seller-brand img{width:34px;height:34px}
          .seller-hero{min-height:108px;padding:14px 15px;margin-bottom:16px;border-radius:14px}
          .seller-hero-copy{max-width:70%}.seller-hero h2{font-size:17px}.seller-hero p{font-size:10px}
          .seller-hero img{width:104px;height:84px;margin-right:-4px}
          .stat-content{gap:10px}.stat-icon{width:34px;height:34px;border-radius:10px;font-size:18px}
          .stat-copy .stat-number{font-size:25px!important}.stat-copy strong{font-size:11px}

          .stats-grid{gap:9px;margin-bottom:18px}
          .stat-card{min-height:84px;padding:13px 14px!important;border-radius:13px!important}
          .stat-number{font-size:25px!important}
          .stat-card strong{font-size:12px}
          .page-heading{font-size:25px!important}
          .page-subtitle{font-size:13px}
          .post-button{min-height:40px;padding:10px 13px!important;font-size:13px}
          .search-row{grid-template-columns:minmax(0,1fr) 145px;gap:8px;margin-bottom:20px}
          .search-input,.status-select{min-height:44px;padding:10px 11px;font-size:12px}
          .listing-heading h2{font-size:18px}
          .product-list{gap:10px}
          .product-card{grid-template-columns:108px minmax(0,1fr);gap:11px;padding:11px;border-radius:14px}
          .product-image-wrap{width:108px!important;height:108px!important}
          .product-info h3{font-size:14px;margin:7px 0 3px}
          .product-info>p,.product-info .seller-name,.product-meta{font-size:11px}
          .product-price{font-size:18px;margin:6px 0 3px}
          .product-status{font-size:9px;padding:4px 8px}
          .product-actions{grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;gap:8px}
          .action-button{width:100%;min-height:38px;padding:8px 5px;font-size:11px}
          .inline-edit-panel{padding:13px!important}
          .edit-fields{grid-template-columns:1fr}
          .listing-count{font-size:11px}
        }
        @media(max-width:380px){
          .seller-main{padding-left:12px;padding-right:12px}
          .search-row{grid-template-columns:minmax(0,1fr) 122px}
          .product-card{grid-template-columns:94px minmax(0,1fr);gap:9px;padding:9px}
          .product-image-wrap{width:94px!important;height:100px!important}
          .product-info h3{font-size:13px}
          .action-button{font-size:10px}
        }
        :global(html[data-theme="dark"]) .seller-brandbar{background:linear-gradient(110deg,#0b1727,#10243d);border-color:#174d82;box-shadow:0 5px 20px rgba(0,0,0,.25)}
        :global(html[data-theme="dark"]) .seller-brand{color:#f4f8ff}
        :global(html[data-theme="dark"]) .seller-brand span span{color:#39a0ff}
        :global(html[data-theme="dark"]) .seller-hero{background:linear-gradient(110deg,#0c2744,#0b1b30 60%,#07111f);border-color:#1266b5}
        :global(html[data-theme="dark"]) .seller-hero h2{color:#f4f8ff}
        :global(html[data-theme="dark"]) .seller-hero p{color:#a9bfd9}
        :global(html[data-theme="dark"]) .seller-hero-kicker{color:#55b4ff}
        :global(html[data-theme="dark"]) .seller-hero img{mix-blend-mode:normal;filter:drop-shadow(0 10px 12px rgba(0,0,0,.4))}
        :global(html[data-theme="dark"]) .product-card-menu{background:#101d30;border-color:#28527c;color:#d8eaff}
        :global(html[data-theme="dark"]) .product-actions .action-button:first-child{background:linear-gradient(110deg,#0d3157,#0b1b2e)!important;border-color:#1685ef!important;color:#8ec5ff!important}
        :global(html[data-theme="dark"]) .product-actions .action-button:last-child{background:linear-gradient(110deg,#35131e,#21121b)!important;border-color:#e34e63!important;color:#ff9aa5!important}
        /* Spacious horizontal product cards: large photo, details beside it, actions below */
        .product-card{grid-template-columns:minmax(0,42%) minmax(0,1fr);grid-template-rows:minmax(180px,auto) auto;align-items:stretch;column-gap:16px;row-gap:12px;padding:14px}
        .product-image-wrap{grid-column:1;grid-row:1;width:100%!important;height:100%!important;min-width:0;min-height:180px;max-width:none;align-self:stretch;box-sizing:border-box;border-radius:13px!important;background:#14243a!important;overflow:hidden}
        .product-image-wrap>.my-product-gallery,.product-image-wrap>.product-image{width:100%;height:100%;min-height:180px}
        .product-info{grid-column:2;grid-row:1;min-width:0;overflow-wrap:anywhere;padding:2px 28px 0 0;align-self:start}
        .product-actions{grid-column:1/-1;grid-row:2;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;min-width:0}
        .product-actions .action-button{width:100%;min-width:0;min-height:46px;justify-content:center}
        .product-card-menu{z-index:2}
        .product-info h3,.product-info p,.product-info .seller-name,.product-price,.product-meta{position:relative;z-index:1;overflow-wrap:anywhere}
        @media(max-width:900px){
          .product-card{grid-template-columns:minmax(0,42%) minmax(0,1fr);grid-template-rows:minmax(175px,auto) auto;align-items:stretch;gap:12px;padding:12px}
          .product-image-wrap{grid-column:1;grid-row:1;width:100%!important;height:100%!important;min-height:175px}
          .product-image-wrap>.my-product-gallery,.product-image-wrap>.product-image{min-height:175px}
          .product-info{grid-column:2;grid-row:1;padding:2px 25px 0 0}
          .product-actions{grid-column:1/-1;grid-row:2;display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
        }
        @media(max-width:768px){
          .product-card{grid-template-columns:minmax(0,43%) minmax(0,1fr);grid-template-rows:minmax(185px,auto) auto;gap:11px;padding:11px}
          .product-image-wrap{grid-column:1;grid-row:1;width:100%!important;height:100%!important;min-height:185px}
          .product-image-wrap>.my-product-gallery,.product-image-wrap>.product-image{min-height:185px}
          .product-info{grid-column:2;grid-row:1;padding:2px 23px 0 0}
          .product-actions{grid-column:1/-1;grid-row:2;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
          .product-info h3{font-size:16px;margin:7px 0 5px}
          .product-info>p,.product-info .seller-name,.product-meta{font-size:12px}
          .product-price{font-size:21px;margin:8px 0 4px}
        }
        @media(max-width:380px){
          .product-card{grid-template-columns:minmax(0,41%) minmax(0,1fr);grid-template-rows:minmax(165px,auto) auto;padding:9px;gap:9px}
          .product-image-wrap{width:100%!important;height:100%!important;min-height:165px}
          .product-image-wrap>.my-product-gallery,.product-image-wrap>.product-image{min-height:165px}
          .product-info{grid-column:2;grid-row:1;padding-right:21px}
          .product-info h3{font-size:14px}
          .product-actions{grid-column:1/-1;grid-row:2;gap:8px}
        }

        /* My Products is intentionally dark-only, independent of the site theme toggle. */
        .my-products-dark{min-height:100vh;background:#07111f!important;color:#e5edf7!important;color-scheme:dark}
        .my-products-dark .seller-sidebar{background:#0b1727!important;border-color:#1c3048!important;color:#e5edf7}
        .my-products-dark .seller-sidebar h2{color:#63b3ff!important}
        .my-products-dark .seller-sidebar a{background:#12243a!important;color:#d8e7f8!important;border:1px solid #203b59}
        .my-products-dark .seller-sidebar a[href="/my-products"]{background:#075ce5!important;color:#fff!important;border-color:#075ce5}
        .my-products-dark .seller-sidebar a[href="/"]{background:#0e2035!important;color:#72baff!important;border-color:#1764a7}
        .my-products-dark .seller-sidebar hr{border-top-color:#243b55!important}
        .my-products-dark .seller-main{background:#07111f!important;color:#e5edf7!important}
        .my-products-dark .page-heading,.my-products-dark .listing-heading h2{color:#f3f7fc!important}
        .my-products-dark .page-subtitle,.my-products-dark .listing-count{color:#9aacc2!important}
        .my-products-dark .stat-card{background:linear-gradient(145deg,#10243a,#0d1b2d)!important;border-color:#233d59!important;box-shadow:0 8px 22px rgba(0,0,0,.2)!important}
        .my-products-dark .stat-icon{background:#1b3049!important;border-color:#34516e!important}
        .my-products-dark .search-input,.my-products-dark .status-select{background:#0d1b2d!important;color:#e5edf7!important;border-color:#29415d!important}
        .my-products-dark .search-input::placeholder{color:#8195ad}
        .my-products-dark .status-select option{background:#0d1b2d;color:#e5edf7}
        .my-products-dark .product-card{background:linear-gradient(145deg,#101f32,#0c1929)!important;border-color:#263e59!important;box-shadow:0 8px 22px rgba(0,0,0,.2)!important;color:#e5edf7}
        .my-products-dark .product-image-wrap{background:#14263b!important}
        .my-products-dark .product-image{background:#14263b!important}
        .my-products-dark .product-info h3{color:#f2f6fc}
        .my-products-dark .product-info p,.my-products-dark .product-meta{color:#a9bad0!important}
        .my-products-dark .seller-name{color:#68b5ff!important}
        .my-products-dark .product-price{color:#75baff!important}
        .my-products-dark .product-card-menu{background:#142943!important;border-color:#34516e!important;color:#e5edf7!important}
        .my-products-dark .empty-state{background:#0e1c2d!important;border-color:#34516e!important;color:#a9bad0!important}
        .my-products-dark .empty-state strong{color:#f2f6fc!important}
        .my-products-dark .inline-edit-panel{background:#10243a!important;border-color:#28639a!important;color:#e5edf7}
        .my-products-dark .inline-edit-panel h3{color:#f2f6fc}
        .my-products-dark .inline-edit-panel input,.my-products-dark .inline-edit-panel textarea{background:#0a1727!important;color:#e5edf7!important;border-color:#34516e!important}
        .my-products-dark .inline-edit-panel input::placeholder,.my-products-dark .inline-edit-panel textarea::placeholder{color:#8297b0}
        .my-products-dark .inline-edit-panel label{color:#dce8f5}
        .my-products-dark .inline-edit-panel button[type="button"]{background:#142943!important;color:#dce8f5!important;border-color:#34516e!important}
        .my-products-dark .mobile-menu-button{background:#075ce5!important;color:#fff!important}
        .my-products-dark .mobile-overlay{background:rgba(0,0,0,.68)!important}
        .my-products-dark [style*="background: rgb(229, 241, 255)"]{background:#102b49!important;color:#8ecaff!important}
        @media(max-width:768px){.my-products-dark .seller-sidebar.mobile-open{background:#0b1727!important}}

        /* Restore the bright, high-contrast metric cards from the approved reference. */
        .my-products-dark .stats-grid .stat-card:nth-child(1){
          background:linear-gradient(135deg,#102e4e,#0d2540)!important;
          border:1.5px solid #2787e8!important;
          box-shadow:0 0 0 1px rgba(39,135,232,.12),0 8px 22px rgba(0,0,0,.22)!important;
        }
        .my-products-dark .stats-grid .stat-card:nth-child(2){
          background:linear-gradient(135deg,#073b30,#092d27)!important;
          border:1.5px solid #20b88d!important;
          box-shadow:0 0 0 1px rgba(32,184,141,.12),0 8px 22px rgba(0,0,0,.22)!important;
        }
        .my-products-dark .stats-grid .stat-card:nth-child(3){
          background:linear-gradient(135deg,#3a3010,#2c250f)!important;
          border:1.5px solid #d6ad32!important;
          box-shadow:0 0 0 1px rgba(214,173,50,.12),0 8px 22px rgba(0,0,0,.22)!important;
        }
        .my-products-dark .stats-grid .stat-card:nth-child(4){
          background:linear-gradient(135deg,#3b1724,#2d1420)!important;
          border:1.5px solid #df5475!important;
          box-shadow:0 0 0 1px rgba(223,84,117,.12),0 8px 22px rgba(0,0,0,.22)!important;
        }
        .my-products-dark .stats-grid .stat-card:nth-child(1) .stat-number,
        .my-products-dark .stats-grid .stat-card:nth-child(1) strong{color:#62adff!important}
        .my-products-dark .stats-grid .stat-card:nth-child(2) .stat-number,
        .my-products-dark .stats-grid .stat-card:nth-child(2) strong{color:#45e0b1!important}
        .my-products-dark .stats-grid .stat-card:nth-child(3) .stat-number,
        .my-products-dark .stats-grid .stat-card:nth-child(3) strong{color:#ffd45b!important}
        .my-products-dark .stats-grid .stat-card:nth-child(4) .stat-number,
        .my-products-dark .stats-grid .stat-card:nth-child(4) strong{color:#ff7898!important}
        .my-products-dark .stats-grid .stat-icon{background:#173653!important;border-color:#3a5b7c!important}
        .my-products-dark .stats-grid .stat-card:nth-child(1) .stat-icon{color:#62adff!important}
        .my-products-dark .stats-grid .stat-card:nth-child(2) .stat-icon{color:#45e0b1!important}
        .my-products-dark .stats-grid .stat-card:nth-child(3) .stat-icon{color:#ffd45b!important}
        .my-products-dark .stats-grid .stat-card:nth-child(4) .stat-icon{color:#ff7898!important}
        .my-products-dark .product-info h3{color:#ffffff!important}
        .my-products-dark .product-info>p,
        .my-products-dark .product-info .product-meta{color:#c1cede!important}
        .my-products-dark .product-info .seller-name{color:#a9ceff!important}
        .my-products-dark .product-price{color:#75baff!important}
        .my-products-dark .listing-count{background:#eaf2ff;color:#50627a!important}
        .my-products-dark .product-status{filter:saturate(1.08)}

        /* GTA-inspired purple / violet / magenta colorway — color-only refresh */
        .my-products-dark.seller-layout{
          background:
            radial-gradient(ellipse at 92% 8%,rgba(236,35,190,.30),transparent 34%),
            radial-gradient(ellipse at 8% 30%,rgba(103,32,224,.32),transparent 42%),
            linear-gradient(145deg,#100525 0%,#1b0640 46%,#26083f 100%)!important;
          color:#f8f2ff!important;
        }
        .my-products-dark .seller-main{
          background:
            radial-gradient(ellipse at 100% 0%,rgba(232,36,188,.22),transparent 34%),
            radial-gradient(ellipse at 0% 48%,rgba(111,38,224,.20),transparent 42%),
            linear-gradient(150deg,#100525 0%,#1b073b 55%,#210932 100%)!important;
          color:#f8f2ff!important;
        }
        .my-products-dark .seller-sidebar,
        .my-products-dark .seller-sidebar.mobile-open{
          background:linear-gradient(160deg,#16072d,#210a3b)!important;
          border-color:rgba(198,91,255,.28)!important;
          color:#f8f2ff!important;
        }
        .my-products-dark .seller-sidebar a{color:#e9d8ff!important}
        .my-products-dark .seller-sidebar a[href="/my-products"],
        .my-products-dark .seller-sidebar a[aria-current="page"]{
          background:linear-gradient(110deg,#6420b5,#a21caf)!important;
          color:#fff!important;
          border-color:#d946ef!important;
        }
        .my-products-dark .page-heading,
        .my-products-dark .listing-heading h2{color:#fff!important}
        .my-products-dark .page-subtitle,
        .my-products-dark .listing-count{color:#d2c1e8!important}
        .my-products-dark .post-button{
          background:linear-gradient(110deg,#8b16e8,#d21db7)!important;
          border:1px solid rgba(255,125,244,.8)!important;
          box-shadow:0 6px 22px rgba(190,35,220,.28)!important;
          color:#fff!important;
        }
        .my-products-dark .stat-card{
          box-shadow:0 7px 24px rgba(0,0,0,.22)!important;
        }
        .my-products-dark .search-input,
        .my-products-dark .status-select{
          background:rgba(30,10,57,.88)!important;
          color:#fff!important;
          border-color:#8b35b9!important;
          box-shadow:inset 0 1px 0 rgba(255,255,255,.04);
        }
        .my-products-dark .search-input::placeholder{color:#bba6d4!important}
        .my-products-dark .status-select option{background:#1b073b;color:#fff}
        .my-products-dark .product-card{
          background:linear-gradient(145deg,rgba(37,13,65,.97),rgba(25,8,47,.98))!important;
          border:1.5px solid rgba(196,72,235,.68)!important;
          box-shadow:0 7px 24px rgba(0,0,0,.24),0 0 12px rgba(184,45,224,.10)!important;
          color:#f8f2ff!important;
        }
        .my-products-dark .product-image-wrap,
        .my-products-dark .product-image{background:#190d2b!important}
        .my-products-dark .product-info h3{color:#fff!important}
        .my-products-dark .product-info>p,
        .my-products-dark .product-info .product-meta{color:#d0c2df!important}
        .my-products-dark .seller-name{color:#e6a2ff!important}
        .my-products-dark .product-price{color:#f08bff!important}
        .my-products-dark .product-card-menu{
          background:#2b1050!important;
          border-color:#8d35bd!important;
          color:#fff!important;
        }
        .my-products-dark .search-input:focus,
        .my-products-dark .status-select:focus{
          outline:2px solid #e34be8!important;
          outline-offset:2px;
        }
        .my-products-dark .product-actions .action-button:first-child{
          background:linear-gradient(110deg,#35105e,#24103e)!important;
          border-color:#a33be2!important;
          color:#e9b4ff!important;
        }
        .my-products-dark .product-actions .action-button:last-child{
          background:linear-gradient(110deg,#42102f,#2c1029)!important;
          border-color:#e34d91!important;
          color:#ff9bc6!important;
        }
        .my-products-dark .empty-state,
        .my-products-dark .inline-edit-panel{
          background:rgba(35,12,61,.96)!important;
          border-color:#8840b8!important;
          color:#e9dcf7!important;
        }
        .my-products-dark .inline-edit-panel h3{color:#fff!important}
        .my-products-dark .inline-edit-panel input,
        .my-products-dark .inline-edit-panel textarea{
          background:#18092e!important;
          border-color:#7840a4!important;
          color:#fff!important;
        }
        .my-products-dark .mobile-menu-button{
          background:linear-gradient(110deg,#8b16e8,#d21db7)!important;
          border:1px solid rgba(255,125,244,.8)!important;
          box-shadow:0 5px 18px rgba(190,35,220,.24)!important;
          color:#fff!important;
        }
        .my-products-dark .mobile-overlay{background:rgba(10,2,22,.78)!important}
        .seller-header-row{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:15px!important;flex-wrap:wrap!important;width:100%;margin-bottom:18px}
        .seller-header-actions{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;align-items:stretch!important;gap:10px!important;flex:0 1 440px!important;min-width:0!important}
        .seller-header-actions .post-button,.seller-header-actions .share-stock-button{width:100%!important;min-width:0!important;min-height:52px!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:9px!important;padding:11px 12px!important;border-radius:13px!important;font-size:14px!important;font-weight:800!important;line-height:1.2!important;white-space:normal!important;text-align:center!important;box-sizing:border-box!important;text-decoration:none!important}
        .my-products-dark .seller-header-actions .post-button{background:linear-gradient(110deg,#087cf0,#064de5)!important;border:1.5px solid #2994ff!important;color:#fff!important;box-shadow:0 5px 16px rgba(0,103,255,.22)!important}
        .my-products-dark .seller-header-actions .share-stock-button{background:linear-gradient(110deg,#5b16c8,#8b12d9)!important;border:1.5px solid #d58aff!important;color:#fff!important;box-shadow:0 5px 16px rgba(155,40,220,.2)!important;cursor:pointer}
        .my-products-dark .seller-header-actions .share-stock-button:focus-visible{outline:2px solid #fff;outline-offset:3px}
        @media(max-width:768px){.seller-header-row{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:14px!important}.seller-header-actions{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;width:100%!important;max-width:none!important;flex:1 1 auto!important;gap:9px!important}.seller-header-actions .post-button,.seller-header-actions .share-stock-button{min-height:58px!important;padding:10px 8px!important;font-size:clamp(12px,3.3vw,14px)!important}}
        /* Keep the two primary actions side by side on narrow phones too. */
        @media(max-width:380px){.seller-header-actions{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important}.seller-header-actions .post-button,.seller-header-actions .share-stock-button{min-height:48px!important;padding:9px 5px!important;font-size:12px!important;white-space:normal!important}}


        /* Clean White + Navy + Royal Blue theme for My Products */
        .my-products-light.seller-layout{background:#f4f8fd!important;color:#13233d!important;color-scheme:light}
        .my-products-light .seller-main{background:#f4f8fd!important;color:#13233d!important}
        .my-products-light .seller-sidebar{background:#fff!important;border-color:#dce6f2!important;color:#13233d!important}
        .my-products-light .seller-sidebar h2{color:#075ce5!important}
        .my-products-light .seller-sidebar a{background:#f7faff!important;color:#193451!important;border-color:#dce6f2!important}
        .my-products-light .seller-sidebar a[href="/my-products"]{background:#075ce5!important;color:#fff!important;border-color:#075ce5!important}
        .my-products-light .seller-sidebar a[href="/"]{background:#eef5ff!important;color:#075ce5!important;border-color:#b9d2f4!important}
        .my-products-light .page-heading,.my-products-light .listing-heading h2{color:#10233e!important}
        .my-products-light .page-subtitle,.my-products-light .listing-count{color:#62748b!important}
        .my-products-light .seller-brandbar{background:linear-gradient(110deg,#fff,#edf5ff)!important;border-color:#d7e5f6!important}
        .my-products-light .seller-brand{color:#10233e!important}
        .my-products-light .seller-brand span span{color:#0875ec!important}
        .my-products-light .seller-hero{background:linear-gradient(110deg,#eaf4ff,#dcecff 55%,#c8e2ff)!important;border-color:#b9d8ff!important}
        .my-products-light .seller-hero h2{color:#102b50!important}
        .my-products-light .seller-hero p{color:#526b89!important}
        .my-products-light .stat-card{box-shadow:0 4px 14px rgba(16,42,80,.06)!important}
        .my-products-light .search-input,.my-products-light .status-select{background:#fff!important;color:#172b45!important;border-color:#cad8e9!important}
        .my-products-light .search-input::placeholder{color:#7b8ba0!important}
        .my-products-light .product-card{background:#fff!important;border:1px solid #dce6f2!important;box-shadow:0 5px 18px rgba(16,42,80,.07)!important;color:#172b45!important}
        .my-products-light .product-image-wrap,.my-products-light .product-image{background:#eef3f9!important}
        .my-products-light .product-info h3{color:#10233e!important}
        .my-products-light .product-info>p,.my-products-light .product-info .product-meta{color:#5d6d82!important}
        .my-products-light .seller-name{color:#1764b5!important}
        .my-products-light .product-price{color:#d3212d!important}
        .my-products-light .product-card-menu{background:#fff!important;border-color:#d3dfed!important;color:#17375d!important;box-shadow:0 2px 7px rgba(16,42,80,.08)}
        .my-products-light .post-button{background:linear-gradient(110deg,#087cf0,#064de5)!important;color:#fff!important}
        .my-products-light .share-stock-button{background:linear-gradient(110deg,#0e2444,#07172d)!important;border:1px solid #183b68!important;color:#fff!important}
        .my-products-light .product-actions .edit-product-action{background:linear-gradient(110deg,#087cf0,#075ce5)!important;border:1px solid #075ce5!important;color:#fff!important}
        .my-products-light .product-actions .manage-product-action{background:#fff!important;border:1px solid #b9cbe0!important;color:#17375d!important}
        .my-products-light .inline-edit-panel{background:#f7faff!important;border-color:#b9d2f4!important;color:#172b45!important}
        .my-products-light .inline-edit-panel h3{color:#10233e!important}
        .my-products-light .inline-edit-panel input,.my-products-light .inline-edit-panel textarea{background:#fff!important;color:#172b45!important;border-color:#cad8e9!important}
        .my-products-light .empty-state{background:#fff!important;border-color:#cad8e9!important;color:#62748b!important}
        .my-products-light .empty-state strong{color:#10233e!important}
        .my-products-light .mobile-menu-button{background:#075ce5!important;color:#fff!important}
        .product-manage-menu{position:absolute;right:12px;top:52px;z-index:20;width:min(330px,calc(100% - 24px));padding:8px;border:1px solid #d7e3f1;border-radius:15px;background:#fff;box-shadow:0 16px 42px rgba(16,42,80,.18);display:grid;gap:5px}
        .manage-menu-item{display:flex;align-items:center;gap:12px;width:100%;padding:11px 12px;border:0;border-radius:10px;background:#fff;color:#172b45;text-align:left;text-decoration:none;font:inherit;cursor:pointer;box-sizing:border-box}
        .manage-menu-item:hover{background:#f0f6ff}
        .manage-menu-item>span:first-child{display:grid;place-items:center;flex:0 0 34px;width:34px;height:34px;border-radius:9px;background:#eaf3ff;color:#075ce5;font-size:18px;font-weight:800}
        .manage-menu-item strong{display:block;font-size:13px;line-height:1.3}
        .manage-menu-item small{display:block;margin-top:2px;color:#687a90;font-size:11px;line-height:1.35}
        .manage-menu-disabled{opacity:.58;cursor:not-allowed}
        .manage-menu-disabled:hover{background:#fff}
        .manage-type-editor{display:grid;gap:9px;padding:12px;border:1px solid #c9dcf4;border-radius:11px;background:#f5f9ff}
        .manage-type-editor label{display:grid;gap:5px;color:#203a59;font-size:12px;font-weight:750}
        .manage-type-editor select,.manage-type-editor input{width:100%;min-height:38px;padding:8px 10px;border:1px solid #c6d5e7;border-radius:8px;background:#fff;color:#172b45;box-sizing:border-box}
        .manage-type-save{min-height:38px;border:0;border-radius:8px;background:#075ce5;color:#fff;font-weight:800;cursor:pointer}
        .manage-type-save:disabled{opacity:.6;cursor:wait}
        .manage-type-editor p{margin:0;color:#687a90;font-size:11px;line-height:1.45}
        .manage-delete-item{background:#fff7f7;color:#b42318}
        .manage-delete-item>span:first-child{background:#fee9e7;color:#b42318}
        .manage-delete-item:hover{background:#ffeded}
        @media(max-width:768px){.product-manage-menu{right:8px;top:48px;width:min(310px,calc(100% - 16px))}}


        .my-products-light .seller-brand-mark{display:grid;place-items:center;width:42px;height:42px;border-radius:11px;background:#071a34;color:#fff;font-size:13px;font-weight:900;letter-spacing:-.5px;box-shadow:inset 0 0 0 1px #214c7e}
        .my-products-light .seller-dashboard-link{display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:8px 13px;border:1px solid #c7d8ec;border-radius:10px;background:#fff;color:#164a83;text-decoration:none;font-size:12px;font-weight:800;white-space:nowrap}
        .my-products-light .product-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
        .my-products-light .product-card{display:flex;flex-direction:column;align-items:stretch;gap:10px;min-width:0;padding:12px}
        .my-products-light .product-image-wrap{width:100%!important;height:170px!important;min-height:170px!important;max-width:none!important}
        .my-products-light .product-image-wrap>.my-product-gallery,.my-products-light .product-image-wrap>.product-image{width:100%;height:100%;min-height:0!important}
        .my-products-light .product-info{padding:0 24px 0 0;min-width:0}
        .my-products-light .product-info h3{font-size:15px;line-height:1.3}
        .my-products-light .product-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;min-width:0}
        .my-products-light .product-actions .action-button{min-width:0;min-height:40px;padding:8px 5px;font-size:11px}
        @media(max-width:640px){
          .my-products-light .seller-main{padding:12px 12px 36px}
          .my-products-light .seller-brandbar{padding:8px 10px;margin-bottom:13px}
          .my-products-light .seller-brand{font-size:14px;gap:8px}
          .my-products-light .seller-brand-mark{width:34px;height:34px;font-size:11px}
          .my-products-light .seller-dashboard-link{min-height:36px;padding:7px 9px;font-size:10px}
          .my-products-light .product-list{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
          .my-products-light .product-card{padding:8px;gap:8px;border-radius:12px}
          .my-products-light .product-image-wrap{height:120px!important;min-height:120px!important;border-radius:9px!important}
          .my-products-light .product-info{padding-right:18px}
          .my-products-light .product-info h3{font-size:12px;margin:6px 0 3px}
          .my-products-light .product-info>p,.my-products-light .product-info .product-meta{font-size:10px}
          .my-products-light .product-price{font-size:17px;margin:5px 0 3px}
          .my-products-light .product-status{font-size:8px;padding:4px 6px}
          .my-products-light .product-actions{grid-template-columns:1fr;gap:6px}
          .my-products-light .product-actions .action-button{min-height:34px;font-size:10px}
          .my-products-light .product-card-menu{right:8px;top:8px;width:27px;height:27px;font-size:18px}
        }
        @media(max-width:350px){
          .my-products-light .product-list{grid-template-columns:1fr}
          .my-products-light .product-image-wrap{height:155px!important;min-height:155px!important}
          .my-products-light .product-actions{grid-template-columns:repeat(2,minmax(0,1fr))}
        }

        /* Final responsive rebuild: one clear listing column on phones and a true edit dialog. */
        .my-products-light .product-list{
          grid-template-columns:repeat(2,minmax(0,1fr))!important;
          align-items:stretch;
          gap:18px!important;
        }
        .my-products-light .product-card{
          display:flex!important;
          flex-direction:column!important;
          align-items:stretch!important;
          min-width:0!important;
          padding:14px!important;
          gap:12px!important;
          border-radius:16px!important;
        }
        .my-products-light .product-image-wrap{
          width:100%!important;
          height:clamp(170px,19vw,240px)!important;
          min-height:0!important;
          border-radius:12px!important;
        }
        .my-products-light .product-info{
          padding:0 30px 0 0!important;
          min-width:0!important;
        }
        .my-products-light .product-info h3{
          font-size:16px!important;
          line-height:1.35!important;
          overflow-wrap:anywhere;
        }
        .my-products-light .product-info>p,
        .my-products-light .product-info .product-meta{
          font-size:13px!important;
          line-height:1.45!important;
        }
        .my-products-light .product-price{font-size:22px!important}
        .my-products-light .product-actions{
          display:grid!important;
          grid-template-columns:repeat(2,minmax(0,1fr))!important;
          gap:9px!important;
          min-width:0!important;
        }
        .my-products-light .product-actions .action-button{
          width:100%!important;
          min-width:0!important;
          min-height:42px!important;
          font-size:12px!important;
          border-radius:10px!important;
        }
        .my-products-light .inline-edit-panel{
          position:fixed!important;
          inset:auto!important;
          left:50%!important;
          top:50%!important;
          transform:translate(-50%,-50%)!important;
          z-index:3000!important;
          width:min(760px,calc(100vw - 32px))!important;
          max-width:calc(100vw - 32px)!important;
          max-height:calc(100dvh - 32px)!important;
          overflow-y:auto!important;
          overscroll-behavior:contain;
          margin:0!important;
          padding:22px!important;
          border:1px solid #c7d9ef!important;
          border-radius:18px!important;
          background:#fff!important;
          box-shadow:0 24px 80px rgba(8,24,48,.32)!important;
          box-sizing:border-box!important;
        }
        .my-products-light .inline-edit-panel::before{
          content:"";
          position:fixed;
          inset:-100vh -100vw;
          z-index:-1;
          background:rgba(10,24,44,.58);
          pointer-events:none;
        }
        .my-products-light .inline-edit-panel form{width:100%;min-width:0}
        .my-products-light .inline-edit-panel .edit-fields{
          display:grid!important;
          grid-template-columns:repeat(2,minmax(0,1fr))!important;
          gap:14px!important;
        }
        .my-products-light .inline-edit-panel label{min-width:0}
        .my-products-light .inline-edit-panel input,
        .my-products-light .inline-edit-panel textarea{
          width:100%!important;
          max-width:100%!important;
          min-width:0!important;
        }
        .my-products-light .product-manage-menu{
          max-height:min(70vh,520px);
          overflow-y:auto;
        }
        @media(max-width:768px){
          .my-products-light .seller-main{padding:14px 16px 40px!important}
          .my-products-light .product-list{
            grid-template-columns:minmax(0,1fr)!important;
            gap:12px!important;
          }
          .my-products-light .product-card{
            display:grid!important;
            grid-template-columns:minmax(112px,34%) minmax(0,1fr)!important;
            grid-template-rows:auto auto!important;
            align-items:start!important;
            gap:12px!important;
            padding:12px!important;
          }
          .my-products-light .product-image-wrap{
            grid-column:1!important;
            grid-row:1!important;
            height:160px!important;
            min-height:160px!important;
          }
          .my-products-light .product-info{
            grid-column:2!important;
            grid-row:1!important;
            padding:2px 22px 0 0!important;
          }
          .my-products-light .product-info h3{font-size:15px!important}
          .my-products-light .product-info>p,
          .my-products-light .product-info .product-meta{font-size:12px!important}
          .my-products-light .product-price{font-size:20px!important}
          .my-products-light .product-actions{
            grid-column:1/-1!important;
            grid-row:2!important;
            grid-template-columns:repeat(2,minmax(0,1fr))!important;
          }
          .my-products-light .product-actions .action-button{font-size:12px!important;min-height:42px!important}
          .my-products-light .inline-edit-panel{
            width:calc(100vw - 24px)!important;
            max-width:calc(100vw - 24px)!important;
            max-height:calc(100dvh - 24px)!important;
            padding:16px!important;
            border-radius:15px!important;
          }
          .my-products-light .inline-edit-panel .edit-fields{
            grid-template-columns:minmax(0,1fr)!important;
            gap:12px!important;
          }
        }
        @media(max-width:390px){
          .my-products-light .seller-main{padding-left:12px!important;padding-right:12px!important}
          .my-products-light .product-card{
            grid-template-columns:minmax(96px,32%) minmax(0,1fr)!important;
            gap:9px!important;
            padding:10px!important;
          }
          .my-products-light .product-image-wrap{height:142px!important;min-height:142px!important}
          .my-products-light .product-info h3{font-size:14px!important}
          .my-products-light .product-info>p,
          .my-products-light .product-info .product-meta{font-size:11px!important}
          .my-products-light .product-actions .action-button{font-size:11px!important}
        }


      `}</style>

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
          <Link className="seller-dashboard-link" href="/dashboard">▦ Seller Dashboard</Link>
        </div>
        <button
          className="mobile-menu-button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open navigation menu"
        >
          ☰ Menu
        </button>

        <div className="seller-header-row">
          <div>
            <h1 className="page-heading" style={{ fontSize: "32px", margin: 0 }}>
              ◇ My Products
            </h1>
            <p className="page-subtitle">
              Manage and track your shoe listings.
            </p>
          </div>

          <div className="seller-header-actions">
            <Link
              className="post-button"
              href="/seller"
              style={{
                background: "#075CE5",
                color: "white",
                padding: "15px 22px",
                borderRadius: "10px",
                textDecoration: "none",
                fontWeight: "bold"
              }}
            >
              ＋ Post a Product
            </Link>
            <Link
              className="share-stock-button"
              href="/share-store"
              aria-label="Open Share Your Available Stock tools"
              style={{background:"linear-gradient(110deg,#5b16c8,#8b12d9)",border:"1.5px solid #d58aff",color:"#fff",boxShadow:"0 5px 16px rgba(155,40,220,.2)",borderRadius:"13px",padding:"11px 12px",minHeight:"52px",display:"inline-flex",alignItems:"center",justifyContent:"center",gap:"9px",fontSize:"14px",fontWeight:800,lineHeight:1.2,textDecoration:"none",boxSizing:"border-box",width:"100%",minWidth:0,whiteSpace:"normal",textAlign:"center"}}
            >
              <span aria-hidden="true">♧</span> Share Available Stock
            </Link>
          </div>
        </div>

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

        <div className="listing-heading">
          <h2>Your Listings</h2>
          <span className="listing-count">{filteredProducts.length} shown</span>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="empty-state">
            <div style={{fontSize:30}}>👟</div>
            <strong>No matching products</strong>
            <p>Try another search or change the status filter.</p>
          </div>
        ) : (
          <div className="product-list">
            {filteredProducts.map(product => (
              <article className="product-card" key={product.id}>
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
                  {product.product_images && product.product_images.length > 0 ? (
                    <div className={`my-product-gallery my-product-gallery--${Math.min(product.product_images.length, 4)}-photos`}>
                      {[...product.product_images].sort((a,b) => a.sort_order - b.sort_order).slice(0,4).map((photo,index) => (
                        <img key={photo.image_url} className="product-image" src={photo.image_url} alt={`${product.title} photo ${index + 1}`} />
                      ))}
                      {product.product_images.length > 4 && <span className="my-product-gallery-more">+{product.product_images.length - 4}</span>}
                    </div>
                  ) : product.image_url ? (
                    <img className="product-image" src={product.image_url} alt={product.title} />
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
                  <p style={{ color: "#64748B" }}>{product.brand}</p>
                  <p className="product-meta">Listing Type: {product.listing_type === "pre_order" ? "PRE-ORDER" : "ON HAND"}</p>
                  {product.listing_type === "pre_order" && <p className="product-meta">Estimated Arrival: {product.estimated_arrival ? new Date(product.estimated_arrival + "T00:00:00").toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" }) : "Not provided"}</p>}

                  <p className="seller-name">
                    Seller: {product.seller_name || "Seller"}
                  </p>

                  <div className="product-price">
                    ₱{Number(product.price).toLocaleString("en-PH")}
                  </div>

                  <div className="product-meta">Size: {product.size || "Not specified"}</div>
                </div>

                <div className="product-actions">
                  <button
                    className="action-button edit-product-action"
                    onClick={() => editing?.id === product.id ? setEditing(null) : openProductEditor(product)}
                    type="button"
                  >
                    {editing?.id === product.id ? "✕ Close Editor" : "✎ Edit"}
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
                      gridColumn: "1 / -1",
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
                          ["Category", "category"],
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
                      <label style={{display:"block",fontWeight:700,fontSize:"13px",marginTop:"13px"}}>
                        Description
                        <textarea value={editing.description || ""} onChange={e=>setEditing({...editing,description:e.target.value})} rows={4} style={{display:"block",width:"100%",padding:"12px",marginTop:"6px",border:"1px solid #CBD5E1",borderRadius:"8px",boxSizing:"border-box",fontSize:"14px",resize:"vertical"}} />
                      </label>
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
