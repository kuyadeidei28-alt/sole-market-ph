"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import AccountMenu from "@/app/account-menu";

type BulkPost = {
  id: string;
  supplier_id: string;
  supplier_name: string;
  supplier_avatar_url: string | null;
  supplier_location?: string | null;
  supplier_contact_url: string | null;
  supplier_messenger_url?: string | null;
  supplier_contact_phone?: string | null;
  supplier_contact_email?: string | null;
  supplier_contact_viber_url?: string | null;
  supplier_contact_instagram_url?: string | null;
  caption: string;
  product_title: string;
  brand: string | null;
  price_from: number | null;
  minimum_order_qty: number;
  fulfillment_type: "on_hand" | "pre_order";
  image_urls: string[];
  created_at: string;
};
type BulkComment = { id: string; post_id: string; author_name: string; body: string; created_at: string };

export default function BulkOrdersPage() {
  const [posts, setPosts] = useState<BulkPost[]>([]);
  const [comments, setComments] = useState<Record<string, BulkComment[]>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [userId, setUserId] = useState<string | null>(null);
  const [supplierApproved, setSupplierApproved] = useState(false);
  const [sellerVerified, setSellerVerified] = useState(false);
  const [supplierName, setSupplierName] = useState("");
  const [supplierAvatarUrl, setSupplierAvatarUrl] = useState<string | null>(null);
  const [supplierContactUrl, setSupplierContactUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [showComposer, setShowComposer] = useState(false);
  const [caption, setCaption] = useState("");
  const [productTitle, setProductTitle] = useState("");
  const [brand, setBrand] = useState("");
  const [priceFrom, setPriceFrom] = useState("");
  const [minimumQty, setMinimumQty] = useState("1");
  const [fulfillment, setFulfillment] = useState<"on_hand" | "pre_order">("on_hand");
  const [photos, setPhotos] = useState<File[]>([]);
  const [publishing, setPublishing] = useState(false);
  const [search, setSearch] = useState("");
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatConversations, setChatConversations] = useState<{id:string;participant_one:string;participant_two:string;updated_at:string}[]>([]);
  const [chatMessages, setChatMessages] = useState<{id:string;conversation_id:string;sender_id:string;recipient_id:string;body:string;created_at:string;read_at:string|null}[]>([]);
  const [chatSellers, setChatSellers] = useState<{id:string;display_name:string|null;avatar_url:string|null}[]>([]);
  const [activeChatId, setActiveChatId] = useState<string|null>(null);
  const [chatDraft, setChatDraft] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatSearch, setChatSearch] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  async function loadPopupChats() {
    if (!supabase || !userId) return;
    const [{ data: conversations, error: conversationsError }, { data: people }, { data: messages }] = await Promise.all([
      supabase.from("bulk_chat_conversations").select("*").or("participant_one.eq."+userId+",participant_two.eq."+userId).order("updated_at", { ascending: false }),
      supabase.rpc("list_bulk_chat_sellers"),
      supabase.from("bulk_chat_messages").select("*").or("sender_id.eq."+userId+",recipient_id.eq."+userId).order("created_at", { ascending: true }).limit(500)
    ]);
    if (conversationsError) { setPageError(conversationsError.message); return; }
    setChatConversations((conversations || []) as typeof chatConversations);
    setChatSellers(((people || []) as typeof chatSellers).filter(person => person.id !== userId));
    setChatMessages((messages || []) as typeof chatMessages);
  }

  async function openSoleTalk(sellerId?: string) {
    if (!userId) { window.location.href = "/login?next=/bulk-orders"; return; }
    setChatOpen(true);
    await loadPopupChats();
    if (!sellerId || sellerId === userId || !supabase) return;
    setChatBusy(true);
    const pair = [userId, sellerId].sort();
    let { data, error } = await supabase.from("bulk_chat_conversations").select("*").eq("participant_one", pair[0]).eq("participant_two", pair[1]).maybeSingle();
    if (!data && !error) {
      const created = await supabase.from("bulk_chat_conversations").insert({ participant_one: pair[0], participant_two: pair[1] }).select("*").single();
      data = created.data;
      error = created.error;
    }
    if (error) setPageError(error.message);
    if (data) {
      setActiveChatId(data.id);
      await loadPopupChats();
    }
    setChatBusy(false);
  }

  async function sendPopupMessage() {
    if (!supabase || !userId || !activeChatId || !chatDraft.trim()) return;
    const conversation = chatConversations.find(item => item.id === activeChatId);
    if (!conversation) return;
    const recipientId = conversation.participant_one === userId ? conversation.participant_two : conversation.participant_one;
    setChatBusy(true);
    const { data, error } = await supabase.from("bulk_chat_messages").insert({
      conversation_id: activeChatId, sender_id: userId, recipient_id: recipientId, body: chatDraft.trim()
    }).select("*").single();
    if (error) setPageError(error.message);
    else {
      setChatMessages(current => [...current, data as typeof chatMessages[number]]);
      setChatDraft("");
      await supabase.from("bulk_chat_conversations").update({ updated_at: new Date().toISOString() }).eq("id", activeChatId);
      await loadPopupChats();
    }
    setChatBusy(false);
  }

  async function loadFeed() {
    if (!supabase) { setPageError("Marketplace connection is unavailable."); setLoading(false); return; }
    setLoading(true);
    setPageError("");
    const [{ data: auth }, { data, error }] = await Promise.all([
      supabase.auth.getUser(),
      supabase.from("bulk_order_posts").select("*").eq("status", "published").order("created_at", { ascending: false }).limit(60)
    ]);
    const user = auth.user;
    setUserId(user?.id ?? null);
    if (user) {
      const { data: application, error: applicationError } = await supabase.from("bulk_supplier_applications")
        .select("contact_person,status,facebook_url,instagram_url,other_store_url")
        .eq("applicant_id", user.id)
        .eq("status", "approved")
        .maybeSingle();
      if (applicationError) {
        console.error("Bulk supplier approval lookup failed:", applicationError);
        setPageError("We couldn't verify your supplier approval. Please refresh or contact support. (" + applicationError.message + ")");
      }
      const { data: sellerProfile, error: sellerProfileError } = await supabase.from("profiles")
        .select("display_name,avatar_url")
        .eq("id", user.id)
        .maybeSingle();
      if (sellerProfileError) {
        console.error("Seller profile lookup failed for Bulk Orders:", sellerProfileError);
        setPageError("We couldn't load your Seller Profile. Please refresh and try again.");
      }
      setSupplierApproved(!applicationError && !!application);
      const { data: verification } = await supabase.from("seller_verifications").select("status").eq("seller_id", user.id).maybeSingle();
      setSellerVerified(!!application && verification?.status === "verified");
      if (application && verification?.status === "verified") {
        const { count } = await supabase.from("bulk_chat_messages").select("id", { count: "exact", head: true }).eq("recipient_id", user.id).is("read_at", null);
        setUnreadChatCount(count || 0);
      } else { setUnreadChatCount(0); }
      setSupplierName(sellerProfile?.display_name?.trim() || "");
      setSupplierAvatarUrl(sellerProfile?.avatar_url || null);
      setSupplierContactUrl(application?.facebook_url || application?.instagram_url || application?.other_store_url || null);
    } else {
      setSupplierApproved(false);
      setSellerVerified(false);
      setUnreadChatCount(0);
      setSupplierName("");
      setSupplierAvatarUrl(null);
      setSupplierContactUrl(null);
    }
    if (error) setPageError(error.message);
    let rows = (data || []) as BulkPost[];
    if (rows.length) {
      const supplierIds = Array.from(new Set(rows.map(post => post.supplier_id).filter(Boolean)));
      const [{ data: supplierProfiles, error: supplierProfilesError }, { data: publicContacts, error: publicContactsError }] = await Promise.all([
        supabase.from("profiles").select("id,display_name,avatar_url,location").in("id", supplierIds),
        supabase.rpc("public_seller_avatars", { p_seller_ids: supplierIds })
      ]);
      if (publicContactsError) console.warn("Could not load seller contact options for Bulk Orders:", publicContactsError);
      type PublicSellerContact = {
        seller_id: string;
        messenger_url?: string | null;
        contact_phone?: string | null;
        contact_email?: string | null;
        contact_viber_url?: string | null;
        contact_instagram_url?: string | null;
      };
      const contactBySeller = new Map<string, PublicSellerContact>(
        ((publicContacts || []) as PublicSellerContact[]).map(contact => [contact.seller_id, contact])
      );
      if (supplierProfilesError) {
        console.warn("Could not load supplier profile details for Bulk Orders:", supplierProfilesError);
      }
      const profileById = new Map((supplierProfiles || []).map(profile => [profile.id, profile]));
      rows = rows.map(post => {
        const profile = profileById.get(post.supplier_id);
        const contact = contactBySeller.get(post.supplier_id);
        return {
          ...post,
          supplier_name: profile?.display_name?.trim() || post.supplier_name,
          supplier_avatar_url: profile?.avatar_url || post.supplier_avatar_url || null,
          supplier_location: profile?.location || null,
          supplier_messenger_url: contact?.messenger_url || null,
          supplier_contact_phone: contact?.contact_phone || null,
          supplier_contact_email: contact?.contact_email || null,
          supplier_contact_viber_url: contact?.contact_viber_url || null,
          supplier_contact_instagram_url: contact?.contact_instagram_url || null
        };
      });
    }
    setPosts(rows);
    if (rows.length) {
      const { data: commentRows } = await supabase.from("bulk_order_comments").select("*")
        .in("post_id", rows.map(post => post.id)).order("created_at", { ascending: true });
      const grouped: Record<string, BulkComment[]> = {};
      (commentRows || []).forEach((comment: BulkComment) => {
        (grouped[comment.post_id] ||= []).push(comment);
      });
      setComments(grouped);
    } else setComments({});
    setLoading(false);
  }

  useEffect(() => {
    if (!supabase || !chatOpen || !userId) return;
    const channel = supabase.channel("supplier-hub-popup-chat-" + userId)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "bulk_chat_messages", filter: "recipient_id=eq." + userId }, () => { void loadPopupChats(); })
      .subscribe();
    return () => { void supabase?.removeChannel(channel); };
  }, [chatOpen, userId]);

  useEffect(() => {
    if (!supabase || !userId || !chatOpen || !activeChatId) return;
    const unreadIds = chatMessages.filter(message => message.conversation_id === activeChatId && message.recipient_id === userId && !message.read_at).map(message => message.id);
    if (!unreadIds.length) return;
    const readAt = new Date().toISOString();
    void supabase.from("bulk_chat_messages").update({ read_at: readAt }).in("id", unreadIds);
    setChatMessages(current => current.map(message => unreadIds.includes(message.id) ? { ...message, read_at: readAt } : message));
    setUnreadChatCount(current => Math.max(0, current - unreadIds.length));
  }, [activeChatId, chatMessages, chatOpen, userId]);

  useEffect(() => { void loadFeed(); }, []);

  const filteredPosts = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return posts;
    return posts.filter(post => [post.product_title, post.brand || "", post.caption, post.supplier_name].join(" ").toLowerCase().includes(term));
  }, [posts, search]);

  // News Feed shows all approved supplier offers; My Feed shows the signed-in seller's own posts.
  const [activeFeed, setActiveFeed] = useState<"news" | "mine">("news");
  const visiblePosts = useMemo(
    () => activeFeed === "mine" ? filteredPosts.filter(post => !!userId && post.supplier_id === userId) : filteredPosts,
    [activeFeed, filteredPosts, userId]
  );

  // Keep each supplier's listings together so their seller details appear only once.
  const supplierGroups = useMemo(() => {
    const groups = new Map<string, BulkPost[]>();
    visiblePosts.forEach(post => {
      const key = post.supplier_id || post.supplier_name.trim().toLowerCase();
      const current = groups.get(key) || [];
      current.push(post);
      groups.set(key, current);
    });
    return Array.from(groups.entries()).map(([supplierId, supplierPosts]) => ({ supplierId, posts: supplierPosts }));
  }, [visiblePosts]);

  const [activePostIndexes, setActivePostIndexes] = useState<Record<string, number>>({});
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [photoViewer, setPhotoViewer] = useState<{ images: string[]; index: number; title: string } | null>(null);
  const [openActionsPostId, setOpenActionsPostId] = useState<string | null>(null);
  const [openContactPostId, setOpenContactPostId] = useState<string | null>(null);
  const [editingPost, setEditingPost] = useState<BulkPost | null>(null);
  const [editingMode, setEditingMode] = useState<"listing" | "photos" | null>(null);
  const [editDraft, setEditDraft] = useState({ product_title: "", caption: "", brand: "", price_from: "", minimum_order_qty: "1", fulfillment_type: "on_hand" as "on_hand" | "pre_order" });
  const [editPhotoItems, setEditPhotoItems] = useState<{ url: string; file?: File }[]>([]);
  const [listingActionBusy, setListingActionBusy] = useState(false);
  const editPhotoInput = useRef<HTMLInputElement>(null);
  const touchStartX = useRef<number | null>(null);
  const didSwipeRef = useRef(false);

  useEffect(() => {
    if (!photoViewer) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPhotoViewer(null);
      if (event.key === "ArrowRight") setPhotoViewer(current => current ? { ...current, index: (current.index + 1) % current.images.length } : null);
      if (event.key === "ArrowLeft") setPhotoViewer(current => current ? { ...current, index: (current.index - 1 + current.images.length) % current.images.length } : null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [photoViewer]);

  function changeSupplierPost(supplierId: string, total: number, direction: -1 | 1) {
    setActivePostIndexes(current => {
      const index = current[supplierId] || 0;
      return { ...current, [supplierId]: (index + direction + total) % total };
    });
  }

  function addPhotos(files: FileList | null) {
    if (!files) return;
    const incoming = Array.from(files);
    const valid = incoming.filter(file => ["image/jpeg", "image/png", "image/webp"].includes(file.type) && file.size <= 10 * 1024 * 1024);
    if (valid.length !== incoming.length) setPageError("Use JPG, PNG, or WEBP photos up to 10 MB each.");
    setPhotos(current => [...current, ...valid].slice(0, 10));
  }

  async function publishPost() {
    if (!supabase || !userId) { window.location.href = "/login?next=/bulk-orders"; return; }
    if (!supplierApproved) { setPageError("Only approved suppliers can publish Bulk Orders."); return; }
    if (productTitle.trim().length < 2 || caption.trim().length < 5 || photos.length === 0) {
      setPageError("Add a product name, a caption, and at least one product photo."); return;
    }
    const minQty = Number(minimumQty);
    const price = priceFrom.trim() ? Number(priceFrom) : null;
    if (!Number.isInteger(minQty) || minQty < 1 || (price !== null && (!Number.isFinite(price) || price <= 0))) {
      setPageError("Check the minimum order quantity and wholesale price."); return;
    }
    setPublishing(true);
    setPageError("");
    const uploaded: string[] = [];
    try {
      for (const file of photos) {
        const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${userId}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage.from("bulk-order-images").upload(path, file, { contentType: file.type, upsert: false });
        if (uploadError) throw uploadError;
        uploaded.push(supabase.storage.from("bulk-order-images").getPublicUrl(path).data.publicUrl);
      }
      const { error } = await supabase.from("bulk_order_posts").insert({
        supplier_id: userId,
        supplier_name: supplierName || "Marketplace Seller",
        supplier_avatar_url: supplierAvatarUrl,
        supplier_contact_url: supplierContactUrl,
        caption: caption.trim(),
        product_title: productTitle.trim(),
        brand: brand.trim() || null,
        price_from: price,
        minimum_order_qty: minQty,
        fulfillment_type: fulfillment,
        image_urls: uploaded,
        status: "published"
      });
      if (error) throw error;
      setCaption(""); setProductTitle(""); setBrand(""); setPriceFrom(""); setMinimumQty("1");
      setFulfillment("on_hand"); setPhotos([]); setShowComposer(false);
      await loadFeed();
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Could not publish this bulk order. Please try again.");
    } finally { setPublishing(false); }
  }

  function beginEditListing(post: BulkPost) {
    if (!userId || post.supplier_id !== userId) return;
    setOpenActionsPostId(null);
    setEditingPost(post);
    setEditingMode("listing");
    setEditDraft({
      product_title: post.product_title || "",
      caption: post.caption || "",
      brand: post.brand || "",
      price_from: post.price_from === null ? "" : String(post.price_from),
      minimum_order_qty: String(post.minimum_order_qty || 1),
      fulfillment_type: post.fulfillment_type || "on_hand"
    });
  }

  function beginEditPhotos(post: BulkPost) {
    if (!userId || post.supplier_id !== userId) return;
    setOpenActionsPostId(null);
    setEditingPost(post);
    setEditingMode("photos");
    setEditPhotoItems((post.image_urls || []).slice(0, 10).map(url => ({ url })));
  }

  function addEditPhotos(files: FileList | null) {
    if (!files) return;
    const incoming = Array.from(files);
    const valid = incoming.filter(file => ["image/jpeg", "image/png", "image/webp"].includes(file.type) && file.size <= 10 * 1024 * 1024);
    if (valid.length !== incoming.length) setPageError("Use JPG, PNG, or WEBP photos up to 10 MB each.");
    setEditPhotoItems(current => [...current, ...valid.map(file => ({ url: URL.createObjectURL(file), file }))].slice(0, 10));
    if (editPhotoInput.current) editPhotoInput.current.value = "";
  }

  async function saveListingEdits() {
    if (!supabase || !userId || !editingPost || editingPost.supplier_id !== userId) return;
    const minQty = Number(editDraft.minimum_order_qty);
    const price = editDraft.price_from.trim() ? Number(editDraft.price_from) : null;
    if (editDraft.product_title.trim().length < 2 || editDraft.caption.trim().length < 5 ||
        !Number.isInteger(minQty) || minQty < 1 ||
        (price !== null && (!Number.isFinite(price) || price <= 0))) {
      setPageError("Check the product name, caption, minimum order, and price.");
      return;
    }
    setListingActionBusy(true);
    setPageError("");
    try {
      const { data, error } = await supabase.from("bulk_order_posts").update({
        product_title: editDraft.product_title.trim(),
        caption: editDraft.caption.trim(),
        brand: editDraft.brand.trim() || null,
        price_from: price,
        minimum_order_qty: minQty,
        fulfillment_type: editDraft.fulfillment_type
      }).eq("id", editingPost.id).eq("supplier_id", userId).select("*").single();
      if (error) throw error;
      setPosts(current => current.map(item => item.id === editingPost.id ? { ...item, ...(data as BulkPost) } : item));
      setEditingPost(null); setEditingMode(null);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Unable to update this listing.");
    } finally {
      setListingActionBusy(false);
    }
  }

  async function savePhotoEdits() {
    if (!supabase || !userId || !editingPost || editingPost.supplier_id !== userId) return;
    if (editPhotoItems.length < 1) { setPageError("Keep at least one product photo."); return; }
    setListingActionBusy(true);
    setPageError("");
    try {
      const uploaded: string[] = [];
      for (const item of editPhotoItems) {
        if (!item.file) { uploaded.push(item.url); continue; }
        const extension = item.file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${userId}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage.from("bulk-order-images").upload(path, item.file, { contentType: item.file.type, upsert: false });
        if (uploadError) throw uploadError;
        uploaded.push(supabase.storage.from("bulk-order-images").getPublicUrl(path).data.publicUrl);
      }
      const { error } = await supabase.from("bulk_order_posts").update({ image_urls: uploaded })
        .eq("id", editingPost.id).eq("supplier_id", userId);
      if (error) throw error;
      setPosts(current => current.map(item => item.id === editingPost.id ? { ...item, image_urls: uploaded } : item));
      setEditingPost(null);
      setEditPhotoItems([]);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Unable to update product photos.");
    } finally {
      setListingActionBusy(false);
    }
  }

  async function copyBulkOrderLink(post: BulkPost) {
    if (!userId || post.supplier_id !== userId) return;
    setOpenActionsPostId(null);
    const url = new URL("/bulk-orders#bulk-supplier-" + encodeURIComponent(post.supplier_id), window.location.origin).toString();
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url);
      else {
        const field = document.createElement("textarea");
        field.value = url;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        const copied = document.execCommand("copy");
        field.remove();
        if (!copied) throw new Error("Clipboard copy failed");
      }
      setPageError("Bulk Order link copied. You can paste it into Messenger.");
    } catch {
      setPageError("Unable to copy the link. Please try again.");
    }
  }

  async function deleteBulkListing(post: BulkPost) {
    if (!supabase || !userId || post.supplier_id !== userId) return;
    setOpenActionsPostId(null);
    if (!window.confirm("Delete this Bulk Order listing permanently? This cannot be undone.")) return;
    setListingActionBusy(true);
    setPageError("");
    try {
      const { error } = await supabase.from("bulk_order_posts").delete().eq("id", post.id).eq("supplier_id", userId);
      if (error) throw error;
      setPosts(current => current.filter(item => item.id !== post.id));
      setComments(current => { const next = { ...current }; delete next[post.id]; return next; });
      setActivePostIndexes(current => ({ ...current, [post.supplier_id]: 0 }));
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Unable to delete this listing.");
    } finally {
      setListingActionBusy(false);
    }
  }

  async function submitComment(postId: string) {
    if (!supabase) return;
    if (!userId) { window.location.href = "/login?next=/bulk-orders"; return; }
    const body = (commentDrafts[postId] || "").trim();
    if (!body) return;
    const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle();
    const authorName = profile?.display_name || "Marketplace Member";
    const { data, error } = await supabase.from("bulk_order_comments").insert({
      post_id: postId, author_id: userId, author_name: authorName, body
    }).select("*").single();
    if (error) { setPageError(error.message); return; }
    setComments(current => ({ ...current, [postId]: [...(current[postId] || []), data as BulkComment] }));
    setCommentDrafts(current => ({ ...current, [postId]: "" }));
  }

  return (
    <main className="bulk-feed-page">
      <header className="bulk-feed-topbar">
        <Link className="bulk-feed-brand" href="/" aria-label="Sole Market PH home">
          <img src="/sole-market-logo.svg" alt="" />
          <span>SOLE MARKET <b>PH</b></span>
        </Link>
        <div className="bulk-feed-header-actions">
          {supplierApproved && <button className="bulk-feed-create" onClick={() => setShowComposer(true)}>＋ Create Bulk Order</button>}
          <AccountMenu />
        </div>
      </header>

      <section className="bulk-feed-banner">
        <div className="bulk-feed-banner-icon">▦</div>
        <div><small>WHOLESALE • DEALER • RESELLER</small><h1>SUPPLIER HUB</h1><p>Store supply · Bulk discounts · Wholesale deals</p></div>
        <div className="bulk-feed-banner-shoe">👟</div>
      </section>

      <section className="bulk-feed-section">
        <div className="bulk-feed-tools bulk-feed-search-row">
          <label className="bulk-feed-search-box">
            <span aria-hidden="true">⌕</span>
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search products, brands, suppliers…" aria-label="Search bulk orders" />
          </label>
          <div className="bulk-feed-search-actions" aria-hidden="true"><span>🎙</span><span>▣</span></div>
        </div>
        <div className="bulk-feed-tabs" role="tablist" aria-label="Supplier Hub feeds">
          <button type="button" role="tab" aria-selected={activeFeed === "news"} onClick={() => setActiveFeed("news")}>▤ <span>News Feed</span></button>
          <button type="button" role="tab" aria-selected={activeFeed === "mine"} onClick={() => { if (!userId) { window.location.href="/login?next=/bulk-orders"; return; } setActiveFeed("mine"); }}>♙ <span>My Feed</span></button>
          {sellerVerified && <button type="button" className="bulk-feed-sole-talk-tab" onClick={() => void openSoleTalk()}>▢ <span>Sole Talk</span>{unreadChatCount > 0 ? ` ${unreadChatCount}` : ""}</button>}
        </div>
      </section>
      {chatOpen && <div className="sole-talk-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setChatOpen(false); }}>
        <section className="sole-talk-panel" role="dialog" aria-modal="true" aria-label="Sole Talk messages">
          <header className="sole-talk-panel-head"><div><span className="sole-talk-head-icon">▣</span><div><strong>Sole Talk</strong><small>Supplier Hub messages</small></div></div><div className="sole-talk-head-actions"><button type="button" onClick={() => setChatOpen(false)} aria-label="Minimize Sole Talk">—</button><button type="button" onClick={() => setChatOpen(false)} aria-label="Close Sole Talk">×</button></div></header>
          <div className={"sole-talk-panel-body" + (activeChatId ? "" : " thread-collapsed")}>
            <aside className="sole-talk-conversations"><div className="sole-talk-list-title"><strong>Messages</strong><span>{chatConversations.length} chats</span></div>
              <input value={chatSearch} onChange={event => setChatSearch(event.target.value)} placeholder="Search conversations…" />
              {chatConversations.filter(conversation => { const peerId = conversation.participant_one === userId ? conversation.participant_two : conversation.participant_one; const name = chatSellers.find(person => person.id === peerId)?.display_name || "Seller"; return name.toLowerCase().includes(chatSearch.trim().toLowerCase()); }).map(conversation => { const peerId = conversation.participant_one === userId ? conversation.participant_two : conversation.participant_one; const peer = chatSellers.find(person => person.id === peerId); const last = chatMessages.filter(message => message.conversation_id === conversation.id).slice(-1)[0]; return <button type="button" key={conversation.id} className={"sole-talk-conversation "+(activeChatId===conversation.id?"active":"")} onClick={() => setActiveChatId(current => current === conversation.id ? null : conversation.id)}><span className="sole-talk-avatar">{peer?.avatar_url ? <img src={peer.avatar_url} alt="" /> : (peer?.display_name || "S").slice(0,1).toUpperCase()}</span><span><b>{peer?.display_name || "Seller"}</b><small>{last?.body || "Start a conversation"}</small></span></button>; })}
              {chatConversations.length===0 && <p className="sole-talk-empty-list">Your conversations will appear here.</p>}
            </aside>
            <section className={"sole-talk-thread" + (activeChatId ? "" : " is-collapsed")}>
              {activeChatId ? (() => { const conversation = chatConversations.find(item => item.id === activeChatId); const peerId = conversation ? (conversation.participant_one === userId ? conversation.participant_two : conversation.participant_one) : ""; const peer = chatSellers.find(person => person.id === peerId); const messages = chatMessages.filter(message => message.conversation_id === activeChatId); return <><div className="sole-talk-thread-head"><span className="sole-talk-avatar">{peer?.avatar_url ? <img src={peer.avatar_url} alt="" /> : (peer?.display_name || "S").slice(0,1).toUpperCase()}</span><div><strong>{peer?.display_name || "Seller"}</strong><small>SOLE MARKET PH member</small></div></div><div className="sole-talk-thread-messages">{messages.map(message => <div key={message.id} className={message.sender_id===userId?"mine":""}><p>{message.body}</p><small>{new Date(message.created_at).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</small></div>)}</div><form className="sole-talk-compose" onSubmit={event => {event.preventDefault();void sendPopupMessage();}}><input value={chatDraft} onChange={event => setChatDraft(event.target.value)} placeholder="Type a message…" maxLength={4000} /><button type="submit" disabled={!chatDraft.trim()||chatBusy} aria-label="Send message">➤</button></form></>; })() : <div className="sole-talk-thread-empty"><span>▣</span><strong>Your conversations</strong><p>Select a chat to continue, or open Sole Talk from a supplier’s post.</p></div>}
            </section>
          </div>
          {chatBusy && <div className="sole-talk-loading">Updating messages…</div>}
        </section>
      </div>}
      {pageError && <div className="bulk-feed-alert" role="alert">{pageError}<button onClick={() => setPageError("")} aria-label="Dismiss">×</button></div>}
      {loading ? <div className="bulk-feed-empty">Loading Supplier Hub…</div> : visiblePosts.length === 0 ? (
        <div className="bulk-feed-empty"><div>▦</div><h3>{activeFeed === "mine" ? "You haven’t posted any bulk offers yet" : search ? "No matching bulk orders" : "No bulk offers posted yet"}</h3><p>{supplierApproved ? "You’re approved. Start by publishing your first wholesale offer." : "Approved supplier offers will appear here."}</p>{supplierApproved && <button className="bulk-feed-create" onClick={() => setShowComposer(true)}>＋ Create your first post</button>}</div>
      ) : (
        <section className="bulk-feed-list">
          {supplierGroups.map(group => {
            const sellerPosts = group.posts;
            const activeIndex = Math.min(activePostIndexes[group.supplierId] || 0, sellerPosts.length - 1);
            const post = sellerPosts[activeIndex];
            const seller = sellerPosts[0];
            const contactOptions = [
              post.supplier_messenger_url && { key: "messenger", label: "Message Seller", detail: "Open Messenger", icon: "◉", href: post.supplier_messenger_url },
              post.supplier_contact_phone && { key: "phone", label: "Cellphone", detail: post.supplier_contact_phone, icon: "☎", href: "tel:" + post.supplier_contact_phone.replace(/[^+0-9]/g, "") },
              post.supplier_contact_email && { key: "email", label: "Email", detail: post.supplier_contact_email, icon: "✉", href: "mailto:" + post.supplier_contact_email },
              post.supplier_contact_viber_url && { key: "viber", label: "Viber", detail: "Open Viber", icon: "◉", href: post.supplier_contact_viber_url },
              post.supplier_contact_instagram_url && { key: "instagram", label: "Instagram", detail: "Open Instagram", icon: "◎", href: post.supplier_contact_instagram_url }
            ].filter(Boolean) as { key: string; label: string; detail: string; icon: string; href: string }[];
            return (
              <article className="bulk-feed-card" id={"bulk-supplier-" + group.supplierId} key={group.supplierId}>
                <div className="bulk-feed-card-head">
                  <div className="bulk-feed-avatar">{seller.supplier_avatar_url ? <img src={seller.supplier_avatar_url} alt={seller.supplier_name + " profile"} /> : seller.supplier_name.trim().slice(0, 1).toUpperCase()}</div>
                  <div className="bulk-feed-supplier"><strong>{seller.supplier_name} <span className="bulk-feed-verified">✦</span></strong><small>{seller.supplier_location ? "📍 " + seller.supplier_location.split(",").map((part: string) => part.trim()).filter(Boolean).slice(-2).join(", ") : "📍 Location not set"}</small></div>
                  <div className="bulk-feed-card-head-actions">
                    {sellerVerified && <button type="button" className="bulk-feed-pill bulk-feed-talk-link" onClick={() => void openSoleTalk(post.supplier_id)}>◉ Sole Talk</button>}<span className="bulk-feed-pill">▦ BULK ORDER</span>
                    {userId === post.supplier_id && <div className="bulk-feed-owner-actions">
                      <button type="button" className="bulk-feed-owner-menu-trigger" aria-label="Manage listing" aria-expanded={openActionsPostId === post.id} onClick={() => setOpenActionsPostId(current => current === post.id ? null : post.id)}>⋮</button>
                      {openActionsPostId === post.id && <><button type="button" className="bulk-feed-menu-backdrop" aria-label="Close listing menu" onClick={() => setOpenActionsPostId(null)} /><div className="bulk-feed-owner-menu" role="menu">
                        <button type="button" role="menuitem" onClick={() => beginEditListing(post)}><span>✎</span> Edit Listing</button>
                        <button type="button" role="menuitem" onClick={() => beginEditPhotos(post)}><span>▧</span> Edit Photos</button>
                        <button type="button" role="menuitem" onClick={() => void copyBulkOrderLink(post)}><span>↗</span> Copy Link</button>
                        <div className="bulk-feed-menu-divider" />
                        <button type="button" role="menuitem" className="danger" onClick={() => void deleteBulkListing(post)}><span>⌫</span> Delete Listing</button>
                      </div></>}
                    </div>}
                  </div>
                </div>

                <div
                  key={post.id}
                  onTouchStart={event => { didSwipeRef.current = false; touchStartX.current = event.touches[0]?.clientX ?? null; }}
                  onTouchEnd={event => {
                    if (touchStartX.current === null || sellerPosts.length < 2) return;
                    const delta = (event.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
                    if (Math.abs(delta) > 45) { didSwipeRef.current = true; changeSupplierPost(group.supplierId, sellerPosts.length, delta < 0 ? 1 : -1); }
                    touchStartX.current = null;
                  }}
                >
                  <div className="bulk-feed-caption"><h3>{post.product_title}</h3><p>{post.caption}</p></div>
                  <div className="bulk-feed-meta">
                    {post.brand && <span>{post.brand}</span>}
                    <span>{post.fulfillment_type === "on_hand" ? "On-hand & Ready to Ship" : "Pre-order"}</span>
                    <span>Minimum order: {post.minimum_order_qty} pair(s)</span>
                    {post.price_from !== null && <strong>From ₱{Number(post.price_from).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>}
                  </div>
                  <div
                    className={sellerPosts.length > 1 ? "bulk-feed-media-peek bulk-feed-media-slide" : "bulk-feed-media-peek single-post"}
                  >
                    <div className={post.image_urls.length === 1 ? "bulk-feed-images single" : "bulk-feed-images"}>
                      {post.image_urls.slice(0, 10).map((url, index) => <button type="button" className="bulk-feed-photo-trigger" key={url} onClick={() => { if (didSwipeRef.current) { didSwipeRef.current = false; return; } setPhotoViewer({ images: post.image_urls.slice(0, 10), index, title: post.product_title }); }} aria-label={"Open " + post.product_title + " photo " + (index + 1)}><img src={url} alt={post.product_title + " photo " + (index + 1)} loading="lazy" /></button>)}
                    </div>
                    {sellerPosts.length > 1 && sellerPosts[(activeIndex + 1) % sellerPosts.length]?.image_urls?.[0] && (
                      <button type="button" className="bulk-feed-next-peek" onClick={() => changeSupplierPost(group.supplierId, sellerPosts.length, 1)} aria-label="Preview next product post">
                        <img src={sellerPosts[(activeIndex + 1) % sellerPosts.length].image_urls[0]} alt={"Next product: " + sellerPosts[(activeIndex + 1) % sellerPosts.length].product_title} loading="lazy" />
                        
                      </button>
                    )}
                  </div>
                  {sellerPosts.length > 1 && (
                    <div className="bulk-feed-carousel-status" aria-label={seller.supplier_name + " product posts"}>
                      <div className="bulk-feed-progress"><span style={{width: ((activeIndex + 1) / sellerPosts.length * 100) + "%"}} /></div>
                      <span aria-live="polite">Post {activeIndex + 1} of {sellerPosts.length}</span>
                      <div className="bulk-feed-dots">{sellerPosts.map((item, index) => <button key={item.id} type="button" className={index === activeIndex ? "active" : ""} onClick={() => setActivePostIndexes(current => ({...current, [group.supplierId]: index}))} aria-label={"Show post " + (index + 1)} />)}</div>
                    </div>
                  )}
                  <div className="bulk-feed-comments">
                    <div className="bulk-feed-comments-heading">
                      <strong>{(comments[post.id] || []).length} Comments</strong>
                      {(comments[post.id] || []).length > 2 && <button type="button" className="bulk-feed-view-all-comments" onClick={() => setExpandedComments(current => ({ ...current, [post.id]: !current[post.id] }))}>{expandedComments[post.id] ? "Show less" : "View all comments"} <span aria-hidden="true">›</span></button>}
                    </div>
                    {(expandedComments[post.id] ? (comments[post.id] || []) : (comments[post.id] || []).slice(0, 2)).map(comment => <div className="bulk-feed-comment" key={comment.id}><b>{comment.author_name}</b><span>{comment.body}</span></div>)}
                    <div className="bulk-feed-comment-actions">
                      <div className="bulk-feed-comment-form"><input value={commentDrafts[post.id] || ""} onChange={event => setCommentDrafts(current => ({ ...current, [post.id]: event.target.value }))} placeholder={userId ? "Write a comment…" : "Log in to comment"} onKeyDown={event => { if (event.key === "Enter") void submitComment(post.id); }} /><button type="button" aria-label="Send comment" title="Send comment" onClick={() => void submitComment(post.id)} disabled={!userId || !(commentDrafts[post.id] || "").trim()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 11.5 20 4l-6.8 16-2.1-6.1-7.6-2.4Z" /><path d="m11.1 13.9 4.2-4.2" /></svg></button></div>
                      {contactOptions.length > 0 ? <div className="bulk-feed-contact-wrap">
                        <button type="button" className="bulk-feed-contact-button" aria-haspopup="true" aria-expanded={openContactPostId === post.id} onClick={() => setOpenContactPostId(current => current === post.id ? null : post.id)}><span aria-hidden="true">◉</span> Contact Supplier</button>
                        {openContactPostId === post.id && <>
                          <button type="button" className="bulk-feed-contact-dismiss" aria-label="Close contact options" onClick={() => setOpenContactPostId(null)} />
                          <div className="bulk-feed-contact-popover" role="menu" aria-label="Supplier contact options">
                            {contactOptions.map(option => <a key={option.key} role="menuitem" href={option.href} target={option.key === "phone" || option.key === "email" ? undefined : "_blank"} rel="noreferrer" onClick={() => setOpenContactPostId(null)}>
                              <span className={"bulk-feed-contact-option-icon " + option.key} aria-hidden="true">{option.icon}</span>
                              <span><strong>{option.label}</strong><small>{option.detail}</small></span>
                              <span className="bulk-feed-contact-chevron" aria-hidden="true">›</span>
                            </a>)}
                          </div>
                        </>}
                      </div> : <span className="bulk-feed-contact-unavailable">Supplier contact options unavailable</span>}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {editingPost && <div className="bulk-owner-edit-overlay" onMouseDown={event => { if (event.target === event.currentTarget && !listingActionBusy) setEditingPost(null); }}>
        <section className="bulk-owner-edit-modal" role="dialog" aria-modal="true" aria-labelledby="bulk-owner-edit-title">
          <div className="bulk-owner-edit-head"><div><small>MANAGE YOUR BULK ORDER</small><h2 id="bulk-owner-edit-title">{editingMode === "photos" ? "Edit Photos" : "Edit Listing"}</h2></div><button type="button" onClick={() => setEditingPost(null)} disabled={listingActionBusy} aria-label="Close">×</button></div>
          {editingMode === "photos" ? <>
            <p className="bulk-owner-edit-help">Add or remove photos. Changes will appear on this listing after saving.</p>
            <div className="bulk-owner-photo-grid">{editPhotoItems.map((item, index) => <div key={item.url}><img src={item.url} alt={"Product photo " + (index + 1)} /><button type="button" onClick={() => setEditPhotoItems(current => current.filter((_, i) => i !== index))} aria-label={"Remove photo " + (index + 1)}>×</button></div>)}</div>
            <input ref={editPhotoInput} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={event => addEditPhotos(event.target.files)} />
            <button type="button" className="bulk-owner-add-photos" onClick={() => editPhotoInput.current?.click()}>＋ Add Photos</button>
            <button type="button" className="bulk-owner-save" disabled={listingActionBusy} onClick={() => void savePhotoEdits()}>{listingActionBusy ? "Saving…" : "Save Photos"}</button>
          </> : <>
            <label>Product Name<input value={editDraft.product_title} onChange={event => setEditDraft(current => ({ ...current, product_title: event.target.value }))} maxLength={160} /></label>
            <label>Post Caption<textarea value={editDraft.caption} onChange={event => setEditDraft(current => ({ ...current, caption: event.target.value }))} rows={4} maxLength={3000} /></label>
            <label>Brand<input value={editDraft.brand} onChange={event => setEditDraft(current => ({ ...current, brand: event.target.value }))} maxLength={80} /></label>
            <div className="bulk-owner-edit-row"><label>Price From (₱)<input type="number" min="1" step="0.01" value={editDraft.price_from} onChange={event => setEditDraft(current => ({ ...current, price_from: event.target.value }))} placeholder="Optional" /></label><label>Minimum Order<input type="number" min="1" step="1" value={editDraft.minimum_order_qty} onChange={event => setEditDraft(current => ({ ...current, minimum_order_qty: event.target.value }))} /></label></div>
            <label>Availability<select value={editDraft.fulfillment_type} onChange={event => setEditDraft(current => ({ ...current, fulfillment_type: event.target.value as "on_hand" | "pre_order" }))}><option value="on_hand">On-hand & Ready to Ship</option><option value="pre_order">Pre-order</option></select></label>
            <button type="button" className="bulk-owner-save" disabled={listingActionBusy} onClick={() => void saveListingEdits()}>{listingActionBusy ? "Saving…" : "Save Changes"}</button>
          </>}
        </section>
      </div>}

      {photoViewer && <div className="bulk-photo-viewer" role="dialog" aria-modal="true" aria-label={photoViewer.title + " photo gallery"} onMouseDown={event => { if (event.target === event.currentTarget) setPhotoViewer(null); }}>
        <div className="bulk-photo-viewer-panel">
          <div className="bulk-photo-viewer-head">
            <button type="button" onClick={() => setPhotoViewer(null)} aria-label="Close photo viewer">×</button>
            <strong>{photoViewer.index + 1} of {photoViewer.images.length}</strong>
            <span>{photoViewer.title}</span>
          </div>
          <div className="bulk-photo-viewer-stage"
            onTouchStart={event => { touchStartX.current = event.touches[0]?.clientX ?? null; }}
            onTouchEnd={event => {
              if (touchStartX.current === null) return;
              const delta = (event.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
              if (Math.abs(delta) > 45) setPhotoViewer(current => current ? { ...current, index: (current.index + (delta < 0 ? 1 : -1) + current.images.length) % current.images.length } : null);
              touchStartX.current = null;
            }}>
            <img src={photoViewer.images[photoViewer.index]} alt={photoViewer.title + " photo " + (photoViewer.index + 1)} />

          </div>
          {photoViewer.images.length > 1 && <div className="bulk-photo-viewer-thumbs">{photoViewer.images.map((url, index) => <button type="button" key={url} className={index === photoViewer.index ? "active" : ""} onClick={() => setPhotoViewer(current => current ? { ...current, index } : null)} aria-label={"Show photo " + (index + 1)}><img src={url} alt="" /></button>)}</div>}
        </div>
      </div>}

      {showComposer && <div className="bulk-compose-overlay" onMouseDown={event => { if (event.target === event.currentTarget && !publishing) setShowComposer(false); }}>
        <section className="bulk-compose-modal" role="dialog" aria-modal="true" aria-labelledby="bulk-compose-title">
          <button className="bulk-compose-close" onClick={() => setShowComposer(false)} aria-label="Close">×</button>
          <small>APPROVED SUPPLIER</small><h2 id="bulk-compose-title">Create Bulk Order</h2><p>Share your wholesale offer with SOLE MARKET PH buyers and resellers.</p>
          <label>Product Name *<input value={productTitle} onChange={event => setProductTitle(event.target.value)} placeholder="e.g. Nike Vomero 5" maxLength={160} /></label>
          <label>Brand<input value={brand} onChange={event => setBrand(event.target.value)} placeholder="e.g. Nike" maxLength={80} /></label>
          <label>Post Caption *<textarea value={caption} onChange={event => setCaption(event.target.value)} rows={4} maxLength={3000} placeholder="Describe your bulk offer, available colors, wholesale terms, and how buyers can order…" /></label>
          <div className="bulk-compose-row"><label>Wholesale Price From (₱)<input type="number" min="1" step="0.01" value={priceFrom} onChange={event => setPriceFrom(event.target.value)} placeholder="Optional" /></label><label>Minimum Order (pairs)<input type="number" min="1" step="1" value={minimumQty} onChange={event => setMinimumQty(event.target.value)} /></label></div>
          <label>Availability<select value={fulfillment} onChange={event => setFulfillment(event.target.value as "on_hand" | "pre_order")}><option value="on_hand">On-hand & Ready to Ship</option><option value="pre_order">Pre-order</option></select></label>
          <div className="bulk-compose-upload"><div><b>Product Photos *</b><small>Up to 10 photos · JPG, PNG, WEBP · 10 MB each</small></div><button type="button" onClick={() => fileInput.current?.click()}>＋ Add Photos</button><input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={event => addPhotos(event.target.files)} /></div>
          {photos.length > 0 && <div className="bulk-compose-previews">{photos.map((file, index) => <div key={file.name + index}><img src={URL.createObjectURL(file)} alt={file.name} /><button type="button" onClick={() => setPhotos(current => current.filter((_, i) => i !== index))}>×</button></div>)}</div>}
          <button className="bulk-compose-publish" disabled={publishing} onClick={() => void publishPost()}>{publishing ? "Uploading & Publishing…" : "Publish Bulk Order"}</button>
        </section>
      </div>}
      <style>{`
        .bulk-feed-header-actions{display:flex;align-items:center;gap:12px}
        .bulk-feed-header-actions .bulk-feed-create{min-height:48px;padding:0 18px;border:0;border-radius:15px;background:#075fe5;color:#fff;font-size:14px;font-weight:850;white-space:nowrap}
        .bulk-feed-search-row{display:flex;align-items:center;gap:0;min-height:58px;padding:0 7px 0 15px;border:1px solid #e7e7ef;border-radius:18px;background:#fff;box-shadow:0 5px 16px rgba(25,20,50,.04)}
        .bulk-feed-search-box{display:flex;align-items:center;gap:10px;flex:1;min-width:0;color:#687080}
        .bulk-feed-search-box>span{font-size:29px;line-height:1}
        .bulk-feed-search-box input{width:100%;min-width:0;height:54px;padding:0;border:0!important;outline:0!important;background:transparent!important;box-shadow:none!important;color:#202033;font-size:15px}
        .bulk-feed-search-actions{display:flex;align-items:center;gap:8px}
        .bulk-feed-search-actions span{display:grid;place-items:center;width:48px;height:48px;border-radius:14px;background:#f1eafd;color:#5b19a3;font-size:22px}
        .bulk-feed-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:18px 0 20px;overflow:visible}
        .bulk-feed-tabs button{display:flex;align-items:center;justify-content:center;gap:8px;min-width:0;min-height:54px;padding:8px 10px;border:1px solid #eeeaf3;border-radius:18px;background:#fff;color:#211b2a;font-size:14px;font-weight:850;white-space:nowrap;box-shadow:0 4px 12px rgba(30,20,50,.06)}
        .bulk-feed-tabs button[aria-selected="true"]{border-color:#5b16a5;background:linear-gradient(120deg,#6818b7,#3b0878);color:#fff}
        .bulk-feed-tabs .bulk-feed-sole-talk-tab{color:#4d128e}
        .bulk-feed-card-head{display:flex;align-items:center;gap:12px;min-width:0}
        .bulk-feed-supplier{flex:1;min-width:0}
        .bulk-feed-card-head-actions{display:flex;align-items:center;gap:8px;flex:0 0 auto}
        @media(max-width:700px){
          .bulk-feed-topbar{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:10px!important;padding:12px 16px!important;min-height:78px!important;background:#fff!important}
          .bulk-feed-brand{min-width:0;gap:9px!important}
          .bulk-feed-brand img{width:48px!important;height:48px!important}
          .bulk-feed-brand span{font-size:clamp(15px,4vw,19px)!important;white-space:nowrap}
          .bulk-feed-header-actions{gap:8px}
          .bulk-feed-header-actions .bulk-feed-create{min-height:46px;padding:0 12px;font-size:12px;border-radius:13px}
          .bulk-feed-banner{margin:16px 14px 18px!important;padding:22px 16px!important;min-height:150px!important;border-radius:22px!important}
          .bulk-feed-banner h1{font-size:clamp(27px,7vw,38px)!important;white-space:nowrap}
          .bulk-feed-banner p{font-size:13px!important;line-height:1.45!important}
          .bulk-feed-section{margin:0 14px 18px!important}
          .bulk-feed-section-heading{display:none!important}
          .bulk-feed-search-row{min-height:58px}
          .bulk-feed-search-box input{font-size:14px}
          .bulk-feed-search-actions span{width:42px;height:42px}
          .bulk-feed-tabs{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:16px 0 20px}
          .bulk-feed-tabs button{min-height:52px;padding:7px 4px;gap:5px;border-radius:16px;font-size:12px}
          .bulk-feed-tabs button span{white-space:nowrap}
          .bulk-feed-list{padding:0 14px!important}
          .bulk-feed-card{padding:16px!important;border-radius:22px!important}
          .bulk-feed-card-head{display:grid!important;grid-template-columns:54px minmax(0,1fr) auto!important;align-items:center!important;gap:10px!important}
          .bulk-feed-avatar{width:54px!important;height:54px!important;flex:0 0 54px!important}
          .bulk-feed-supplier strong{font-size:14px!important;line-height:1.25!important}
          .bulk-feed-supplier small{font-size:11px!important;line-height:1.35!important}
          .bulk-feed-card-head-actions{display:flex!important;align-items:center!important;gap:6px!important}
          .bulk-feed-card-head-actions .bulk-feed-pill{font-size:10px!important;padding:8px 9px!important;white-space:nowrap}
          .bulk-feed-card-head-actions .bulk-feed-talk-link{min-height:42px!important;padding:0 10px!important;font-size:11px!important}
          .bulk-feed-caption h3{font-size:22px!important}
          .bulk-feed-caption p{font-size:14px!important;line-height:1.55!important}
        }
        @media(max-width:390px){
          .bulk-feed-header-actions .bulk-feed-create{font-size:10px;padding:0 8px}
          .bulk-feed-brand span{font-size:14px!important}
          .bulk-feed-card-head{grid-template-columns:46px minmax(0,1fr) auto!important;gap:7px!important}
          .bulk-feed-avatar{width:46px!important;height:46px!important}
          .bulk-feed-card-head-actions .bulk-feed-pill{font-size:9px!important;padding:7px!important}
        }
      `}</style>
    </main>
  );
}
