

"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { FormEvent } from "react"
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type SellerProfile = {
  display_name: string | null; location: string | null; bio: string | null; messenger_url: string | null; avatar_url: string | null; cover_image_url: string | null; contact_phone: string | null; video_call_open: boolean | null; vouch_verification_open: boolean | null;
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
  product_images?: { image_url: string; sort_order: number; storage_path?: string | null }[];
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

function compareShoeSizes(a: string, b: string) {
  const numberA = Number.parseFloat(a);
  const numberB = Number.parseFloat(b);
  const isNumberA = Number.isFinite(numberA);
  const isNumberB = Number.isFinite(numberB);
  if (isNumberA && isNumberB && numberA !== numberB) return numberA - numberB;
  if (isNumberA !== isNumberB) return isNumberA ? -1 : 1;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

function getSizeGroups(raw: string | null | undefined) {
  if (!raw?.trim()) return [{ label: "Sizes", values: ["Not specified"] }];
  const groups = raw.split("|").map(part => {
    const splitAt = part.indexOf(":");
    const values = (splitAt < 0 ? part : part.slice(splitAt + 1)).split(",").map(v => v.trim()).filter(Boolean).sort(compareShoeSizes);
    if (splitAt < 0) return { label: "Sizes", values };
    return {
      label: part.slice(0, splitAt).trim().replace(/^US\\s*/i, ""),
      values
    };
  }).filter(group => group.values.length);
  return groups.length ? groups : [{ label: "Sizes", values: [raw] }];
}

function getEditableSizeGroup(raw: string | null | undefined, groupName: "Men" | "Women") {
  const group = getSizeGroups(raw).find(item => item.label.toLowerCase() === groupName.toLowerCase());
  return group?.values.join(", ") || "";
}

function updateEditableSizeGroup(raw: string | null | undefined, groupName: "Men" | "Women", value: string) {
  const parts = (raw || "").split("|").map(part => part.trim()).filter(Boolean);
  const matcher = new RegExp("^(?:US\\s*)?" + groupName + "\\s*:", "i");
  const index = parts.findIndex(part => matcher.test(part));
  if (index >= 0) {
    const prefix = parts[index].slice(0, parts[index].indexOf(":") + 1);
    parts[index] = value.trim() ? prefix + " " + value.trim() : "";
  } else if (value.trim()) {
    parts.push("US " + groupName + ": " + value.trim());
  }
  return parts.filter(Boolean).join(" | ");
}

export default function MyProducts() {
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [sellerId, setSellerId] = useState("");
  const [sellerProfile, setSellerProfile] = useState<SellerProfile | null>(null);
  const [coverBusy, setCoverBusy] = useState(false);
  const [copyNotice, setCopyNotice] = useState("");
  const [sellerReminderOpen, setSellerReminderOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [manageOpenId, setManageOpenId] = useState<string | null>(null);
  const [productToolsProduct, setProductToolsProduct] = useState<Product | null>(null);
  const [productToolsTab, setProductToolsTab] = useState<"image" | "text">("image");
  const [productTextCopied, setProductTextCopied] = useState(false);
  const [productCaptionDraft, setProductCaptionDraft] = useState("");
  const [editingProductCaption, setEditingProductCaption] = useState(false);
  const [productImageDownloading, setProductImageDownloading] = useState(false);
  const [typeEditorId, setTypeEditorId] = useState<string | null>(null);
  const [typeDraft, setTypeDraft] = useState<"on_hand" | "pre_order">("on_hand");
  const [etaDraft, setEtaDraft] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [photoEditorProduct, setPhotoEditorProduct] = useState<Product | null>(null);
  const [photoDraft, setPhotoDraft] = useState<{ image_url: string; storage_path: string | null; file?: File }[]>([]);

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
    const { data: profile } = await supabase.from("profiles").select("display_name,location,bio,messenger_url,avatar_url,cover_image_url,contact_phone,video_call_open,vouch_verification_open").eq("id", user.id).maybeSingle();
    setSellerProfile((profile || null) as SellerProfile | null);

    const { data, error } = await supabase
      .from("products")
      .select("*, product_images(image_url, sort_order, storage_path)")
      .eq("seller_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
    } else {
      setProducts((data || []) as Product[]);
    }

    setLoading(false);
  }, [router]);

  async function uploadSellerCover(file: File) {
    if (!supabase || !sellerId || coverBusy) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setMessage("Choose a JPG, PNG, or WEBP cover photo up to 5MB.");
      return;
    }
    setCoverBusy(true);
    setMessage("");
    try {
      const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = `${sellerId}/cover-${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("seller-avatars").upload(path, file, {
        upsert: true, contentType: file.type, cacheControl: "3600"
      });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("seller-avatars").getPublicUrl(path);
      const { error: profileError } = await supabase.from("profiles")
        .update({ cover_image_url: data.publicUrl }).eq("id", sellerId);
      if (profileError) throw profileError;
      setSellerProfile(current => current ? { ...current, cover_image_url: data.publicUrl } : current);
      setMessage("Seller cover photo updated successfully.");
    } catch (uploadError) {
      setMessage(uploadError instanceof Error ? uploadError.message : "Unable to update the cover photo. Please try again.");
    } finally {
      setCoverBusy(false);
    }
  }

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

  function openPhotoEditor(product: Product) {
    const existing = [...(product.product_images || [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map(image => ({ image_url: image.image_url, storage_path: image.storage_path || null }));
    if (!existing.length && product.image_url) existing.push({ image_url: product.image_url, storage_path: null });
    setPhotoEditorProduct(product);
    setPhotoDraft(existing);
    setManageOpenId(null);
    setTypeEditorId(null);
  }

  function removePhotoDraft(index: number) {
    setPhotoDraft(current => current.filter((_, i) => i !== index));
  }

  function addPhotoFiles(files: FileList | null) {
    if (!files) return;
    const accepted = Array.from(files).filter(file =>
      ["image/jpeg", "image/png", "image/webp"].includes(file.type) && file.size <= 5 * 1024 * 1024
    );
    if (accepted.length !== files.length) setMessage("Only JPG, PNG, or WEBP photos up to 5MB each are allowed.");
    setPhotoDraft(current => [
      ...current,
      ...accepted.map(file => ({ image_url: URL.createObjectURL(file), storage_path: null, file }))
    ]);
  }

  async function saveProductPhotos() {
    if (!supabase || !photoEditorProduct || photoEditorProduct.seller_id !== sellerId || actionBusy) return;
    setActionBusy(true);
    setMessage("");
    const product = photoEditorProduct;
    const original = [...(product.product_images || [])];
    const retainedPaths = new Set(photoDraft.map(photo => photo.storage_path).filter(Boolean));
    const removed = original.filter(photo => photo.storage_path && !retainedPaths.has(photo.storage_path));
    if (removed.length) {
      const { error: rowError } = await supabase.from("product_images").delete()
        .eq("product_id", product.id).eq("seller_id", sellerId)
        .in("storage_path", removed.map(photo => photo.storage_path as string));
      if (rowError) {
        setActionBusy(false);
        setMessage("Unable to remove selected photos: " + rowError.message);
        return;
      }
      const { error: storageError } = await supabase.storage.from("product-images")
        .remove(removed.map(photo => photo.storage_path as string));
      if (storageError) {
        setActionBusy(false);
        setMessage("Photo records were updated, but some stored files could not be removed: " + storageError.message);
        return;
      }
    }

    const newRows: { image_url: string; storage_path: string; sort_order: number }[] = [];
    for (const [index, photo] of photoDraft.entries()) {
      if (!photo.file) continue;
      const extension = photo.file.type === "image/png" ? "png" : photo.file.type === "image/webp" ? "webp" : "jpg";
      const storagePath = `${sellerId}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("product-images")
        .upload(storagePath, photo.file, { upsert: false, contentType: photo.file.type });
      if (uploadError) {
        setActionBusy(false);
        setMessage("Photo upload failed: " + uploadError.message);
        return;
      }
      const { data } = supabase.storage.from("product-images").getPublicUrl(storagePath);
      newRows.push({ image_url: data.publicUrl, storage_path: storagePath, sort_order: index });
    }
    if (newRows.length) {
      const { error: insertError } = await supabase.from("product_images").insert(
        newRows.map(row => ({ product_id: product.id, seller_id: sellerId, ...row }))
      );
      if (insertError) {
        await supabase.storage.from("product-images").remove(newRows.map(row => row.storage_path));
        setActionBusy(false);
        setMessage("Unable to save uploaded photos: " + insertError.message);
        return;
      }
    }
    const firstPhoto = photoDraft[0];
    const firstUrl = firstPhoto?.file
      ? newRows.find(row => row.sort_order === photoDraft.indexOf(firstPhoto))?.image_url || null
      : firstPhoto?.image_url || null;
    const { error: productError } = await supabase.from("products").update({ image_url: firstUrl }).eq("id", product.id).eq("seller_id", sellerId);
    if (productError) {
      setActionBusy(false);
      setMessage("Photos were uploaded, but the cover image could not be updated: " + productError.message);
      return;
    }
    setProducts(current => current.map(item => item.id === product.id
      ? { ...item, image_url: firstUrl, product_images: [
          ...photoDraft.filter(photo => !photo.file).map((photo, index) => ({ image_url: photo.image_url, storage_path: photo.storage_path || undefined, sort_order: index })),
          ...newRows
        ] }
      : item));
    setPhotoEditorProduct(null);
    setPhotoDraft([]);
    setActionBusy(false);
    setMessage("Product photos updated successfully.");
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

  function buildProductCaption(product: Product) {
    const sizeLines = getSizeGroups(product.size).map(group => {
      const normalizedLabel = group.label.toLowerCase().replace(/[^a-z]/g, "");
      const label = normalizedLabel.includes("women") ? "Women's" : normalizedLabel.includes("men") ? "Men's" : group.label;
      return group.values.length ? `${label}: ${group.values.join(" | ")}` : "";
    }).filter(Boolean);
    return [
      `🔥 ${product.title}`,
      "",
      `💰 Price: ₱${Number(product.price).toLocaleString("en-PH")}`,
      product.srp_price ? `🏷️ SRP: ₱${Number(product.srp_price).toLocaleString("en-PH")}` : "",
      sellerProfile?.location?.trim() ? `📍 Location: ${sellerProfile.location.trim()}` : "",
      "",
      "📏 SIZE AVAILABLE",
      ...sizeLines,
      "",
      product.listing_type === "pre_order" ? "📦 PRE-ORDER" : "✅ ON-HAND",
      product.listing_type === "pre_order" && product.estimated_arrival ? `Estimated Arrival: ${new Date(product.estimated_arrival + "T00:00:00").toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" })}` : ""
    ].filter((line, index, arr) => line !== "" || (index > 0 && arr[index - 1] !== "")).join("\n");
  }

  async function downloadGeneratedProductImage() {
    if (!productToolsProduct || productImageDownloading) return;
    setProductImageDownloading(true);
    try {
      const W = 1024, H = 1536;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas is unavailable");

      const rounded = (x:number,y:number,w:number,h:number,r:number) => {
        ctx.beginPath(); ctx.roundRect(x,y,w,h,r);
      };
      const drawTextFit = (text:string,x:number,y:number,maxWidth:number,startSize:number,minSize:number,color:string,weight="900",style="italic") => {
        let size=startSize;
        ctx.textAlign="center";
        while(size>minSize){ctx.font=style+" "+weight+" "+size+"px Arial";if(ctx.measureText(text).width<=maxWidth)break;size-=2;}
        ctx.fillStyle=color;ctx.fillText(text,x,y);
      };

      const bg=ctx.createLinearGradient(0,0,W,H);
      bg.addColorStop(0,"#ffffff");bg.addColorStop(.55,"#fbfaff");bg.addColorStop(1,"#f1eff8");
      ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);

      // Purple neon frame and diagonal corner accents.
      ctx.save();ctx.shadowColor="#c000ff";ctx.shadowBlur=24;ctx.strokeStyle="#a100ff";ctx.lineWidth=10;
      rounded(16,16,992,1504,42);ctx.stroke();ctx.restore();
      ctx.strokeStyle="#6b21a8";ctx.lineWidth=3;rounded(26,26,972,1484,34);ctx.stroke();      const drawPoly=(points:number[][],fill:string|CanvasGradient|CanvasPattern)=>{ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);points.slice(1).forEach(p=>ctx.lineTo(p[0],p[1]));ctx.closePath();ctx.fillStyle=fill;ctx.fill();};
      drawPoly([[20,20],[260,20],[20,280]],"#140b22");
      drawPoly([[20,20],[310,20],[20,330]],"#6d00c9");
      drawPoly([[20,20],[230,20],[20,230]],"#a900ff");
      drawPoly([[20,20],[160,20],[20,170]],"#080811");

      // Subtle diagonal texture.
      ctx.save();ctx.globalAlpha=.08;ctx.strokeStyle="#7c3aed";ctx.lineWidth=2;
      for(let x=-500;x<1400;x+=36){ctx.beginPath();ctx.moveTo(x,300);ctx.lineTo(x+500,0);ctx.stroke();}
      ctx.restore();

      const title=(productToolsProduct.title||"").trim();
      const words=title.split(/\\s+/);
      const mainTitle=words.slice(0,Math.min(2,words.length)).join(" ");
      const subTitle=words.slice(Math.min(2,words.length)).join(" ");
      drawTextFit(mainTitle,512,132,900,104,48,"#080810","900","italic");
      if(subTitle){
        const band=ctx.createLinearGradient(220,0,850,0);band.addColorStop(0,"#4d00a8");band.addColorStop(.55,"#8a00e8");band.addColorStop(1,"#4d00a8");
        drawPoly([[205,158],[810,158],[770,262],[150,262]],band);
        drawTextFit(subTitle,480,230,590,66,34,"#ffffff","900","italic");
        drawPoly([[820,158],[842,158],[785,262],[763,262]],"#7800d5");
        drawPoly([[850,158],[872,158],[815,262],[793,262]],"#7800d5");
      }

      // Original seller-uploaded product photo, drawn without AI alteration or retouching.
      const imageUrl=(productToolsProduct.product_images&&productToolsProduct.product_images.length
        ? [...productToolsProduct.product_images].sort((a,b)=>a.sort_order-b.sort_order)[0]?.image_url
        : productToolsProduct.image_url)||productToolsProduct.image_url;
      if(imageUrl){
        const image=new Image();image.crossOrigin="anonymous";image.src=imageUrl;
        await new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(new Error("Hindi ma-load ang original product photo. Hindi ito papalitan ng ibang larawan."));});
        ctx.save();rounded(82,292,860,470,42);ctx.clip();
        ctx.fillStyle="#fff";ctx.fillRect(82,292,860,470);
        const scale=Math.min(820/image.naturalWidth,430/image.naturalHeight);
        const iw=image.naturalWidth*scale,ih=image.naturalHeight*scale;
        ctx.drawImage(image,512-iw/2,527-ih/2,iw,ih);
        ctx.restore();
        ctx.save();ctx.shadowColor="#7c00d8";ctx.shadowBlur=18;ctx.strokeStyle="#8a00d8";ctx.lineWidth=8;rounded(82,292,860,470,42);ctx.stroke();ctx.restore();
      } else {
        throw new Error("Walang product photo sa listing na ito.");
      }

      // Price and optional SRP.
      const priceY=786;
      const priceGrad=ctx.createLinearGradient(90,priceY,540,priceY+170);priceGrad.addColorStop(0,"#7900d5");priceGrad.addColorStop(1,"#3f087f");
      drawPoly([[110,priceY],[548,priceY],[515,priceY+170],[80,priceY+170]],priceGrad);
      drawPoly([[590,priceY],[940,priceY],[905,priceY+170],[555,priceY+170]],"#101018");
      ctx.textAlign="center";ctx.fillStyle="#fff";ctx.font="italic 900 42px Arial";ctx.fillText("PRICE",315,priceY+54);
      drawTextFit("₱"+Number(productToolsProduct.price).toLocaleString("en-PH"),315,priceY+132,390,72,42,"#ffeb00","900","italic");
      if(productToolsProduct.srp_price){
        ctx.fillStyle="#fff";ctx.font="italic 900 42px Arial";ctx.fillText("SRP",750,priceY+54);
        drawTextFit("₱"+Number(productToolsProduct.srp_price).toLocaleString("en-PH"),750,priceY+132,320,64,36,"#fff","900","italic");
        ctx.strokeStyle="#ff2525";ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(620,priceY+110);ctx.lineTo(880,priceY+85);ctx.stroke();
      } else {
        ctx.fillStyle="#fff";ctx.font="900 38px Arial";ctx.fillText("PRICE ONLY",750,priceY+108);
      }

      // Sizes as two clearly separated rows with pill cells.
      const banner=ctx.createLinearGradient(220,0,800,0);banner.addColorStop(0,"#4b008f");banner.addColorStop(.5,"#8a00df");banner.addColorStop(1,"#4b008f");
      drawPoly([[220,982],[820,982],[790,1050],[190,1050]],banner);
      ctx.fillStyle="#fff";ctx.font="italic 900 44px Arial";ctx.textAlign="center";ctx.fillText("SIZE AVAILABLE",512,1032);
      const groups=getSizeGroups(productToolsProduct.size);
      const drawSizeRow=(label:string,values:string[],y:number)=>{
        const chunks:string[][]=[];
        for(let i=0;i<values.length;i+=9)chunks.push(values.slice(i,i+9));
        chunks.forEach((chunk,rowIndex)=>{
          const rowY=y+rowIndex*55;
          rounded(64,rowY,205,48,16);ctx.fillStyle="#111018";ctx.fill();
          ctx.fillStyle="#fff";ctx.font="italic 900 24px Arial";ctx.textAlign="center";ctx.fillText(label.toUpperCase(),166,rowY+32);
          const cellW=Math.min(72,650/Math.max(chunk.length,1)),gap=7;
          const total=chunk.length*cellW+Math.max(0,chunk.length-1)*gap;
          let x=300+(660-total)/2;
          chunk.forEach(value=>{rounded(x,rowY,cellW,48,12);ctx.fillStyle="#fff";ctx.fill();ctx.strokeStyle="#171717";ctx.lineWidth=2;ctx.stroke();drawTextFit(value,x+cellW/2,rowY+32,cellW-7,25,16,"#101018","900","italic");x+=cellW+gap;});
        });
        return Math.max(chunks.length,1)*55;
      };
      const men=groups.find(g=>g.label.toLowerCase().includes("men"));
      const women=groups.find(g=>g.label.toLowerCase().includes("women"));
      const other=groups.filter(g=>g!==men&&g!==women);
      let sizeCursor=1080;
      if(men)sizeCursor+=drawSizeRow("MEN'S",men.values,sizeCursor);
      if(women)sizeCursor+=drawSizeRow("WOMEN'S",women.values,sizeCursor);
      if(other.length&&!men&&!women)sizeCursor+=drawSizeRow(other[0].label,other[0].values,sizeCursor);

      // Stock badge.
      const badgeY=Math.max(1260,Math.min(1330,sizeCursor+8));const badgeGrad=ctx.createLinearGradient(0,badgeY,0,badgeY+100);badgeGrad.addColorStop(0,"#00d400");badgeGrad.addColorStop(1,"#00831b");
      ctx.save();ctx.shadowColor="#00c82b";ctx.shadowBlur=14;rounded(270,badgeY,484,96,50);ctx.fillStyle=badgeGrad;ctx.fill();ctx.restore();
      ctx.strokeStyle="#005c18";ctx.lineWidth=5;rounded(270,badgeY,484,96,50);ctx.stroke();
      ctx.fillStyle="#fff";ctx.font="italic 900 56px Arial";ctx.textAlign="center";ctx.fillText(productToolsProduct.listing_type==="pre_order"?"PRE-ORDER":"ON-HAND",512,badgeY+64);

      // Footer waves with small website text only; no logo.
      drawPoly([[18,1420],[250,1455],[510,1440],[760,1460],[1006,1390],[1006,1510],[18,1510]],"#090811");
      drawPoly([[18,1450],[220,1470],[390,1450],[520,1460],[18,1500]],"#6500b8");
      drawPoly([[18,1472],[210,1490],[330,1470],[18,1510]],"#a100ff");
      drawPoly([[1006,1410],[850,1470],[720,1510],[1006,1510]],"#6500b8");
      drawPoly([[1006,1440],[870,1490],[790,1510],[1006,1510]],"#a100ff");
      ctx.textAlign="center";ctx.fillStyle="#fff";ctx.font="italic 800 28px Arial";ctx.fillText("solemarket.ph",512,1480);

      const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error("Hindi nagawa ang PNG file.")),"image/png"));
      const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;
      link.download=(productToolsProduct.title||"product").replace(/[^a-z0-9-_]+/gi,"-").toLowerCase()+"-solemarket.png";
      document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
    } catch(error) {
      alert(error instanceof Error?error.message:"Hindi ma-download ang image. Subukan ulit.");
    } finally {setProductImageDownloading(false);}
  }

  async function copyGeneratedProductText() {
    if (!productToolsProduct) return;
    try {
      await navigator.clipboard.writeText(productCaptionDraft);
      setProductTextCopied(true);
      window.setTimeout(() => setProductTextCopied(false), 2200);
    } catch {
      setProductTextCopied(false);
    }
  }

  async function copyCollectionLink() {
    if (!supabase || !sellerId) return;
    try {
      const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
      const bytes = crypto.getRandomValues(new Uint8Array(48));
      const token = Array.from(bytes, b => alphabet[b & 63]).join("");
      const baseSlug = (sellerProfile?.display_name || "seller").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "seller";
      const { data: slug, error } = await supabase.rpc("create_seller_store_link", { p_token: token, p_slug: baseSlug });
      if (error) throw error;
      if (typeof slug !== "string" || !slug) throw new Error("Unable to create a readable stock link.");
      const url = window.location.origin + "/stock/" + slug;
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
    <div className="seller-layout">
      <style jsx>{`
        
        .seller-layout{min-height:100vh;background:radial-gradient(ellipse at 5% 3%,rgba(255,92,125,.30) 0%,transparent 36%),radial-gradient(ellipse at 96% 9%,rgba(0,211,220,.26) 0%,transparent 38%),radial-gradient(ellipse at 82% 92%,rgba(255,153,58,.22) 0%,transparent 40%),radial-gradient(ellipse at 10% 88%,rgba(130,91,255,.28) 0%,transparent 42%),linear-gradient(132deg,#21133f 0%,#38205a 34%,#172c55 68%,#073e56 100%);background-attachment:scroll;color:#f8fafc;padding:18px;box-sizing:border-box;font-family:Arial,sans-serif;display:block}
        .seller-sidebar,.mobile-menu-button,.mobile-overlay{display:none!important}
        .seller-main{max-width:1400px;margin:0 auto;padding:0!important;min-width:0}
        .seller-brandbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0;margin:0 auto 16px;border:0;border-radius:0;background:transparent;box-shadow:none}
        .seller-brand{display:flex;align-items:center;gap:10px;color:white;font-size:16px;font-weight:900;letter-spacing:.1px}
        .seller-brand-mark{display:grid;place-items:center;width:44px;height:44px;flex:0 0 44px;border-radius:0;background:#050b18;color:white;font-size:0}
        .seller-brand-mark:after{content:"";display:block;width:36px;height:36px;background:url('/sole-market-logo.svg') center/contain no-repeat}
        .seller-brand-copy{display:flex;flex-direction:column;gap:2px;white-space:normal!important;line-height:1.2}
        .seller-brand-copy strong{color:#fff;font-size:15px;font-weight:900;letter-spacing:.5px}
        .seller-brand-copy small{color:#aebbd0;font-size:10px;font-weight:600;letter-spacing:.15px}
        .seller-brand>span:last-child{white-space:nowrap}.seller-brand>span:last-child span{color:#60a5fa}
        .seller-dashboard-link{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:9px 15px;border:1px solid #a855f7;border-radius:14px;background:rgba(30,20,65,.55);color:#e9d5ff;text-decoration:none;font-size:12px;font-weight:800;white-space:nowrap}
        .seller-brandbar .top-post-button{display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:9px 16px;border:1px solid #a855f7;border-radius:11px;background:#7e22ce;color:#fff;text-decoration:none;font-size:13px;font-weight:850;white-space:nowrap;box-shadow:0 5px 14px rgba(126,34,206,.24)}
        .seller-brandbar .top-post-button:hover{background:#9333ea;border-color:#c084fc}
        .seller-brandbar .seller-top-actions{display:flex;align-items:center;justify-content:flex-end;gap:9px;min-width:0;margin-left:auto;flex:0 0 auto}
        .seller-brandbar .seller-top-actions a{display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:9px 15px;border:1px solid #a855f7;border-radius:11px;background:#7e22ce;color:#fff;text-decoration:none;font-size:13px;font-weight:850;line-height:1.2;white-space:nowrap;box-shadow:0 5px 14px rgba(126,34,206,.24);flex:0 0 auto}
        .seller-brandbar .seller-top-actions a:hover{background:#9333ea;border-color:#c084fc}
        .seller-cover-card{width:100%;box-sizing:border-box;margin:0 auto 12px;border:1.5px solid rgba(168,85,247,.78);border-radius:20px;overflow:hidden;background:linear-gradient(145deg,#171333 0%,#24134d 58%,#151d40 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.07),0 9px 24px rgba(0,0,0,.2)}
        .seller-cover-photo{position:relative;width:100%;height:clamp(190px,23vw,310px);background-color:#1c1035;background-image:radial-gradient(ellipse at 72% 40%,rgba(147,51,234,.55),transparent 42%),linear-gradient(120deg,#10091f,#2c1451 54%,#111a35);background-position:center;background-size:cover;background-repeat:no-repeat}
        .seller-cover-photo:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(5,4,18,.12),transparent 48%,rgba(5,4,18,.22));pointer-events:none}
        .seller-cover-actions{position:absolute;z-index:2;right:14px;top:12px;display:flex;flex-direction:column;align-items:stretch;gap:7px}
        .seller-cover-file{display:none}
        .seller-cover-action{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:30px;padding:6px 10px;border:1px solid rgba(216,180,254,.55);border-radius:9px;background:rgba(12,8,28,.58);color:#f8fafc;text-decoration:none;font-size:11px;line-height:1.2;font-weight:750;white-space:nowrap;cursor:pointer;backdrop-filter:blur(7px);box-shadow:0 2px 8px rgba(0,0,0,.18)}
        .seller-cover-action:hover{background:rgba(91,33,182,.7);border-color:#c084fc}.seller-cover-action:disabled{opacity:.6;cursor:wait}
        .seller-profile-body{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;padding:0 16px 15px;margin-top:-42px;text-align:center}
        .seller-profile-avatar{position:relative;z-index:1;display:grid;place-items:center;flex:0 0 86px;width:86px;height:86px;border:4px solid #a78bfa;border-radius:50%;overflow:hidden;background:#312e81;box-shadow:0 0 0 4px rgba(168,85,247,.12)}
        .seller-profile-avatar img{display:block;width:100%;height:100%;object-fit:cover}.seller-profile-avatar span{color:#fff;font-size:30px;font-weight:900}
        .seller-profile-body h2{margin:0;color:#fff;font-size:clamp(24px,3vw,32px);font-weight:900;line-height:1.15;overflow-wrap:anywhere}
        .seller-profile-meta{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:7px 16px;max-width:100%;color:#e2e8f0;font-size:13px;line-height:1.4}
        .seller-profile-meta>span,.seller-profile-meta>a{display:inline-flex;align-items:center;gap:6px;color:#e2e8f0;text-decoration:none}.seller-profile-meta>span>span,.seller-profile-meta>a>span{color:#c084fc;font-size:16px;font-weight:900}.seller-profile-meta>a:hover{color:#fff;text-decoration:underline}
        .seller-header-row{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;margin:0 0 13px}
        .my-products-heading{display:flex!important;align-items:flex-start!important;justify-content:space-between!important;gap:14px!important;margin:0 0 13px!important;padding:0!important;border:0!important;background:transparent!important;color:#f8fafc!important}
        .my-products-heading h2{display:block!important;margin:0 0 5px!important;padding:0!important;color:#f8fafc!important;font-family:Arial,sans-serif!important;font-size:clamp(23px,3vw,32px)!important;font-weight:800!important;line-height:1.15!important;letter-spacing:normal!important;text-transform:none!important}
        .my-products-heading p{display:block!important;margin:0!important;padding:0!important;color:#aebbd0!important;font-family:Arial,sans-serif!important;font-size:14px!important;font-weight:400!important;line-height:1.4!important;max-width:650px}
        .my-products-heading strong{display:block!important;padding:2px 0 0!important;color:#facc15!important;font-family:Arial,sans-serif!important;font-size:19px!important;font-weight:800!important;line-height:1.2!important;white-space:nowrap!important}
        .seller-brandbar-rebuilt,.seller-brandbar-rebuilt *{box-sizing:border-box}
        .seller-brandbar-rebuilt{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:space-between!important;width:100%!important;min-height:52px!important;background:transparent!important;border:0!important;box-shadow:none!important;overflow:visible!important}
        .seller-brandbar-rebuilt>.seller-brand{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;gap:10px!important;flex:0 1 auto!important;min-width:0!important;visibility:visible!important;opacity:1!important}
        .seller-brandbar-rebuilt>.seller-brand .seller-brand-copy{display:flex!important;flex-direction:column!important;align-items:flex-start!important;justify-content:center!important;gap:3px!important;visibility:visible!important;opacity:1!important}
        .seller-brandbar-rebuilt>.seller-top-actions{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-end!important;gap:9px!important;flex:0 0 auto!important;width:auto!important;min-width:max-content!important;max-width:none!important;margin-left:auto!important;visibility:visible!important;opacity:1!important;position:relative!important;z-index:50!important}
        .seller-brandbar-rebuilt>.seller-top-actions>a{display:inline-flex!important;visibility:visible!important;opacity:1!important;position:relative!important;z-index:51!important;align-items:center!important;justify-content:center!important;flex:0 0 auto!important;width:auto!important;min-width:max-content!important;max-width:none!important;min-height:42px!important;height:42px!important;margin:0!important;padding:9px 15px!important;border:1px solid #a855f7!important;border-radius:11px!important;background:#7e22ce!important;color:#fff!important;font-family:Arial,sans-serif!important;font-size:13px!important;font-weight:850!important;line-height:1.2!important;text-decoration:none!important;white-space:nowrap!important;box-shadow:0 5px 14px rgba(126,34,206,.24)!important}
        .seller-brandbar-rebuilt>.seller-top-actions>a:hover{background:#9333ea!important;border-color:#c084fc!important}
        @media(max-width:700px){
          .seller-brandbar-rebuilt{gap:5px!important;min-height:42px!important}
          .seller-brandbar-rebuilt>.seller-brand{gap:5px!important;flex:0 1 35%!important;max-width:35%!important}
          .seller-brandbar-rebuilt>.seller-brand .seller-brand-mark{width:30px!important;height:30px!important;min-width:30px!important;flex-basis:30px!important}
          .seller-brandbar-rebuilt>.seller-brand .seller-brand-copy strong{font-size:clamp(8px,2.5vw,11px)!important;letter-spacing:-.2px!important}
          .seller-brandbar-rebuilt>.seller-brand .seller-brand-copy small{font-size:clamp(7px,2vw,9px)!important}
          .seller-brandbar-rebuilt>.seller-top-actions{gap:5px!important;flex:1 1 65%!important;min-width:0!important}
          .seller-brandbar-rebuilt>.seller-top-actions>a{flex:1 1 0!important;width:50%!important;min-width:0!important;max-width:50%!important;height:auto!important;min-height:38px!important;padding:5px 3px!important;font-size:clamp(8px,2.35vw,11px)!important;line-height:1.1!important;white-space:normal!important;text-align:center!important}
          .my-products-heading h2{font-size:clamp(21px,6vw,27px)!important}
          .my-products-heading p{font-size:12px!important}
          .my-products-heading strong{font-size:14px!important}
        }
        .seller-header-row .page-heading{margin:0;color:#f8fafc;font-size:32px;line-height:1.15}
        .seller-header-row .page-subtitle{margin:5px 0 0;color:#aebbd0;font-size:14px;line-height:1.4}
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
        .product-list{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));align-items:stretch;gap:11px}
        .product-card{position:relative;display:flex!important;flex-direction:column;align-items:stretch;align-self:stretch;height:100%;min-height:390px;box-sizing:border-box;gap:0!important;overflow:visible;min-width:0;padding:0!important;border:1px solid rgba(191,208,255,.32)!important;border-radius:14px!important;background:rgba(13,22,48,.96)!important;color:#f8fafc!important;box-shadow:0 8px 22px rgba(5,8,28,.18)!important}
        .product-image-wrap{width:100%!important;height:160px!important;min-height:0!important;max-width:none!important;border-radius:13px 13px 0 0!important;background:rgba(235,238,248,.98)!important}
        .product-image-wrap>.my-product-gallery,.product-image-wrap>.product-image{width:100%;height:100%;min-height:0!important}
        .product-image-wrap .product-image{object-fit:contain!important}
        .product-info{display:flex;flex:1 1 auto;flex-direction:column;align-items:stretch;gap:5px;min-width:0;min-height:205px;box-sizing:border-box;padding:10px!important}
        .product-info h3{order:1;margin:0!important;color:#fff!important;font-size:14px!important;line-height:1.25!important;white-space:normal;overflow-wrap:anywhere}
        .product-info .product-price{order:2;margin:0!important;color:#facc15!important;font-size:17px!important;line-height:1.2;font-weight:850}
        .product-info .product-meta{order:3;display:block;margin:0!important;color:#cbd5e1!important;font-size:12px!important;line-height:1.45!important;white-space:normal!important;overflow-wrap:anywhere!important;word-break:normal!important;min-width:0}
        .product-size-groups{display:flex;flex-direction:column;justify-content:flex-start;gap:7px;min-width:0;width:100%;min-height:53px;margin-top:2px;box-sizing:border-box}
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
        .photo-edit-panel{margin:10px;padding:14px;border:1px solid #3b82f6;border-radius:15px;background:#0e1d35;color:#f8fafc;box-shadow:0 10px 26px rgba(0,0,0,.2)}
        .photo-edit-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
        .photo-edit-heading strong{display:block;font-size:17px;font-weight:900;color:#fff}
        .photo-edit-heading small{display:block;margin-top:3px;color:#cbd5e1;font-size:12px}
        .photo-edit-heading button,.photo-edit-item button{border:0;border-radius:50%;background:#243b5d;color:#fff;width:30px;height:30px;font-size:21px;line-height:1}
        .photo-edit-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}
        .photo-edit-item{position:relative;aspect-ratio:1;min-width:0;border:1px solid #64748b;border-radius:10px;overflow:hidden;background:#1e293b}
        .photo-edit-item img{width:100%;height:100%;object-fit:cover;display:block}
        .photo-edit-item button{position:absolute;top:5px;right:5px;background:#7f1d1d}
        .photo-edit-item>span{position:absolute;left:5px;bottom:5px;padding:3px 8px;border-radius:99px;background:#087cf0;color:white;font-size:10px;font-weight:800}
        .photo-upload-tile{display:flex;aspect-ratio:1;min-width:0;align-items:center;justify-content:center;flex-direction:column;gap:4px;border:1px dashed #93c5fd;border-radius:10px;background:#142943;color:#fff;text-align:center;padding:6px;cursor:pointer}
        .photo-upload-tile input{display:none}
        .photo-upload-tile strong{font-size:28px;color:#93c5fd}
        .photo-upload-tile span{font-size:12px;font-weight:800}
        .photo-upload-tile small{font-size:9px;color:#cbd5e1}
        .photo-edit-actions{display:flex;gap:9px;margin-top:13px}
        .photo-edit-actions button{flex:1;min-height:42px;border-radius:10px;font-weight:850;border:1px solid #64748b;background:#142943;color:#fff}
        .photo-edit-actions button:last-child{background:#087cf0;border-color:#087cf0}
        .photo-edit-actions button:disabled{opacity:.55}
        .product-card-menu{position:absolute!important;right:8px!important;left:auto!important;top:8px!important;bottom:auto!important;z-index:8!important;display:flex!important;align-items:center!important;justify-content:center!important;flex:0 0 36px!important;width:36px!important;min-width:36px!important;max-width:36px!important;height:36px!important;min-height:36px!important;max-height:36px!important;margin:0!important;padding:0!important;box-sizing:border-box!important;line-height:1!important;text-align:center!important;font-size:22px!important;letter-spacing:0!important;border:1px solid #d5deea!important;border-radius:10px!important;background:#fff!important;color:#1e3a5f!important;transform:none!important}
        .product-actions{display:grid!important;grid-template-columns:1fr!important;gap:7px!important;margin:0 10px 10px!important;min-width:0;margin-top:auto!important}
        .product-actions .action-button{width:100%!important;min-height:39px!important;padding:8px 9px!important;border-radius:9px!important;font-size:12px!important;font-weight:850!important}
        .product-actions .edit-product-action,.product-actions .copy-product-action{background:#087cf0!important;border:1px solid #2797ff!important;color:#fff!important;display:flex!important;align-items:center!important;justify-content:center!important;box-sizing:border-box!important}
        .product-actions .copy-product-action{font-family:inherit!important;appearance:none!important;-webkit-appearance:none!important}
        .product-actions .manage-product-action{display:none!important}
        .product-manage-menu{right:8px;top:45px;z-index:20;width:min(300px,calc(100% - 16px));max-height:70vh;overflow:auto;padding:8px;border:1px solid #475569;border-radius:14px;background:#101a32;box-shadow:0 16px 42px rgba(0,0,0,.4)}
        .manage-menu-item{color:#f8fafc!important;background:transparent!important}.manage-menu-item:hover{background:#1d2b4b!important}.manage-menu-item small{color:#b9c7dc!important}.manage-menu-item>span:first-child{background:#26375a!important;color:#93c5fd!important}
        .manage-delete-item{color:#fecaca!important;background:rgba(127,29,29,.18)!important}
        .manage-type-editor{background:#16243e!important;border-color:#475569!important}.manage-type-editor label,.manage-type-editor p{color:#dbeafe!important}
        .manage-type-editor select,.manage-type-editor input{background:#0f172a!important;color:#fff!important;border-color:#475569!important}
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
          .seller-brandbar .seller-top-actions{gap:6px;min-width:0}
          .seller-brandbar .seller-top-actions a{min-height:38px;padding:7px 9px;font-size:10px}
          .product-size-label{flex-basis:52px;font-size:9px}
          .product-size-chip{min-width:23px;padding:4px 6px;font-size:9px}
          .seller-header-row{display:block;margin-bottom:13px}.page-heading{font-size:24px!important}.page-subtitle{font-size:13px}
          .seller-header-actions{display:flex;justify-content:flex-start;margin-top:12px}
          .seller-header-actions .post-button,.seller-header-actions .share-stock-button{min-height:42px;padding:8px 6px;font-size:11px;white-space:normal;text-align:center}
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
          .product-card-menu{position:absolute!important;right:7px!important;left:auto!important;top:7px!important;bottom:auto!important;width:34px!important;min-width:34px!important;max-width:34px!important;height:34px!important;min-height:34px!important;max-height:34px!important;padding:0!important;display:flex!important;align-items:center!important;justify-content:center!important;line-height:1!important;font-size:21px!important}
        }
        @media(max-width:380px){
          .seller-primary-actions a{min-height:80px;padding:10px 8px;font-size:14px;border-radius:15px}
          .seller-primary-icon{flex-basis:27px;width:27px;height:27px;font-size:21px}
          .seller-primary-arrow{font-size:24px}
          .product-info h3{font-size:12px!important}.product-info .product-price{font-size:15px!important}
        }

        .photo-edit-backdrop{position:fixed!important;inset:0!important;z-index:99999!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:16px!important;box-sizing:border-box!important;background:rgba(2,8,23,.78)!important;backdrop-filter:blur(3px)!important}
        .photo-edit-backdrop .photo-edit-panel{position:relative!important;inset:auto!important;left:auto!important;top:auto!important;right:auto!important;bottom:auto!important;transform:none!important;display:block!important;width:min(520px,100%)!important;max-width:520px!important;max-height:calc(100dvh - 32px)!important;overflow-y:auto!important;overflow-x:hidden!important;box-sizing:border-box!important;margin:0!important;padding:18px!important;z-index:1!important;border:1px solid #3b82f6!important;border-radius:16px!important;background:#0e1d35!important;color:#f8fafc!important;box-shadow:0 18px 55px rgba(0,0,0,.45)!important}
        .photo-edit-backdrop .photo-edit-grid{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:10px!important}
        .photo-edit-backdrop .photo-edit-item,.photo-edit-backdrop .photo-upload-tile{width:100%!important;min-width:0!important;aspect-ratio:1!important;box-sizing:border-box!important}
        .photo-edit-backdrop .photo-edit-actions{display:flex!important;gap:10px!important}
        .photo-edit-backdrop .photo-edit-actions button{flex:1 1 0!important;min-width:0!important}
        @media(max-width:420px){.photo-edit-backdrop{padding:12px!important}.photo-edit-backdrop .photo-edit-panel{width:100%!important;padding:14px!important;max-height:calc(100dvh - 24px)!important}.photo-edit-backdrop .photo-edit-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}

        /* Final reference layout: compact boxed seller profile + purple stock note. */
          display:grid!important;
          grid-template-columns:100px minmax(0,1fr)!important;
          align-items:center!important;
          gap:20px!important;
          min-height:0!important;
          margin:0 auto 14px!important;
          padding:15px 18px!important;
          border:2px solid #a855f7!important;
          border-radius:18px!important;
          background:linear-gradient(110deg,#171333 0%,#24134d 58%,#171c43 100%)!important;
          box-shadow:inset 0 1px 0 rgba(255,255,255,.07),0 8px 22px rgba(0,0,0,.18)!important;
          color:#f8fafc!important;
          text-decoration:none!important;
        }
          display:flex!important;align-items:center!important;justify-content:center!important;
          min-height:76px!important;height:100%!important;padding-right:16px!important;
          border-right:2px solid rgba(196,181,253,.7)!important;box-sizing:border-box!important;        }
          display:flex!important;align-items:center!important;gap:14px!important;
          margin:0 auto 14px!important;padding:11px 14px!important;
          border:2px solid #a855f7!important;border-radius:17px!important;
          background:linear-gradient(110deg,#171333 0%,#35136c 58%,#201b55 100%)!important;
          color:#f8fafc!important;font-size:13px!important;line-height:1.4!important;
          box-shadow:inset 0 1px 0 rgba(255,255,255,.06)!important;
        }
          display:grid!important;place-items:center!important;flex:0 0 42px!important;
          width:42px!important;height:42px!important;padding-right:12px!important;
          border-right:2px solid rgba(196,181,253,.7)!important;
          color:#facc15!important;font-size:27px!important;box-sizing:content-box!important;
        }
        @media(max-width:560px){
            grid-template-columns:76px minmax(0,1fr)!important;gap:13px!important;
            margin-bottom:11px!important;padding:12px 12px!important;border-radius:16px!important;
          }
        }

        /* Sample 1: Premium, readable seller profile dashboard. */
          display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;
          align-items:center!important;gap:24px!important;width:100%!important;min-height:0!important;
          box-sizing:border-box!important;margin:0 auto 14px!important;padding:20px 24px!important;
          border:2px solid #a855f7!important;border-radius:20px!important;
          background:linear-gradient(112deg,#171333 0%,#25144e 58%,#171c43 100%)!important;
          box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 10px 26px rgba(0,0,0,.2)!important;
          color:#f8fafc!important;text-decoration:none!important;overflow:visible!important;
        }
          display:flex!important;align-items:center!important;gap:20px!important;min-width:0!important;
          padding-right:22px!important;border-right:2px solid rgba(196,181,253,.72)!important;
        }
          display:grid!important;place-items:center!important;flex:0 0 112px!important;
          width:112px!important;height:112px!important;border:4px solid #a78bfa!important;
          border-radius:50%!important;overflow:hidden!important;background:#312e81!important;
        }
          display:flex!important;align-items:center!important;gap:16px!important;width:100%!important;
          box-sizing:border-box!important;margin:0 auto 14px!important;padding:13px 20px!important;
          border:2px solid #a855f7!important;border-radius:16px!important;
          background:linear-gradient(105deg,#171333 0%,#35136c 58%,#201b55 100%)!important;
          color:#f8fafc!important;font-size:15px!important;line-height:1.45!important;
        }
          display:grid!important;place-items:center!important;flex:0 0 48px!important;width:48px!important;height:46px!important;
          padding-right:15px!important;border-right:2px solid rgba(196,181,253,.72)!important;
          color:#facc15!important;font-size:30px!important;box-sizing:content-box!important;
        }
        @media(max-width:700px){
            grid-template-columns:minmax(0,1fr)!important;gap:14px!important;
            padding:14px 15px!important;border-radius:17px!important;
          }
            gap:14px!important;padding:0 0 12px!important;border-right:0!important;
            border-bottom:1px solid rgba(196,181,253,.55)!important;
          }
            flex-basis:72px!important;width:72px!important;height:72px!important;border-width:3px!important;
          }
            grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;gap:10px 12px!important;
          }
        }
        @media(max-width:380px){
        }
        .seller-layout .seller-main .seller-collection-share{min-height:66px!important;padding:12px 16px!important;border:1.5px solid #a855f7!important;border-radius:16px!important;background:linear-gradient(100deg,rgba(23,19,51,.96),rgba(15,23,42,.96))!important}
        .seller-layout .seller-main .seller-collection-share-copy strong{color:#f8fafc!important;font-size:15px!important;line-height:1.35!important;white-space:normal!important}
        .seller-layout .seller-main .seller-collection-share button{flex:0 0 auto!important;min-height:42px!important;padding:9px 15px!important;font-size:13px!important}
        @media(max-width:560px){
          .seller-layout .seller-main .seller-collection-share{gap:9px!important;padding:9px 10px!important}
          .seller-layout .seller-main .seller-collection-share-copy{gap:8px!important}
          .seller-layout .seller-main .seller-collection-share-copy strong{font-size:11px!important}
          .seller-layout .seller-main .seller-collection-share button{min-height:38px!important;padding:7px 9px!important;font-size:11px!important}
        }

        /* Sample 3: centered seller profile, clean hierarchy and strong contrast. */
          display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;
          width:100%!important;min-height:0!important;box-sizing:border-box!important;
          margin:0 auto 14px!important;padding:20px 18px 18px!important;gap:7px!important;
          border:2px solid #a855f7!important;border-radius:20px!important;
          background:linear-gradient(145deg,#171333 0%,#24134d 58%,#151d40 100%)!important;
          box-shadow:inset 0 1px 0 rgba(255,255,255,.07),0 9px 24px rgba(0,0,0,.2)!important;
          color:#f8fafc!important;text-decoration:none!important;text-align:center!important;
          overflow:visible!important;
        }
          display:grid!important;place-items:center!important;flex:0 0 94px!important;width:94px!important;height:94px!important;
          margin:0!important;border:4px solid #a78bfa!important;border-radius:50%!important;overflow:hidden!important;background:#312e81!important;
          box-shadow:0 0 0 4px rgba(168,85,247,.12)!important;
        }
          display:inline-flex!important;align-items:center!important;justify-content:center!important;
          margin:0!important;padding:5px 18px!important;border-radius:999px!important;
          background:rgba(126,34,206,.45)!important;color:#e9d5ff!important;
          font-size:11px!important;font-weight:900!important;letter-spacing:1.2px!important;line-height:1.3!important;
          visibility:visible!important;opacity:1!important;
        }
          display:block!important;position:static!important;visibility:visible!important;opacity:1!important;
          margin:1px 0 0!important;padding:0!important;color:#fff!important;
          font-size:clamp(24px,3vw,32px)!important;font-weight:900!important;line-height:1.15!important;
          text-align:center!important;overflow:visible!important;
        }
          display:flex!important;flex-wrap:wrap!important;align-items:center!important;justify-content:center!important;
          gap:8px!important;max-width:100%!important;margin:1px 0 4px!important;
          color:#e2e8f0!important;font-size:14px!important;line-height:1.4!important;text-align:center!important;
        }
          display:flex!important;flex-wrap:wrap!important;align-items:center!important;justify-content:center!important;
          gap:10px!important;width:100%!important;margin:7px 0 0!important;
        }
          display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:7px!important;
          min-height:38px!important;padding:6px 13px!important;border:1px solid #334e70!important;border-radius:999px!important;
          background:rgba(8,20,40,.78)!important;color:#f8fafc!important;font-size:13px!important;font-weight:800!important;
        }
          display:inline-flex!important;align-items:center!important;padding:4px 10px!important;border-radius:999px!important;
          font-size:11px!important;font-style:normal!important;font-weight:900!important;
        }
          display:flex!important;align-items:center!important;gap:14px!important;width:100%!important;
          box-sizing:border-box!important;margin:0 auto 14px!important;padding:12px 16px!important;
          border:2px solid #a855f7!important;border-radius:16px!important;
          background:linear-gradient(105deg,#171333 0%,#35136c 58%,#201b55 100%)!important;
          color:#f8fafc!important;font-size:14px!important;line-height:1.45!important;
        }
          display:grid!important;place-items:center!important;flex:0 0 42px!important;width:42px!important;height:40px!important;
          padding-right:13px!important;border-right:2px solid rgba(196,181,253,.72)!important;
          color:#facc15!important;font-size:27px!important;box-sizing:content-box!important;
        }
        .seller-layout .seller-main .seller-collection-share{
          min-height:66px!important;padding:12px 16px!important;border:1.5px solid #a855f7!important;
          border-radius:16px!important;background:linear-gradient(100deg,rgba(23,19,51,.96),rgba(15,23,42,.96))!important;
        }
        .seller-layout .seller-main .seller-collection-share-copy strong{color:#f8fafc!important;font-size:14px!important;line-height:1.35!important;white-space:normal!important}
        .seller-layout .seller-main .seller-collection-share button{flex:0 0 auto!important;min-height:42px!important;padding:9px 15px!important;font-size:13px!important}
        @media(max-width:560px){
          .seller-layout .seller-main .seller-collection-share{gap:8px!important;padding:9px 10px!important}
          .seller-layout .seller-main .seller-collection-share-copy{gap:8px!important}
          .seller-layout .seller-main .seller-collection-share-copy strong{font-size:11px!important}
          .seller-layout .seller-main .seller-collection-share button{min-height:38px!important;padding:7px 9px!important;font-size:11px!important}
        }

        .seller-brandbar{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:12px!important;flex-wrap:nowrap!important}
        .seller-brandbar .seller-top-actions{display:flex!important;align-items:center!important;justify-content:flex-end!important;gap:8px!important;min-width:0!important;margin-left:auto!important;flex:0 0 auto!important;flex-wrap:nowrap!important}
        .seller-brandbar .seller-top-actions>a.top-dashboard-button,
        .seller-brandbar .seller-top-actions>a.top-post-button{
          display:inline-flex!important;visibility:visible!important;opacity:1!important;position:relative!important;z-index:51!important;
          align-items:center!important;justify-content:center!important;min-height:42px!important;padding:9px 13px!important;
          border:1px solid #a855f7!important;border-radius:11px!important;background:#7e22ce!important;color:#fff!important;
          text-decoration:none!important;font-size:12px!important;font-weight:850!important;white-space:nowrap!important;
          line-height:1.2!important;box-shadow:0 5px 14px rgba(126,34,206,.24)!important;flex:0 0 auto!important
        }
        .seller-brandbar .seller-top-actions>a.top-dashboard-button:hover,
        .seller-brandbar .seller-top-actions>a.top-post-button:hover{background:#9333ea!important;border-color:#c084fc!important}
        @media(max-width:700px){
          .seller-brandbar{flex-wrap:nowrap!important;gap:8px!important}
          .seller-brand{gap:6px!important;font-size:clamp(11px,3.1vw,14px)!important;min-width:0!important}
          .seller-brand-mark{width:34px!important;height:34px!important;flex:0 0 34px!important}
          .seller-brand-mark:after{width:29px!important;height:29px!important}
          .seller-brandbar .seller-top-actions{width:auto!important;min-width:0!important;gap:6px!important;margin-left:auto!important}
          .seller-brandbar .seller-top-actions>a.top-dashboard-button,
          .seller-brandbar .seller-top-actions>a.top-post-button{min-height:36px!important;padding:7px 8px!important;font-size:10px!important}
        }
        @media(max-width:380px){
          .seller-brandbar{gap:5px!important}
          .seller-brand{font-size:10px!important;gap:5px!important}
          .seller-brand-mark{width:30px!important;height:30px!important;flex-basis:30px!important}
          .seller-brand-mark:after{width:26px!important;height:26px!important}
          .seller-brandbar .seller-top-actions{gap:4px!important}
          .seller-brandbar .seller-top-actions>a.top-dashboard-button,
          .seller-brandbar .seller-top-actions>a.top-post-button{padding:6px 6px!important;font-size:9px!important}
        }
        .seller-brandbar .seller-top-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-left:auto;flex:0 0 auto}
        .seller-brandbar .seller-top-actions>a{display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:9px 12px;border:1px solid #a855f7;border-radius:11px;background:#7e22ce;color:#fff;text-decoration:none;font-size:12px;font-weight:850;line-height:1.2;text-align:center;white-space:nowrap;box-shadow:0 5px 14px rgba(126,34,206,.24)}
        .seller-brandbar .seller-top-actions>a:hover{background:#9333ea;border-color:#c084fc}
        @media(max-width:700px){
          .seller-brandbar{gap:6px!important}
          .seller-brand{gap:6px!important;font-size:clamp(10px,2.9vw,13px)!important;min-width:0!important;flex:1 1 auto}
          .seller-brand-mark{width:32px!important;height:32px!important;flex:0 0 32px!important}
          .seller-brand-mark:after{width:27px!important;height:27px!important}
          .seller-brandbar .seller-top-actions{gap:4px!important;flex:0 0 auto!important}
          .seller-brandbar .seller-top-actions>a{min-height:36px!important;padding:5px 6px!important;font-size:9px!important;white-space:normal!important;line-height:1.05!important;max-width:62px;min-width:52px;box-sizing:border-box}
        }
        @media(max-width:380px){
          .seller-brandbar{gap:4px!important}
          .seller-brand{font-size:9px!important;gap:4px!important}
          .seller-brand-mark{width:29px!important;height:29px!important;flex-basis:29px!important}
          .seller-brandbar .seller-top-actions{gap:3px!important}
          .seller-brandbar .seller-top-actions>a{min-width:48px!important;max-width:56px!important;padding:4px!important;font-size:8px!important}
        }

        /* Final header layout: keep brand and both purple actions readable on one row. */
        .seller-brandbar{display:flex!important;align-items:center!important;justify-content:space-between!important;flex-wrap:nowrap!important;gap:12px!important;width:100%!important;min-width:0!important}
        .seller-brandbar>.seller-brand{display:flex!important;align-items:center!important;flex:1 1 auto!important;min-width:0!important;white-space:nowrap!important}
        .seller-brandbar>.seller-top-actions{display:flex!important;align-items:center!important;justify-content:flex-end!important;flex:0 0 auto!important;min-width:0!important;gap:8px!important;margin-left:auto!important}
        .seller-brandbar>.seller-top-actions>a{display:inline-flex!important;align-items:center!important;justify-content:center!important;min-height:40px!important;padding:8px 12px!important;border:1px solid #a855f7!important;border-radius:11px!important;background:#7e22ce!important;color:#fff!important;text-decoration:none!important;font-size:12px!important;font-weight:850!important;line-height:1.15!important;white-space:nowrap!important;box-shadow:0 5px 14px rgba(126,34,206,.24)!important}
        .seller-brandbar>.seller-top-actions>a:hover{background:#9333ea!important;border-color:#c084fc!important}
        @media(max-width:700px){
          .seller-brandbar{gap:7px!important}
          .seller-brandbar>.seller-brand{gap:6px!important;font-size:clamp(10px,2.9vw,12px)!important;flex:1 1 auto!important;min-width:0!important}
          .seller-brandbar>.seller-brand .seller-brand-mark{width:32px!important;height:32px!important;flex:0 0 32px!important}
          .seller-brandbar>.seller-brand .seller-brand-mark:after{width:27px!important;height:27px!important}
          .seller-brandbar>.seller-brand>span:last-child{overflow:visible!important;white-space:nowrap!important}
          .seller-brandbar>.seller-top-actions{gap:5px!important;flex:0 0 auto!important}
          .seller-brandbar>.seller-top-actions>a{width:auto!important;min-width:0!important;max-width:none!important;min-height:38px!important;padding:6px 8px!important;font-size:9px!important;line-height:1.1!important;white-space:nowrap!important;text-align:center!important;box-sizing:border-box!important}
        }
        @media(max-width:380px){
          .seller-brandbar{gap:5px!important}
          .seller-brandbar>.seller-brand{font-size:9px!important;gap:4px!important}
          .seller-brandbar>.seller-brand .seller-brand-mark{width:29px!important;height:29px!important;flex-basis:29px!important}
          .seller-brandbar>.seller-brand .seller-brand-mark:after{width:25px!important;height:25px!important}
          .seller-brandbar>.seller-top-actions{gap:4px!important}
          .seller-brandbar>.seller-top-actions>a{width:auto!important;min-width:0!important;max-width:none!important;min-height:34px!important;font-size:8px!important;padding:5px 5px!important;white-space:nowrap!important}
        }

        /* Compact manage menu: no descriptions, positioned into the card's lower free space. */
        .product-card{position:relative!important}
        .product-card .product-manage-menu{position:absolute!important;right:8px!important;left:8px!important;top:auto!important;bottom:8px!important;width:auto!important;max-height:65%!important;overflow-y:auto!important;padding:9px!important;display:flex!important;flex-direction:column!important;gap:7px!important;border:1px solid #2563a8!important;border-radius:16px!important;background:linear-gradient(160deg,#10213b 0%,#0b1830 100%)!important;box-shadow:0 10px 28px rgba(0,0,0,.38)!important;box-sizing:border-box!important}
        .product-card .product-manage-menu .manage-menu-item{display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:12px!important;width:100%!important;min-height:54px!important;padding:10px 12px!important;border:1px solid #174f91!important;border-radius:12px!important;background:#102747!important;color:#f8fafc!important;text-align:left!important;box-sizing:border-box!important}
        .product-card .product-manage-menu .manage-menu-item>span:first-child{display:grid!important;place-items:center!important;flex:0 0 30px!important;width:30px!important;height:30px!important;border-radius:8px!important;background:#173d6b!important;color:#60b8ff!important;font-size:20px!important}
        .product-card .product-manage-menu .manage-menu-item>span:last-child{display:block!important;min-width:0!important}
        .product-card .product-manage-menu .manage-menu-item strong{display:block!important;font-size:14px!important;line-height:1.2!important;font-weight:850!important}
        .product-card .product-manage-menu .manage-menu-item small{display:none!important}
        .product-card .product-manage-menu .manage-delete-item{border-color:#dc2626!important;background:rgba(127,29,29,.28)!important;color:#fecaca!important}
        .product-card .product-manage-menu .manage-delete-item>span:first-child{background:#571f2c!important;color:#fca5a5!important}
        @media(max-width:700px){
          .product-card .product-manage-menu{right:7px!important;left:7px!important;bottom:7px!important;padding:7px!important;gap:6px!important;max-height:58%!important}
          .product-card .product-manage-menu .manage-menu-item{min-height:46px!important;padding:8px 9px!important;gap:9px!important}
          .product-card .product-manage-menu .manage-menu-item>span:first-child{flex-basis:26px!important;width:26px!important;height:26px!important;font-size:18px!important}
          .product-card .product-manage-menu .manage-menu-item strong{font-size:12px!important}
        }

        /* Brand header: reserve a full brand row on phones so the buttons never cover the name. */
        .seller-brandbar{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:12px!important;flex-wrap:nowrap!important;width:100%!important;min-width:0!important}
        .seller-brandbar>.seller-brand{flex:0 1 auto!important;min-width:max-content!important;white-space:nowrap!important}
        .seller-brandbar>.seller-top-actions{display:flex!important;align-items:center!important;justify-content:flex-end!important;gap:8px!important;flex:0 0 auto!important;min-width:0!important;margin-left:auto!important}
        .seller-brandbar>.seller-top-actions>a{flex:0 0 auto!important}
        .seller-reminder{width:100%;box-sizing:border-box;margin:0 auto 14px;border:2px solid #a855f7;border-radius:18px;background:linear-gradient(105deg,#171333 0%,#35136c 58%,#201b55 100%);color:#f8fafc;overflow:hidden}
        .seller-reminder-toggle{display:none}
        .seller-reminder-content{display:flex;align-items:center;gap:14px;padding:14px 16px;font-size:14px;line-height:1.45}
        .seller-reminder-content>div>strong{color:#facc15;font-size:16px}
        .seller-reminder-desktop-icon{display:grid;place-items:center;flex:0 0 42px;width:42px;height:40px;padding-right:13px;border-right:2px solid rgba(196,181,253,.72);color:#facc15;font-size:27px;box-sizing:content-box}
        @media(max-width:700px){
          .seller-brandbar{display:flex!important;flex-direction:column!important;align-items:stretch!important;justify-content:flex-start!important;gap:10px!important;margin-bottom:16px!important}
          .seller-brandbar>.seller-brand{display:flex!important;align-items:center!important;align-self:flex-start!important;min-width:0!important;width:100%!important;flex:0 0 auto!important;gap:9px!important;font-size:15px!important}
          .seller-brandbar>.seller-brand .seller-brand-mark{width:40px!important;height:40px!important;flex:0 0 40px!important}
          .seller-brandbar>.seller-brand .seller-brand-mark:after{width:34px!important;height:34px!important}
          .seller-brandbar>.seller-top-actions{display:flex!important;align-items:stretch!important;justify-content:stretch!important;width:100%!important;min-width:0!important;gap:8px!important;margin:0!important;flex:0 0 auto!important}
          .seller-brandbar>.seller-top-actions>a{display:inline-flex!important;flex:1 1 0!important;width:50%!important;min-width:0!important;max-width:none!important;min-height:42px!important;padding:8px 6px!important;font-size:clamp(10px,3vw,12px)!important;line-height:1.15!important;white-space:normal!important;text-align:center!important;box-sizing:border-box!important}
          .seller-reminder{margin-bottom:14px!important;border-radius:17px!important}
          .seller-reminder-toggle{display:flex!important;align-items:center!important;gap:13px!important;width:100%!important;min-height:68px!important;padding:12px 16px!important;border:0!important;background:transparent!important;color:#fff!important;text-align:left!important;cursor:pointer!important}
          .seller-reminder-toggle>strong{color:#facc15!important;font-size:clamp(17px,4.5vw,21px)!important;font-weight:850!important;flex:1 1 auto!important}
          .seller-reminder-icon{display:grid!important;place-items:center!important;flex:0 0 34px!important;width:34px!important;height:34px!important;color:#facc15!important;font-size:26px!important}
          .seller-reminder-chevron{flex:0 0 auto!important;color:#fff!important;font-size:26px!important;line-height:1!important}
          .seller-reminder-content{display:none!important;align-items:flex-start!important;gap:12px!important;padding:0 16px 16px!important;font-size:13px!important;line-height:1.5!important}
          .seller-reminder.is-open .seller-reminder-content{display:flex!important}
          .seller-reminder-desktop-icon{flex-basis:30px!important;width:30px!important;height:30px!important;padding-right:10px!important;font-size:22px!important}
          .seller-reminder-content>div>strong{font-size:14px!important}
        }

        /* Mobile compact single-row brand header and balanced reminder height. */
        @media(max-width:700px){
          .seller-brandbar{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:space-between!important;gap:6px!important;width:100%!important;margin-bottom:14px!important;min-height:48px!important}
          .seller-brandbar>.seller-brand{display:flex!important;align-items:center!important;gap:5px!important;flex:0 1 42%!important;width:auto!important;min-width:0!important;white-space:nowrap!important;font-size:clamp(9px,2.7vw,11px)!important;letter-spacing:0!important}
          .seller-brandbar>.seller-brand .seller-brand-mark{width:30px!important;height:30px!important;flex:0 0 30px!important}
          .seller-brandbar>.seller-brand .seller-brand-mark:after{width:25px!important;height:25px!important}
          .seller-brandbar>.seller-brand>span:last-child{font-size:inherit!important;white-space:nowrap!important;letter-spacing:0!important}
          .seller-brandbar>.seller-top-actions{display:flex!important;align-items:stretch!important;justify-content:flex-end!important;gap:5px!important;flex:1 1 58%!important;width:auto!important;min-width:0!important;margin:0!important}
          .seller-brandbar>.seller-top-actions>a{display:inline-flex!important;align-items:center!important;justify-content:center!important;flex:1 1 0!important;width:50%!important;min-width:0!important;max-width:none!important;min-height:38px!important;padding:5px 3px!important;font-size:clamp(8px,2.35vw,10px)!important;line-height:1.08!important;white-space:normal!important;text-align:center!important;overflow-wrap:anywhere!important;box-sizing:border-box!important;border-radius:10px!important}
          .seller-reminder{margin-bottom:14px!important;border-radius:16px!important}
          .seller-reminder-toggle{min-height:58px!important;padding:8px 13px!important;gap:10px!important}
          .seller-reminder-toggle>strong{font-size:clamp(15px,4vw,18px)!important;line-height:1.15!important}
          .seller-reminder-icon{flex-basis:28px!important;width:28px!important;height:28px!important;font-size:22px!important}
          .seller-reminder-chevron{font-size:22px!important}
        }
        @media(max-width:360px){
          .seller-brandbar{gap:4px!important}
          .seller-brandbar>.seller-brand{font-size:8.5px!important;gap:4px!important;flex-basis:41%!important}
          .seller-brandbar>.seller-brand .seller-brand-mark{width:27px!important;height:27px!important;flex-basis:27px!important}
          .seller-brandbar>.seller-brand .seller-brand-mark:after{width:23px!important;height:23px!important}
          .seller-brandbar>.seller-top-actions{gap:4px!important;flex-basis:59%!important}
          .seller-brandbar>.seller-top-actions>a{font-size:8px!important;min-height:36px!important;padding:4px 2px!important}
        }

        /* Definitive mobile header fix: remove intrinsic-width pressure and give each item a fixed grid share. */
        @media(max-width:700px){
          .seller-brandbar{display:grid!important;grid-template-columns:minmax(0,34%) minmax(0,66%)!important;align-items:center!important;gap:0!important;width:100%!important;min-width:0!important;overflow:visible!important}
          .seller-brandbar>.seller-brand{display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:4px!important;flex:initial!important;width:100%!important;min-width:0!important;max-width:100%!important;font-size:clamp(8px,2.35vw,10px)!important;letter-spacing:0!important;white-space:nowrap!important;overflow:visible!important}
          .seller-brandbar>.seller-brand .seller-brand-mark{width:27px!important;height:27px!important;flex:0 0 27px!important}
          .seller-brandbar>.seller-brand .seller-brand-mark:after{width:23px!important;height:23px!important}
          .seller-brandbar>.seller-brand>span:last-child{display:block!important;min-width:0!important;max-width:100%!important;overflow:visible!important;white-space:nowrap!important;font-size:inherit!important;letter-spacing:-.35px!important}
          .seller-brandbar>.seller-top-actions{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;align-items:stretch!important;justify-content:stretch!important;gap:5px!important;width:100%!important;min-width:0!important;max-width:100%!important;margin:0!important;flex:initial!important;overflow:visible!important}
          .seller-brandbar>.seller-top-actions>a.top-dashboard-button,.seller-brandbar>.seller-top-actions>a.top-post-button{display:flex!important;align-items:center!important;justify-content:center!important;width:100%!important;min-width:0!important;max-width:100%!important;min-height:40px!important;height:auto!important;padding:5px 3px!important;margin:0!important;box-sizing:border-box!important;font-size:clamp(8px,2.3vw,10px)!important;line-height:1.1!important;white-space:normal!important;overflow-wrap:anywhere!important;word-break:normal!important;text-align:center!important;flex:none!important}
        }
        @media(max-width:380px){
          .seller-brandbar{grid-template-columns:minmax(0,32%) minmax(0,68%)!important}
          .seller-brandbar>.seller-brand{font-size:8px!important;gap:3px!important}
          .seller-brandbar>.seller-brand .seller-brand-mark{width:25px!important;height:25px!important;flex-basis:25px!important}
          .seller-brandbar>.seller-brand .seller-brand-mark:after{width:21px!important;height:21px!important}
          .seller-brandbar>.seller-top-actions{gap:4px!important}
          .seller-brandbar>.seller-top-actions>a.top-dashboard-button,.seller-brandbar>.seller-top-actions>a.top-post-button{min-height:38px!important;padding:4px 2px!important;font-size:8px!important}
        }

        /* Restore the earlier safe mobile arrangement: brand row, then both actions side-by-side. */
        @media(max-width:700px){
          .seller-brandbar{display:flex!important;flex-direction:column!important;align-items:stretch!important;justify-content:flex-start!important;gap:10px!important;width:100%!important;min-width:0!important;margin-bottom:14px!important;overflow:visible!important}
          .seller-brandbar>.seller-brand{display:flex!important;align-items:center!important;align-self:flex-start!important;justify-content:flex-start!important;flex:0 0 auto!important;width:100%!important;max-width:100%!important;min-width:0!important;gap:8px!important;font-size:14px!important;white-space:nowrap!important}
          .seller-brandbar>.seller-brand .seller-brand-mark{width:38px!important;height:38px!important;flex:0 0 38px!important}
          .seller-brandbar>.seller-brand .seller-brand-mark:after{width:32px!important;height:32px!important}
          .seller-brandbar>.seller-top-actions{display:flex!important;flex-direction:row!important;align-items:stretch!important;justify-content:space-between!important;gap:8px!important;width:100%!important;max-width:100%!important;min-width:0!important;flex:0 0 auto!important;margin:0!important;overflow:visible!important}
          .seller-brandbar>.seller-top-actions>a.top-dashboard-button,.seller-brandbar>.seller-top-actions>a.top-post-button{display:inline-flex!important;align-items:center!important;justify-content:center!important;flex:1 1 0!important;width:50%!important;min-width:0!important;max-width:50%!important;min-height:42px!important;height:auto!important;margin:0!important;padding:7px 5px!important;box-sizing:border-box!important;border:1px solid #a855f7!important;border-radius:11px!important;background:#7e22ce!important;color:#fff!important;text-decoration:none!important;font-size:clamp(10px,3vw,12px)!important;font-weight:850!important;line-height:1.12!important;white-space:normal!important;overflow-wrap:normal!important;word-break:normal!important;text-align:center!important;visibility:visible!important;opacity:1!important;position:relative!important;z-index:20!important}
        }
        @media(max-width:380px){
          .seller-brandbar>.seller-brand{font-size:13px!important}
          .seller-brandbar>.seller-top-actions{gap:6px!important}
          .seller-brandbar>.seller-top-actions>a.top-dashboard-button,.seller-brandbar>.seller-top-actions>a.top-post-button{font-size:10px!important;padding:6px 3px!important;min-height:40px!important}
        }

        /* Match the requested compact single-row header: brand left, both actions right. */
        @media(max-width:700px){
          .seller-brandbar{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:space-between!important;gap:5px!important;width:100%!important;min-width:0!important;margin-bottom:14px!important;overflow:visible!important}
          .seller-brandbar>.seller-brand{display:flex!important;align-items:center!important;gap:4px!important;flex:0 1 36%!important;width:36%!important;min-width:0!important;max-width:36%!important;font-size:clamp(8px,2.5vw,11px)!important;letter-spacing:-.2px!important;white-space:nowrap!important}
          .seller-brandbar>.seller-brand .seller-brand-mark{width:28px!important;height:28px!important;flex:0 0 28px!important}
          .seller-brandbar>.seller-brand .seller-brand-mark:after{width:23px!important;height:23px!important}
          .seller-brandbar>.seller-brand>span:last-child{display:block!important;min-width:0!important;max-width:100%!important;white-space:nowrap!important;overflow:visible!important;font-size:inherit!important;letter-spacing:-.35px!important}
          .seller-brandbar>.seller-top-actions{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-end!important;gap:5px!important;flex:1 1 64%!important;width:64%!important;min-width:0!important;max-width:64%!important;margin:0!important}
          .seller-brandbar>.seller-top-actions>a.top-dashboard-button,.seller-brandbar>.seller-top-actions>a.top-post-button{display:inline-flex!important;align-items:center!important;justify-content:center!important;flex:1 1 0!important;width:50%!important;min-width:0!important;max-width:50%!important;min-height:38px!important;padding:5px 3px!important;margin:0!important;box-sizing:border-box!important;border:1px solid #a855f7!important;border-radius:10px!important;background:#7e22ce!important;color:#fff!important;text-decoration:none!important;font-size:clamp(8px,2.25vw,10px)!important;font-weight:850!important;line-height:1.08!important;white-space:normal!important;overflow-wrap:anywhere!important;text-align:center!important;flex-shrink:1!important}
        }
        @media(max-width:380px){
          .seller-brandbar>.seller-brand{flex-basis:34%!important;width:34%!important;max-width:34%!important;font-size:8px!important}
          .seller-brandbar>.seller-brand .seller-brand-mark{width:25px!important;height:25px!important;flex-basis:25px!important}
          .seller-brandbar>.seller-brand .seller-brand-mark:after{width:21px!important;height:21px!important}
          .seller-brandbar>.seller-top-actions{flex-basis:66%!important;width:66%!important;max-width:66%!important;gap:4px!important}
          .seller-brandbar>.seller-top-actions>a.top-dashboard-button,.seller-brandbar>.seller-top-actions>a.top-post-button{min-height:36px!important;padding:4px 2px!important;font-size:8px!important}
        }
        @media(max-width:700px){
          .seller-cover-card{border-radius:16px;margin-bottom:12px}
          .seller-cover-photo{height:clamp(150px,42vw,205px)}
          .seller-cover-actions{right:9px;top:9px;gap:6px}
          .seller-cover-action{min-height:28px;padding:5px 8px;font-size:10px;border-radius:8px}
          .seller-profile-body{margin-top:-31px;padding:0 12px 13px;gap:5px}
          .seller-profile-avatar{width:66px;height:66px;flex-basis:66px;border-width:2px}
          .seller-profile-avatar span{font-size:24px}
          .seller-profile-body h2{font-size:clamp(21px,6vw,26px)}
          .seller-profile-meta{gap:5px 10px;font-size:11px}
        }

        /* Approved mobile heading polish — scoped to phones; desktop remains unchanged. */
        @media(max-width:700px){
          .seller-main{min-width:0!important}
          .seller-brandbar{
            display:flex!important;flex-direction:column!important;align-items:stretch!important;
            justify-content:flex-start!important;gap:12px!important;margin-bottom:16px!important;
          }
          .seller-brandbar>.seller-brand{
            width:100%!important;max-width:100%!important;min-width:0!important;flex:0 0 auto!important;
            gap:10px!important;font-size:18px!important;white-space:normal!important;
          }
          .seller-brandbar>.seller-brand .seller-brand-mark{
            width:42px!important;height:42px!important;min-width:42px!important;flex:0 0 42px!important;
          }
          .seller-brandbar>.seller-brand .seller-brand-mark:after{width:36px!important;height:36px!important}
          .seller-brandbar>.seller-brand .seller-brand-copy{min-width:0!important;gap:3px!important}
          .seller-brandbar>.seller-brand .seller-brand-copy strong{
            font-size:clamp(17px,4.8vw,21px)!important;line-height:1.1!important;letter-spacing:-.35px!important;
          }
          .seller-brandbar>.seller-brand .seller-brand-copy small{font-size:12px!important;line-height:1.25!important}
          .seller-brandbar>.seller-top-actions{
            display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;
            width:100%!important;max-width:100%!important;min-width:0!important;gap:9px!important;
            margin:0!important;flex:0 0 auto!important;
          }
          .seller-brandbar>.seller-top-actions>a.top-post-button{
            width:100%!important;max-width:100%!important;min-width:0!important;min-height:48px!important;
            padding:9px 7px!important;font-size:clamp(12px,3.4vw,14px)!important;
            line-height:1.15!important;white-space:normal!important;overflow-wrap:normal!important;
            border-radius:14px!important;text-align:center!important;
          }
          .seller-reminder{border-radius:17px!important;margin-bottom:14px!important}
          .seller-reminder-toggle{
            min-height:66px!important;padding:12px 15px!important;gap:12px!important;
          }
          .seller-reminder-toggle>strong{
            font-size:clamp(18px,5vw,21px)!important;line-height:1.15!important;letter-spacing:-.25px!important;
          }
          .seller-reminder-icon{font-size:25px!important;flex-basis:32px!important;width:32px!important;height:32px!important}
          .seller-reminder-chevron{font-size:24px!important}
          .seller-collection-share{
            min-height:76px!important;gap:10px!important;padding:12px!important;border-radius:17px!important;
          }
          .seller-collection-share-copy{gap:9px!important;min-width:0!important}
          .seller-collection-share-copy strong{
            font-size:clamp(13px,3.8vw,16px)!important;line-height:1.25!important;
            white-space:normal!important;overflow-wrap:anywhere!important;
          }
          .seller-collection-share button{
            min-height:42px!important;padding:8px 11px!important;font-size:12px!important;
            border-radius:11px!important;flex:0 0 auto!important;
          }
          .my-products-heading{
            align-items:center!important;gap:9px!important;margin:2px 0 13px!important;
          }
          .my-products-heading h2{
            font-size:clamp(24px,6.5vw,29px)!important;line-height:1.1!important;
            letter-spacing:-.45px!important;margin-bottom:5px!important;
          }
          .my-products-heading p{font-size:12px!important;line-height:1.35!important}
          .my-products-heading strong{
            display:inline-flex!important;align-items:center!important;justify-content:center!important;
            min-height:36px!important;padding:7px 12px!important;border-radius:999px!important;
            background:#facc15!important;color:#111827!important;font-size:13px!important;
            line-height:1!important;font-weight:900!important;white-space:nowrap!important;
          }
        }
        @media(max-width:380px){
          .seller-brandbar>.seller-top-actions{gap:6px!important}
          .seller-brandbar>.seller-top-actions>a.top-post-button{font-size:11px!important;padding:8px 4px!important}
          .seller-collection-share-copy strong{font-size:12px!important}
          .seller-collection-share button{font-size:11px!important;padding:7px 8px!important}
          .my-products-heading strong{font-size:12px!important;padding:7px 9px!important}
        }

/* FUTURE SELLER CENTER — isolated to /my-products only */
.seller-layout{min-height:100vh!important;padding:16px!important;color:#f8fafc!important;background:radial-gradient(ellipse at 12% 0%,rgba(109,40,217,.20),transparent 34%),radial-gradient(ellipse at 92% 18%,rgba(37,99,235,.15),transparent 32%),linear-gradient(145deg,#070b18 0%,#0a1022 54%,#080d1b 100%)!important;font-family:Arial,sans-serif!important}
.seller-main{max-width:1320px!important;padding:0 0 34px!important}
.seller-brandbar{padding:8px 4px 14px!important;border-bottom:1px solid rgba(139,92,246,.28)!important;margin-bottom:16px!important}
.seller-brand-mark{border:1px solid rgba(168,85,247,.55)!important;border-radius:10px!important;box-shadow:0 0 18px rgba(124,58,237,.22)}
.seller-brand-copy strong{font-size:17px!important;letter-spacing:.25px!important}.seller-brand-copy small{font-size:11px!important;color:#b9c3d7!important}
.seller-dashboard-link,.seller-brandbar .seller-top-actions a{background:linear-gradient(120deg,#6419b5,#3b1680)!important;border:1px solid #a855f7!important;color:#fff!important;box-shadow:0 0 18px rgba(147,51,234,.18)!important}
.seller-cover-card{border:1px solid rgba(168,85,247,.8)!important;border-radius:22px!important;background:linear-gradient(145deg,#171333,#0c1530 75%)!important;box-shadow:0 12px 32px rgba(0,0,0,.28),0 0 22px rgba(126,34,206,.10)!important}
.seller-cover-photo{height:clamp(190px,25vw,300px)!important;background-color:#171333!important;background-image:linear-gradient(110deg,rgba(9,8,25,.12),rgba(35,12,73,.08)),radial-gradient(ellipse at 75% 35%,rgba(147,51,234,.35),transparent 48%),linear-gradient(120deg,#10091f,#2b1450 55%,#101a35)!important}
.seller-profile-body{flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;gap:14px!important;margin-top:-54px!important;padding:0 18px 18px!important;text-align:left!important}
.seller-profile-avatar{flex:0 0 88px!important;width:88px!important;height:88px!important;border:3px solid #d8b4fe!important;box-shadow:0 0 0 4px rgba(168,85,247,.18),0 0 22px rgba(168,85,247,.28)!important}
.seller-profile-body h2{font-size:clamp(23px,3vw,31px)!important}.seller-profile-meta{justify-content:flex-start!important;color:#cbd5e1!important;font-size:13px!important}
.seller-reminder{border:1px solid #a855f7!important;border-radius:17px!important;background:linear-gradient(110deg,rgba(83,25,148,.45),rgba(24,19,65,.88))!important;box-shadow:0 0 18px rgba(126,34,206,.10)!important}
.seller-reminder-toggle{display:flex!important;align-items:center!important;gap:12px!important;width:100%!important;min-height:66px!important;padding:13px 17px!important;background:transparent!important;color:#f8fafc!important;text-align:left!important}
.seller-reminder-toggle strong{color:#facc15!important;font-size:clamp(17px,2vw,22px)!important}.seller-reminder-icon{color:#facc15!important;font-size:24px!important}.seller-reminder-chevron{margin-left:auto!important;color:#fff!important}
.seller-reminder-content{border-top:1px solid rgba(196,181,253,.18)!important;color:#dbe3f1!important}
.seller-collection-share{border:1px solid rgba(168,85,247,.75)!important;border-radius:17px!important;background:rgba(14,18,42,.88)!important;padding:14px 16px!important;box-shadow:0 8px 24px rgba(0,0,0,.16)!important}
.seller-collection-share-copy strong{font-size:14px!important;color:#f8fafc!important}.seller-collection-share button{background:linear-gradient(120deg,#8b22e8,#5b16b8)!important;border:1px solid #c084fc!important;border-radius:12px!important;box-shadow:0 0 15px rgba(147,51,234,.22)!important}
.stats-grid{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:12px!important;margin:0 0 16px!important}
.stats-grid .stat-card{min-width:0!important;padding:14px!important;border:1px solid rgba(139,92,246,.48)!important;border-radius:16px!important;background:linear-gradient(145deg,rgba(29,26,65,.96),rgba(12,22,48,.96))!important;box-shadow:inset 0 1px rgba(255,255,255,.05),0 8px 22px rgba(0,0,0,.16)!important}
.stats-grid .stat-icon{width:42px!important;height:42px!important;display:grid!important;place-items:center!important;border-radius:50%!important;background:rgba(124,58,237,.22)!important;color:#d8b4fe!important;border:1px solid rgba(192,132,252,.28)!important}
.stats-grid .stat-number{color:#fff!important;font-size:26px!important;margin:0 0 2px!important}.stats-grid .stat-copy strong{color:#dbe4f5!important;font-size:12px!important}
.search-row{gap:10px!important;margin:0 0 17px!important}.search-input,.status-select{min-height:52px!important;border:1px solid #435577!important;border-radius:13px!important;background:#101b31!important;color:#f8fafc!important;box-shadow:inset 0 1px rgba(255,255,255,.04)!important}
.search-input:focus,.status-select:focus{outline:2px solid rgba(168,85,247,.55)!important;outline-offset:1px}.status-select{width:210px!important;min-width:160px!important;flex:0 0 210px!important}
.my-products-heading{align-items:center!important;margin:0 0 15px!important}.my-products-heading h2{font-size:clamp(25px,3vw,34px)!important;letter-spacing:-.7px!important}.my-products-heading p{color:#aebbd0!important}
.my-products-heading strong{padding:10px 16px!important;border-radius:30px!important;background:#facc15!important;color:#101827!important;font-size:15px!important}
.product-list{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:14px!important}
.product-card{min-height:0!important;overflow:hidden!important;border:1px solid rgba(139,92,246,.72)!important;border-radius:18px!important;background:linear-gradient(145deg,#121b35,#0b1429)!important;box-shadow:0 8px 24px rgba(0,0,0,.22)!important}
.product-card:hover{border-color:#c084fc!important;box-shadow:0 10px 28px rgba(109,40,217,.17)!important}
.product-image-wrap{height:190px!important;border-radius:16px 16px 0 0!important;background:linear-gradient(145deg,#f8fafc,#e8eaf2)!important}.product-image-wrap .product-image{object-fit:contain!important;padding:6px!important}
.product-info{gap:7px!important;padding:13px!important;min-height:190px!important}.product-info>span:first-child{align-self:flex-start!important;padding:6px 12px!important;border-radius:30px!important;font-size:11px!important;font-weight:900!important}
.product-info h3{font-size:16px!important;min-height:0!important;line-height:1.28!important}.product-info .product-brand{color:#b9a0f4!important;font-size:10px!important;margin:0!important}
.product-info .product-listing-type{align-self:flex-start!important;border-radius:30px!important;padding:5px 11px!important;background:#087c45!important;color:#fff!important;font-size:10px!important;font-weight:900!important}
.product-info .product-price{color:#facc15!important;font-size:21px!important;font-weight:900!important}.product-info .product-size-groups{min-height:0!important;gap:8px!important}
.product-info .product-size-label{color:#d1d9e8!important;font-size:10px!important}.product-info .product-size-chip{border:1px solid #64748b!important;border-radius:9px!important;background:#15233e!important;color:#fff!important}
.product-card-menu{top:9px!important;right:9px!important;width:36px!important;height:36px!important;border:1px solid #526b91!important;border-radius:11px!important;background:rgba(9,20,40,.92)!important;color:#fff!important}
.product-actions{grid-template-columns:1fr 1fr!important;gap:8px!important;margin:0 12px 12px!important}.product-actions .action-button{min-height:43px!important;border-radius:11px!important;font-size:12px!important}
.product-actions .edit-product-action{background:rgba(18,36,67,.92)!important;border:1px solid #8b9fca!important;color:#e5e7eb!important}
.product-actions .copy-product-action{background:linear-gradient(120deg,#087cf0,#0758c8)!important;border:1px solid #2797ff!important;color:#fff!important}
.product-actions .manage-product-action{display:none!important}.seller-mobile-bottom-nav{display:none}
@media(max-width:760px){
.seller-layout{padding:12px 12px 92px!important}.seller-main{width:100%!important}
.seller-brandbar{gap:7px!important;padding:5px 0 12px!important;margin-bottom:12px!important}
.seller-brandbar>.seller-brand{flex:1 1 auto!important;max-width:none!important;gap:8px!important}
.seller-brandbar>.seller-brand .seller-brand-mark{width:36px!important;height:36px!important;min-width:36px!important;flex-basis:36px!important}
.seller-brandbar>.seller-brand .seller-brand-copy strong{font-size:clamp(12px,3.4vw,16px)!important;letter-spacing:0!important}.seller-brandbar>.seller-brand .seller-brand-copy small{font-size:10px!important}
.seller-brandbar>.seller-top-actions{flex:0 0 auto!important;width:auto!important;min-width:0!important}.seller-brandbar>.seller-top-actions>a{width:auto!important;max-width:none!important;min-height:38px!important;padding:7px 10px!important;font-size:10px!important;white-space:nowrap!important}
.seller-cover-card{border-radius:18px!important;margin-bottom:12px!important}.seller-cover-photo{height:190px!important}
.seller-profile-body{gap:10px!important;margin-top:-43px!important;padding:0 12px 14px!important}.seller-profile-avatar{width:70px!important;height:70px!important;flex-basis:70px!important;border-width:3px!important}
.seller-profile-body h2{font-size:22px!important}.seller-profile-meta{font-size:11px!important;gap:5px 10px!important}.seller-cover-actions{right:9px!important;top:9px!important}
.seller-cover-action{min-height:29px!important;padding:5px 8px!important;font-size:10px!important}
.seller-reminder{margin-bottom:12px!important}.seller-reminder-toggle{min-height:62px!important;padding:11px 13px!important}.seller-reminder-toggle strong{font-size:18px!important}
.seller-reminder-content{padding:12px!important;font-size:12px!important}.seller-collection-share{padding:11px!important;gap:8px!important;margin-bottom:12px!important}
.seller-collection-share-copy{gap:8px!important}.seller-collection-share-copy strong{font-size:12px!important;line-height:1.35!important}
.seller-collection-share button{min-height:40px!important;padding:7px 10px!important;font-size:11px!important}
.stats-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important;margin-bottom:14px!important}
.stats-grid .stat-card{padding:10px!important}.stats-grid .stat-icon{width:34px!important;height:34px!important}.stats-grid .stat-number{font-size:22px!important}.stats-grid .stat-copy strong{font-size:11px!important}
.search-row{gap:8px!important;margin-bottom:14px!important}.search-input,.status-select{min-height:47px!important;padding:9px 10px!important;font-size:12px!important}
.status-select{width:112px!important;min-width:105px!important;flex:0 0 112px!important}
.my-products-heading{gap:8px!important;margin-bottom:12px!important}.my-products-heading h2{font-size:25px!important}.my-products-heading p{font-size:11px!important}
.my-products-heading strong{padding:8px 10px!important;font-size:12px!important}
.product-list{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important}.product-card{border-radius:15px!important}
.product-image-wrap{height:clamp(112px,34vw,150px)!important}.product-info{padding:9px!important;gap:6px!important;min-height:178px!important}
.product-info>span:first-child{padding:5px 8px!important;font-size:9px!important}.product-info h3{font-size:13px!important;line-height:1.25!important}
.product-info .product-brand{font-size:9px!important}.product-info .product-price{font-size:17px!important}
.product-info .product-size-groups{gap:6px!important}.product-info .product-size-label{flex-basis:45px!important;font-size:9px!important}
.product-info .product-size-track{gap:4px!important}.product-info .product-size-chip{min-width:28px!important;padding:4px 6px!important;font-size:9px!important}
.product-actions{grid-template-columns:1fr!important;gap:6px!important;margin:0 8px 9px!important}.product-actions .action-button{min-height:37px!important;padding:7px 5px!important;font-size:10px!important}
.seller-mobile-bottom-nav{position:fixed!important;left:0!important;right:0!important;bottom:0!important;z-index:1000!important;display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:2px!important;padding:8px 5px calc(8px + env(safe-area-inset-bottom))!important;border-top:1px solid rgba(168,85,247,.48)!important;background:rgba(7,12,28,.96)!important;backdrop-filter:blur(16px)!important;box-shadow:0 -8px 28px rgba(0,0,0,.3)!important}
.seller-mobile-bottom-nav a{display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:3px!important;min-width:0!important;min-height:52px!important;padding:5px 2px!important;border:1px solid transparent!important;border-radius:13px!important;color:#dbe4f5!important;text-decoration:none!important;font-size:9px!important;font-weight:800!important;line-height:1.1!important}
.seller-mobile-bottom-nav a span:first-child{font-size:20px!important;line-height:1!important}.seller-mobile-bottom-nav a[aria-current="page"]{border-color:#a855f7!important;background:linear-gradient(145deg,#7623c4,#45118b)!important;color:#fff!important;box-shadow:0 0 16px rgba(147,51,234,.25)!important}
}
@media(min-width:761px){.seller-mobile-bottom-nav{display:none!important}.seller-layout{padding:20px 24px 40px!important}.seller-profile-body{padding-bottom:20px!important}}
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
        <header className="seller-brandbar seller-brandbar-rebuilt" style={{display:"flex",flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:"12px",width:"100%",minHeight:"52px",margin:"0 auto 16px",padding:"0",background:"transparent",border:"0",boxShadow:"none",boxSizing:"border-box"}}>
          <Link href="/" className="seller-brand" aria-label="SOLE MARKET PH home" style={{display:"flex",flexDirection:"row",alignItems:"center",justifyContent:"flex-start",gap:"10px",flex:"0 1 auto",minWidth:"0",color:"#fff",textDecoration:"none",whiteSpace:"nowrap"}}>
            <span className="seller-brand-mark" aria-hidden="true" style={{display:"grid",placeItems:"center",width:"44px",height:"44px",minWidth:"44px",flex:"0 0 44px",background:"#050b18"}} />
            <span className="seller-brand-copy" style={{display:"flex",flexDirection:"column",alignItems:"flex-start",justifyContent:"center",gap:"3px",minWidth:"0",whiteSpace:"nowrap",lineHeight:"1.2"}}><strong style={{display:"block",color:"#fff",fontFamily:"Arial,sans-serif",fontSize:"16px",fontWeight:900,letterSpacing:".1px",lineHeight:"1.2"}}>SOLE MARKET PH</strong><small style={{display:"block",color:"#cbd5e1",fontFamily:"Arial,sans-serif",fontSize:"11px",fontWeight:500,lineHeight:"1.3"}}>Built for the sneaker community</small></span>
          </Link>
          <div className="seller-top-actions" style={{display:"flex",flexDirection:"row",alignItems:"center",justifyContent:"flex-end",gap:"9px",flex:"0 0 auto",minWidth:"max-content",marginLeft:"auto",visibility:"visible",opacity:1,position:"relative",zIndex:50}}>
            <Link href="/" className="top-post-button" style={{display:"inline-flex",visibility:"visible",opacity:1,position:"relative",zIndex:51,alignItems:"center",justifyContent:"center",gap:"6px",minHeight:"42px",padding:"9px 15px",boxSizing:"border-box",border:"1px solid #a855f7",borderRadius:"11px",background:"#7e22ce",color:"#fff",fontFamily:"Arial,sans-serif",fontSize:"13px",fontWeight:850,lineHeight:1.2,textDecoration:"none",whiteSpace:"nowrap",boxShadow:"0 5px 14px rgba(126,34,206,.24)"}}>← Back to Marketplace</Link>
          </div>
        </header>
        <section className="seller-cover-card" aria-label="Seller profile">
          <div className="seller-cover-photo" style={sellerProfile?.cover_image_url ? { backgroundImage: `url("${sellerProfile.cover_image_url}")` } : undefined}>
            <div className="seller-cover-actions">
              <input
                className="seller-cover-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-label="Choose seller cover photo"
                onChange={event => { const file = event.currentTarget.files?.[0]; if (file) void uploadSellerCover(file); event.currentTarget.value = ""; }}
              />
              <button type="button" className="seller-cover-action" disabled={coverBusy} onClick={() => {
                const input = document.querySelector<HTMLInputElement>(".seller-cover-file");
                input?.click();
              }}><span aria-hidden="true">▧</span> {coverBusy ? "Uploading…" : "Change Cover"}</button>
              <Link href="/settings" className="seller-cover-action"><span aria-hidden="true">✎</span> Edit Profile</Link>
            </div>
          </div>
          <div className="seller-profile-body">
            <div className="seller-profile-avatar">
              {sellerProfile?.avatar_url
                ? <img src={sellerProfile.avatar_url} alt="Your seller profile" />
                : <span>{(sellerProfile?.display_name || "S").slice(0,1).toUpperCase()}</span>}
            </div>
            <h2>{sellerProfile?.display_name || "SOLE MARKET PH Seller"}</h2>
            <div className="seller-profile-meta">
              <span><span aria-hidden="true">⌖</span> {sellerProfile?.location || "Location not set"}</span>
              {sellerProfile?.contact_phone && <a href={`tel:${sellerProfile.contact_phone.replace(/[^0-9+]/g, "")}`}><span aria-hidden="true">☎</span> {sellerProfile.contact_phone}</a>}
            </div>
          </div>
        </section>

        <section className={sellerReminderOpen ? "seller-reminder is-open" : "seller-reminder"}>
          <button
            type="button"
            className="seller-reminder-toggle"
            aria-expanded={sellerReminderOpen}
            onClick={() => setSellerReminderOpen(open => !open)}
          >
            <span aria-hidden="true" className="seller-reminder-icon">▤</span>
            <strong>Seller Reminder</strong>
            <span aria-hidden="true" className="seller-reminder-chevron">{sellerReminderOpen ? "⌃" : "⌄"}</span>
          </button>
          <div className="seller-reminder-content" role="note">
            <span aria-hidden="true" className="seller-reminder-desktop-icon">▤</span>
            <div>
              Keep your product listings accurate and up to date. Regularly update your stock, available sizes, and product details. This helps maintain buyer trust, avoid order issues, and ensure a smooth transaction.
            </div>
          </div>
        </section>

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

        <div className="my-products-heading">
          <div>
            <h2>My Products</h2>
            <p>Manage and update your seller listings.</p>
          </div>
          <strong>{filteredProducts.length} {filteredProducts.length===1?"product":"products"}</strong>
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
                      <div className="product-size-row" key={group.label + "-" + groupIndex}>
                        <span className="product-size-label">{group.label}</span>
                        <div className="product-size-track" aria-label={group.label + " sizes"}>
                          {group.values.map((size, sizeIndex) => (
                            <span className="product-size-chip" key={size + "-" + sizeIndex}>{size}</span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="product-actions">
                  <button
                    className="action-button edit-product-action"
                    onClick={() => openProductEditor(product)}
                    type="button"
                  >
                    ✎ Edit Product
                  </button>
                  <button
                    className="action-button copy-product-action"
                    type="button"
                    onClick={() => { setProductToolsProduct(product); setProductToolsTab("image"); setProductTextCopied(false); setProductCaptionDraft(buildProductCaption(product)); setEditingProductCaption(false); setManageOpenId(null); }}
                  >
                    ▧ Copy Product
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
                  <div className="product-manage-menu" role="menu" aria-label={"Manage " + product.title}>
                    <button type="button" role="menuitem" className="manage-menu-item" onClick={() => openPhotoEditor(product)}>
                      <span aria-hidden="true">▧</span><span><strong>Edit Photos</strong></span>
                    </button>
                    <button type="button" role="menuitem" className="manage-menu-item" onClick={() => { setManageOpenId(null); openProductEditor(product); }}>
                      <span aria-hidden="true">✎</span><span><strong>Edit Product</strong></span>
                    </button>
                    <button type="button" role="menuitem" className="manage-menu-item" onClick={() => { setProductToolsProduct(product); setProductToolsTab("image"); setProductTextCopied(false); setProductCaptionDraft(buildProductCaption(product)); setEditingProductCaption(false); setManageOpenId(null); }}>
                      <span aria-hidden="true">▧</span><span><strong>Copy Product</strong></span>
                    </button>
                    <button type="button" role="menuitem" className="manage-menu-item" onClick={() => openListingTypeEditor(product)}>
                      <span aria-hidden="true">↻</span><span><strong>Change Status</strong></span>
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

                    {product.status === "rejected" && (
                      <Link role="menuitem" className="manage-menu-item" href="/support" onClick={() => setManageOpenId(null)}>
                        <span aria-hidden="true">ⓘ</span><span><strong>Get Rejection Help</strong><small>Contact Support about this rejected listing</small></span>
                      </Link>
                    )}
                    <button type="button" role="menuitem" className="manage-menu-item manage-delete-item" disabled={actionBusy} onClick={() => { setManageOpenId(null); void deleteProduct(product.id); }}>
                      <span aria-hidden="true">⌫</span><span><strong>Delete Product</strong></span>
                    </button>
                  </div>
                )}

                {photoEditorProduct?.id === product.id && typeof document !== "undefined" && createPortal(
                  <div className="photo-edit-backdrop" onClick={() => { setPhotoEditorProduct(null); setPhotoDraft([]); }}>
                  <section className="photo-edit-panel" role="dialog" aria-modal="true" aria-label="Edit product photos" onClick={event => event.stopPropagation()}>
                    <div className="photo-edit-heading">
                      <div><strong>Edit Photos</strong><small>Add, replace, or remove product photos</small></div>
                      <button type="button" onClick={() => { setPhotoEditorProduct(null); setPhotoDraft([]); }}>×</button>
                    </div>
                    <div className="photo-edit-grid">
                      {photoDraft.map((photo, index) => (
                        <div className="photo-edit-item" key={photo.storage_path || photo.image_url}>
                          <img src={photo.image_url} alt={"Product photo " + (index + 1)} />
                          <button type="button" aria-label="Remove photo" onClick={() => removePhotoDraft(index)}>×</button>
                          {index === 0 && <span>Cover</span>}
                        </div>
                      ))}
                      <label className="photo-upload-tile">
                        <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={event => { addPhotoFiles(event.target.files); event.currentTarget.value = ""; }} />
                        <strong>＋</strong><span>Upload Photo</span><small>JPG, PNG, WEBP · Max 5MB</small>
                      </label>
                    </div>
                    <div className="photo-edit-actions">
                      <button type="button" onClick={() => { setPhotoEditorProduct(null); setPhotoDraft([]); }}>Cancel</button>
                      <button type="button" disabled={actionBusy} onClick={() => void saveProductPhotos()}>{actionBusy ? "Saving..." : "Save Photos"}</button>
                    </div>
                  </section>
                  </div>,
                  document.body
                )}


              </article>
            ))}
          </div>
        )}
      {editing && typeof document !== "undefined" && createPortal(
        <div
          onClick={() => setEditing(null)}
          style={{position:"fixed",inset:0,zIndex:100000,background:"rgba(3,7,18,.82)",backdropFilter:"blur(8px)",display:"flex",alignItems:"center",justifyContent:"center",padding:"16px",overflowY:"auto"}}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Edit Product"
            onClick={event => event.stopPropagation()}
            style={{width:"min(760px,100%)",maxHeight:"92vh",overflowY:"auto",border:"1px solid #a855f7",borderRadius:22,background:"linear-gradient(145deg,#171333,#0b1022)",color:"#f8fafc",boxShadow:"0 24px 80px rgba(0,0,0,.55)",padding:"clamp(14px,3vw,18px)",boxSizing:"border-box"}}
          >
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,marginBottom:16}}>
              <div>
                <div style={{fontSize:20,fontWeight:900,letterSpacing:"-.3px"}}>✎ Edit Product</div>
                <div style={{fontSize:12,color:"#c4b5fd",marginTop:4}}>Update your product details anytime.</div>
              </div>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close Edit Product" style={{width:36,height:36,flexShrink:0,border:"1px solid #6b4b9b",borderRadius:10,background:"#21183b",color:"#fff",fontSize:24,cursor:"pointer",lineHeight:1}}>×</button>
            </div>

            <div style={{display:"flex",alignItems:"center",gap:12,padding:12,marginBottom:16,border:"1px solid rgba(232,121,249,.55)",borderRadius:14,background:"rgba(8,5,24,.58)",minWidth:0}}>
              {editing.image_url ? (
                <img src={editing.image_url} alt={editing.title} style={{width:68,height:68,flexShrink:0,objectFit:"contain",borderRadius:10,background:"#fff"}} />
              ) : (
                <div style={{width:68,height:68,flexShrink:0,display:"grid",placeItems:"center",fontSize:30,background:"#27203e",borderRadius:10}}>👟</div>
              )}
              <div style={{minWidth:0}}>
                <div style={{fontSize:10,fontWeight:900,color:"#c084fc",letterSpacing:".8px"}}>EDITING THIS PRODUCT</div>
                <div style={{fontSize:15,fontWeight:850,marginTop:4,overflowWrap:"anywhere"}}>{editing.title}</div>
                <div style={{fontSize:12,color:"#cbd5e1",marginTop:3}}>{editing.brand || "Brand not set"} · Size {editing.size || "N/A"}</div>
              </div>
            </div>

            <form onSubmit={saveProduct}>
              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,260px),1fr))",gap:12}}>
                {[
                  ["Product Title", "title"],
                  ["Brand", "brand"],
                  ["Messenger URL", "messenger_url"]
                ].map(([label, field]) => (
                  <label key={field} style={{display:"block",minWidth:0,fontWeight:800,fontSize:13,color:"#f8fafc",lineHeight:1.4}}>
                    {label}
                    <input
                      required={field === "title"}
                      value={(editing[field as keyof Product] as string) || ""}
                      onChange={e => setEditing({...editing,[field]:e.target.value})}
                      style={{display:"block",width:"100%",padding:"11px 12px",marginTop:6,border:"1px solid #51416f",borderRadius:9,boxSizing:"border-box",fontSize:14,background:"#0b1022",color:"#fff",outlineColor:"#c084fc"}}
                    />
                  </label>
                ))}
                <label style={{display:"block",minWidth:0,fontWeight:800,fontSize:13,color:"#f8fafc",lineHeight:1.4}}>
                  Men's Size (US)
                  <input value={getEditableSizeGroup(editing.size, "Men")} onChange={e=>setEditing({...editing,size:updateEditableSizeGroup(editing.size,"Men",e.target.value)})} placeholder="Example: 4, 4.5, 5, 5.5" style={{display:"block",width:"100%",padding:"11px 12px",marginTop:6,border:"1px solid #51416f",borderRadius:9,boxSizing:"border-box",fontSize:14,background:"#0b1022",color:"#fff"}} />
                </label>
                <label style={{display:"block",minWidth:0,fontWeight:800,fontSize:13,color:"#f8fafc",lineHeight:1.4}}>
                  Women's Size (US)
                  <input value={getEditableSizeGroup(editing.size, "Women")} onChange={e=>setEditing({...editing,size:updateEditableSizeGroup(editing.size,"Women",e.target.value)})} placeholder="Example: 5, 5.5, 6, 6.5" style={{display:"block",width:"100%",padding:"11px 12px",marginTop:6,border:"1px solid #51416f",borderRadius:9,boxSizing:"border-box",fontSize:14,background:"#0b1022",color:"#fff"}} />
                </label>
                <label style={{display:"block",minWidth:0,fontWeight:800,fontSize:13,color:"#f8fafc",lineHeight:1.4}}>
                  SRP / Original Price (PHP) — Optional
                  <input type="number" min="0.01" step="0.01" value={editing.srp_price ?? ""} onChange={e=>setEditing({...editing,srp_price:e.target.value===""?null:Number(e.target.value)})} placeholder="Leave blank to hide SRP" style={{display:"block",width:"100%",padding:"11px 12px",marginTop:6,border:"1px solid #51416f",borderRadius:9,boxSizing:"border-box",fontSize:14,background:"#0b1022",color:"#fff"}} />
                  <small style={{display:"block",color:"#a78bfa",fontWeight:500,marginTop:4}}>Must be higher than the selling price.</small>
                </label>
                <label style={{display:"block",minWidth:0,fontWeight:800,fontSize:13,color:"#f8fafc",lineHeight:1.4}}>
                  Selling Price (PHP)
                  <input type="number" min="1" required value={editing.price} onChange={e=>setEditing({...editing,price:Number(e.target.value)})} style={{display:"block",width:"100%",padding:"11px 12px",marginTop:6,border:"1px solid #51416f",borderRadius:9,boxSizing:"border-box",fontSize:14,background:"#0b1022",color:"#fff"}} />
                </label>
              </div>
              <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:18}}>
                <button type="submit" style={{flex:"1 1 180px",padding:"12px 18px",border:0,borderRadius:10,background:"linear-gradient(110deg,#ec4899 0%,#c026d3 48%,#7c3aed 100%)",color:"#fff",fontWeight:900,cursor:"pointer",fontSize:14}}>Save Changes</button>
                <button type="button" onClick={() => setEditing(null)} style={{flex:"1 1 120px",padding:"12px 18px",border:"1px solid #6b4b9b",borderRadius:10,background:"#21183b",color:"#fff",fontWeight:800,cursor:"pointer",fontSize:14}}>Cancel</button>
              </div>
              <p style={{fontSize:11,color:"#a1a1aa",marginBottom:0,marginTop:12}}>After saving, this listing will be sent for admin review again.</p>
            </form>
          </section>
        </div>,
        document.body
      )}
      {productToolsProduct && typeof document !== "undefined" && createPortal(
        <div onClick={() => setProductToolsProduct(null)} style={{position:"fixed",inset:0,zIndex:99999,background:"rgba(3,7,18,.82)",backdropFilter:"blur(8px)",display:"flex",alignItems:"center",justifyContent:"center",padding:"16px",overflowY:"auto"}}>
          <section role="dialog" aria-modal="true" aria-label="Product tools" onClick={event => event.stopPropagation()} style={{width:"min(960px,100%)",maxHeight:"92vh",overflowY:"auto",border:"1px solid #a855f7",borderRadius:22,background:"linear-gradient(145deg,#171333,#0b1022)",color:"#f8fafc",boxShadow:"0 24px 80px rgba(0,0,0,.55)",padding:18}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,marginBottom:16}}>
              <div style={{display:"flex",alignItems:"center",gap:10,fontSize:20,fontWeight:900}}>◇ Product Tools</div>
              <button type="button" onClick={() => setProductToolsProduct(null)} aria-label="Close Product Tools" style={{border:0,background:"transparent",color:"#fff",fontSize:28,cursor:"pointer"}}>×</button>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:10,marginBottom:16}}>
              <button type="button" onClick={() => setProductToolsTab("image")} style={{padding:"12px 8px",borderRadius:12,border:productToolsTab==="image"?"1px solid #c084fc":"1px solid #6b4b9b",background:productToolsTab==="image"?"linear-gradient(135deg,#7e22ce,#5b21b6)":"#17152b",color:"#fff",fontWeight:800}}>▧ Product Image</button>
              <button type="button" onClick={() => setProductToolsTab("text")} style={{padding:"12px 8px",borderRadius:12,border:productToolsTab==="text"?"1px solid #c084fc":"1px solid #6b4b9b",background:productToolsTab==="text"?"linear-gradient(135deg,#7e22ce,#5b21b6)":"#17152b",color:"#fff",fontWeight:800}}>▤ Product Text</button>
            </div>
            {productToolsTab === "text" ? (
              <div style={{border:"1px solid #a855f7",borderRadius:16,padding:14,background:"#101329"}}>
                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,flexWrap:"wrap",marginBottom:10}}>
                  <div style={{fontWeight:900,fontSize:17}}>Generated Caption (Copy Text)</div>
                  <button type="button" onClick={() => setEditingProductCaption(value => !value)} style={{padding:"9px 13px",border:"1px solid #c084fc",borderRadius:10,background:"#24133f",color:"#fff",fontWeight:850,cursor:"pointer",whiteSpace:"nowrap"}}>{editingProductCaption ? "✓ Done Editing" : "✎ Edit Text"}</button>
                </div>
                {editingProductCaption ? (
                  <textarea aria-label="Edit generated product caption" value={productCaptionDraft} onChange={event => setProductCaptionDraft(event.target.value)} rows={12} style={{display:"block",width:"100%",boxSizing:"border-box",resize:"vertical",whiteSpace:"pre-wrap",fontFamily:"inherit",fontSize:15,lineHeight:1.65,margin:0,padding:14,borderRadius:12,background:"#080d1d",border:"1px solid #a855f7",color:"#f8fafc"}} />
                ) : (
                  <pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",fontFamily:"inherit",fontSize:15,lineHeight:1.65,margin:0,padding:14,borderRadius:12,background:"#080d1d",border:"1px solid #3b3157",color:"#f8fafc"}}>{productCaptionDraft}</pre>
                )}
                <button type="button" onClick={() => void copyGeneratedProductText()} style={{width:"100%",marginTop:14,padding:14,border:0,borderRadius:12,background:"linear-gradient(135deg,#9333ea,#6b21a8)",color:"#fff",fontWeight:900,fontSize:16,cursor:"pointer"}}>▣ {productTextCopied ? "Copied!" : "Copy Text"}</button>
              </div>
            ) : (
              <div style={{border:"1px solid #a855f7",borderRadius:16,padding:14,background:"#101329"}}>
                <div style={{fontWeight:900,fontSize:17,marginBottom:10}}>Product Image Preview</div>
                <div style={{maxWidth:520,margin:"0 auto",borderRadius:14,overflow:"hidden",background:"#fff",color:"#111827",textAlign:"center",padding:"18px 16px 14px",border:"5px solid #6b21a8",backgroundImage:"linear-gradient(135deg,#fff 0%,#f8fafc 72%,#ede9fe 100%)"}}>
                  <div style={{fontSize:"clamp(24px,5vw,42px)",fontWeight:1000,fontStyle:"italic",letterSpacing:-1}}>{productToolsProduct.title}</div>
                  {productToolsProduct.image_url && <img src={productToolsProduct.image_url} alt={productToolsProduct.title} crossOrigin="anonymous" style={{width:"100%",height:230,objectFit:"contain",display:"block",margin:"8px auto"}} />}
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginTop:10}}>
                    <div style={{background:"#5b21b6",color:"#fff",padding:8,fontWeight:900}}>PRICE<br/><span style={{fontSize:24,color:"#ffdf00"}}>₱{Number(productToolsProduct.price).toLocaleString("en-PH")}</span></div>
                    {productToolsProduct.srp_price ? <div style={{background:"#111827",color:"#fff",padding:8,fontWeight:900}}>SRP<br/><span style={{fontSize:22,textDecoration:"line-through"}}>₱{Number(productToolsProduct.srp_price).toLocaleString("en-PH")}</span></div> : <div style={{background:"#111827",color:"#fff",padding:8,fontWeight:900,display:"grid",placeItems:"center"}}>SOLE EVERYDAY</div>}
                  </div>
                  <div style={{marginTop:12,fontWeight:900,color:"#5b21b6",letterSpacing:1}}>SIZE AVAILABLE</div>
                  <div style={{marginTop:6,fontSize:14,fontWeight:800}}>{getSizeGroups(productToolsProduct.size).map(group => `${group.label}: ${group.values.join(" · ")}`).join("  |  ")}</div>
                  <div style={{display:"inline-block",marginTop:14,padding:"8px 24px",borderRadius:30,background:productToolsProduct.listing_type==="pre_order"?"#16a34a":"#15803d",color:"#fff",fontWeight:900}}>{productToolsProduct.listing_type==="pre_order"?"PRE-ORDER":"ON-HAND"}</div>
                  <div style={{marginTop:14,fontSize:10,color:"#475569"}}> <span style={{display:"inline-block",borderRadius:5,background:"#050b18",color:"#fff",padding:"4px 7px",fontWeight:900}}>SM</span> </div>
                </div>
                <button type="button" disabled={productImageDownloading} onClick={() => void downloadGeneratedProductImage()} style={{width:"100%",marginTop:14,padding:14,border:0,borderRadius:12,background:"linear-gradient(135deg,#9333ea,#6b21a8)",color:"#fff",fontWeight:900,fontSize:16,cursor:productImageDownloading?"wait":"pointer",opacity:productImageDownloading?.65:1}}>⬇ {productImageDownloading ? "Preparing PNG..." : "Download Image"}</button>
                <button type="button" onClick={() => setProductToolsTab("text")} style={{width:"100%",marginTop:12,padding:13,border:"1px solid #a855f7",borderRadius:12,background:"#21133d",color:"#fff",fontWeight:900,cursor:"pointer"}}>Go to Copy Text →</button>
              </div>
            )}
          </section>
        </div>,
        document.body
      )}
      
        <nav className="seller-mobile-bottom-nav" aria-label="Seller navigation">
          <Link href="/dashboard"><span aria-hidden="true">⌂</span><span>Dashboard</span></Link>
          <Link href="/my-products" aria-current="page"><span aria-hidden="true">◇</span><span>My Products</span></Link>
          <Link href="/seller"><span aria-hidden="true">＋</span><span>Post Product</span></Link>
          <Link href="/subscription"><span aria-hidden="true">♛</span><span>Subscription</span></Link>
          <Link href="/settings"><span aria-hidden="true">⚙</span><span>Settings</span></Link>
        </nav>
</main>
    </div>
  );
}