"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type VoiceRecognitionResultEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type VoiceRecognitionLike = { lang: string; interimResults: boolean; maxAlternatives: number; onstart: (() => void) | null; onresult: ((event: VoiceRecognitionResultEvent) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; start: () => void; stop: () => void };
type VoiceRecognitionConstructor = new () => VoiceRecognitionLike;
import { supabase } from "@/lib/supabase";
import { SoleTalkMenuButton } from "@/app/components/sole-talk-menu";
import WebRTCCallModal from "@/app/components/webrtc-call-modal";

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
type BulkSupplierApplication = { id: string; created_at: string; status: "pending" | "approved" | "rejected"; admin_note?: string | null; contact_person: string; mobile_number: string; email: string; business_type: string; registration_type: string; business_address: string; description: string; registration_document_path?: string | null; government_id_1_path?: string | null; government_id_2_path?: string | null; facebook_url?: string | null; instagram_url?: string | null; other_store_url?: string | null };

export default function BulkOrdersPage() {
  const [posts, setPosts] = useState<BulkPost[]>([]);
  const [comments, setComments] = useState<Record<string, BulkComment[]>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [sellerMenuProfile, setSellerMenuProfile] = useState<{ storeName: string; avatarUrl: string; verificationStatus: string; location: string }>({ storeName: "Your Seller Store", avatarUrl: "", verificationStatus: "", location: "" });
  const [supplierApproved, setSupplierApproved] = useState(false);
  const [sellerVerified, setSellerVerified] = useState(false);
  const [supplierApplication, setSupplierApplication] = useState<BulkSupplierApplication | null>(null);
  const [showSupplierApplication, setShowSupplierApplication] = useState(false);
  const [applicationDraft, setApplicationDraft] = useState({ contact_person: "", mobile_number: "", email: "", business_type: "retailer_reseller", registration_type: "NOT_REGISTERED", business_address: "", description: "", facebook_url: "", instagram_url: "", other_store_url: "" });
  const [applicationSubmitting, setApplicationSubmitting] = useState(false);
  const [applicationMessage, setApplicationMessage] = useState("");
  const [registrationDocument, setRegistrationDocument] = useState<File | null>(null);
  const [governmentIdOne, setGovernmentIdOne] = useState<File | null>(null);
  const [governmentIdTwo, setGovernmentIdTwo] = useState<File | null>(null);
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
  const [isVoiceSearching, setIsVoiceSearching] = useState(false);
  const voiceRecognitionRef = useRef<VoiceRecognitionLike | null>(null);
  const [showBulkVisualSearch, setShowBulkVisualSearch] = useState(false);
  const [bulkVisualFile, setBulkVisualFile] = useState<File | null>(null);
  const [bulkVisualPreview, setBulkVisualPreview] = useState("");
  const [bulkVisualStatus, setBulkVisualStatus] = useState("");
  const [bulkVisualLoading, setBulkVisualLoading] = useState(false);
  const [bulkVisualPostIds, setBulkVisualPostIds] = useState<string[]>([]);
  const bulkVisualInputRef = useRef<HTMLInputElement>(null);
  const [feedTab, setFeedTab] = useState<"news" | "mine">("news");
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatConversations, setChatConversations] = useState<{id:string;participant_one:string;participant_two:string;updated_at:string}[]>([]);
  const [chatMessages, setChatMessages] = useState<{id:string;conversation_id:string;sender_id:string;recipient_id:string;body:string;created_at:string;read_at:string|null}[]>([]);
  const [chatSellers, setChatSellers] = useState<{id:string;display_name:string|null;avatar_url:string|null}[]>([]);
  const [activeChatId, setActiveChatId] = useState<string|null>(null);
  const [chatDraft, setChatDraft] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [videoCallOpen, setVideoCallOpen] = useState(false);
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
      const { count: unreadCount } = await supabase.from("bulk_chat_messages").select("id", { count: "exact", head: true }).eq("recipient_id", user.id).is("read_at", null);
      setUnreadChatCount(unreadCount || 0);
      const [{ data: applications, error: applicationError }, { data: verification }] = await Promise.all([
        supabase.from("bulk_supplier_applications").select("*").eq("applicant_id", user.id).order("created_at", { ascending: false }).limit(1),
        supabase.from("seller_verifications").select("status,legal_name,phone,email,facebook_url").eq("seller_id", user.id).maybeSingle()
      ]);
      const application = ((applications || []) as BulkSupplierApplication[])[0] || null;
      setSupplierApplication(application);
      setSellerVerified(verification?.status === "verified");
      if (applicationError) {
        console.error("Bulk supplier approval lookup failed:", applicationError);
        setPageError("We couldn't verify your supplier approval. Please refresh or contact support. (" + applicationError.message + ")");
      }
      const { data: sellerProfile, error: sellerProfileError } = await supabase.from("profiles")
        .select("display_name,avatar_url,contact_phone,contact_email,messenger_url,contact_instagram_url")
        .eq("id", user.id)
        .maybeSingle();
      if (sellerProfileError) {
        console.error("Seller profile lookup failed for Bulk Orders:", sellerProfileError);
        setPageError("We couldn't load your Seller Profile. Please refresh and try again.");
      }
      // Reuse the contact details already submitted in Seller Verification and Seller Profile.
      // Verification is the source of truth for legal name, verified phone, and Facebook link;
      // the authenticated account email and profile contacts fill the remaining fields.
      setApplicationDraft({
        contact_person: verification?.legal_name || sellerProfile?.display_name || application?.contact_person || "",
        mobile_number: verification?.phone || sellerProfile?.contact_phone || application?.mobile_number || "",
        email: user.email || verification?.email || sellerProfile?.contact_email || application?.email || "",
        business_type: application?.business_type || "retailer_reseller",
        registration_type: application?.registration_type || "NOT_REGISTERED",
        business_address: application?.business_address || "",
        description: application?.description || "",
        facebook_url: verification?.facebook_url || sellerProfile?.messenger_url || application?.facebook_url || "",
        instagram_url: sellerProfile?.contact_instagram_url || application?.instagram_url || "",
        other_store_url: application?.other_store_url || ""
      });
      setSupplierApproved(!applicationError && application?.status === "approved");
      setSupplierName(sellerProfile?.display_name?.trim() || "");
      setSupplierAvatarUrl(sellerProfile?.avatar_url || null);
      setSupplierContactUrl(application?.facebook_url || application?.instagram_url || application?.other_store_url || null);
    } else {
      setSupplierApproved(false);
      setSellerVerified(false);
      setSupplierApplication(null);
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
    let active = true;
    const loadSellerMenuProfile = async () => {
      if (!supabase) return;
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!active) return;
      setUserId(user?.id ?? null);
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
    void loadSellerMenuProfile();
    const { data: authListener } = supabase?.auth.onAuthStateChange(() => { void loadSellerMenuProfile(); }) || { data: { subscription: null } };
    return () => { active = false; authListener?.subscription?.unsubscribe(); };
  }, []);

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
    return posts.filter(post => {
      if (feedTab === "mine" && (!userId || post.supplier_id !== userId)) return false;
      if (bulkVisualPostIds.length) return bulkVisualPostIds.includes(post.id);
      return !term || [post.product_title, post.brand || "", post.caption, post.supplier_name].join(" ").toLowerCase().includes(term);
    });
  }, [posts, search, feedTab, userId, bulkVisualPostIds]);

  // Keep each supplier's listings together so their seller details appear only once.
  const supplierGroups = useMemo(() => {
    const groups = new Map<string, BulkPost[]>();
    filteredPosts.forEach(post => {
      const key = post.supplier_id || post.supplier_name.trim().toLowerCase();
      const current = groups.get(key) || [];
      current.push(post);
      groups.set(key, current);
    });
    return Array.from(groups.entries()).map(([supplierId, supplierPosts]) => ({ supplierId, posts: supplierPosts }));
  }, [filteredPosts]);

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

  async function submitSupplierApplication() {
    if (!supabase || !userId) { window.location.href = "/login?next=/bulk-orders"; return; }
    if (!sellerVerified) { setApplicationMessage("Please complete Seller Verification first."); return; }
    const required = ["contact_person","mobile_number","email","business_address","description"] as const;
    if (required.some(key => !applicationDraft[key].trim())) { setApplicationMessage("Please complete all required fields before submitting."); return; }
    const registered = applicationDraft.registration_type !== "NOT_REGISTERED";
    if (registered && !registrationDocument) { setApplicationMessage("Please upload your business registration document."); return; }
    if (!registered && (!governmentIdOne || !governmentIdTwo)) { setApplicationMessage("Please upload two valid government IDs."); return; }
    const acceptedTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    const selectedFiles = [registrationDocument, governmentIdOne, governmentIdTwo].filter(Boolean) as File[];
    if (selectedFiles.some(file => !acceptedTypes.includes(file.type) || file.size > 10 * 1024 * 1024)) { setApplicationMessage("Documents must be JPG, PNG, WEBP, or PDF and no larger than 10 MB each."); return; }
    setApplicationSubmitting(true); setApplicationMessage("");
    const uploadDocument = async (file: File, label: string) => {
      const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const path = userId + "/" + crypto.randomUUID() + "-" + label + "." + extension;
      const { error } = await supabase!.storage.from("supplier-application-docs").upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      return path;
    };
    let registrationPath: string | null = null;
    let governmentIdOnePath: string | null = null;
    let governmentIdTwoPath: string | null = null;
    try {
      if (registered && registrationDocument) registrationPath = await uploadDocument(registrationDocument, "business-registration");
      if (!registered && governmentIdOne && governmentIdTwo) {
        governmentIdOnePath = await uploadDocument(governmentIdOne, "government-id-1");
        governmentIdTwoPath = await uploadDocument(governmentIdTwo, "government-id-2");
      }
    } catch (uploadError) {
      setApplicationSubmitting(false);
      setApplicationMessage(uploadError instanceof Error ? uploadError.message : "Unable to upload verification documents. Please try again.");
      return;
    }
    const payload = {
      applicant_id: userId,
      contact_person: applicationDraft.contact_person.trim(),
      mobile_number: applicationDraft.mobile_number.trim(),
      email: applicationDraft.email.trim(),
      business_type: applicationDraft.business_type,
      registration_type: applicationDraft.registration_type,
      business_address: applicationDraft.business_address.trim(),
      description: applicationDraft.description.trim(),
      registration_document_path: registrationPath,
      government_id_1_path: governmentIdOnePath,
      government_id_2_path: governmentIdTwoPath,
      facebook_url: applicationDraft.facebook_url.trim() || null,
      instagram_url: applicationDraft.instagram_url.trim() || null,
      other_store_url: applicationDraft.other_store_url.trim() || null,
      status: "pending"
    };
    const { data, error } = await supabase.from("bulk_supplier_applications").insert(payload).select("*").single();
    setApplicationSubmitting(false);
    if (error) { setApplicationMessage(error.message); return; }
    setSupplierApplication(data as BulkSupplierApplication);
    setRegistrationDocument(null); setGovernmentIdOne(null); setGovernmentIdTwo(null);
    setApplicationMessage("Application and verification documents submitted successfully. Our team will review your details.");
  }

  async function runBulkVisualSearch() {
    if (!bulkVisualFile || bulkVisualLoading) return;
    setBulkVisualLoading(true);
    setBulkVisualStatus("AI is comparing your photo with Supplier Hub listings...");
    try {
      const formData = new FormData();
      formData.append("image", bulkVisualFile);
      const candidates = posts
        .map(post => ({ id: post.id, imageUrl: post.image_urls?.[0] }))
        .filter((item): item is { id: string; imageUrl: string } => typeof item.imageUrl === "string" && item.imageUrl.startsWith("https://"))
        .slice(0, 12);
      if (!candidates.length) throw new Error("There are no Supplier Hub product photos available to compare yet.");
      formData.append("candidates", JSON.stringify(candidates));
      const response = await fetch("/api/visual-search", { method: "POST", body: formData });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Visual search is temporarily unavailable.");
      const rankedIds = Array.isArray(result.ranked)
        ? result.ranked.map((item: { id?: string }) => item.id).filter((id: unknown): id is string => typeof id === "string")
        : [];
      if (!rankedIds.length) throw new Error("No visually similar Supplier Hub posts found. Try a clearer shoe photo or another angle.");
      setBulkVisualPostIds(rankedIds);
      setFeedTab("news");
      setSearch("");
      setBulkVisualStatus(rankedIds.length + " matching Supplier Hub post(s) found.");
      setShowBulkVisualSearch(false);
      if (bulkVisualPreview) URL.revokeObjectURL(bulkVisualPreview);
      setBulkVisualPreview("");
      setBulkVisualFile(null);
    } catch (error) {
      setBulkVisualStatus(error instanceof Error ? error.message : "Visual search failed. Please try again.");
    } finally {
      setBulkVisualLoading(false);
    }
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
      <header className="site-header bulk-feed-topbar">
        <div className="header-inner">
          <Link className="brand" href="/" aria-label="Sole Market PH home">
            <img className="brand-mark-image" src="/sole-market-logo.svg" alt="Sole Market PH logo" />
            <span>SOLE MARKET <b>PH</b></span>
          </Link>
          <div className="header-actions">
            <button type="button" className="btn bulk-feed-header-action" onClick={() => {
              if (!userId) { window.location.href = "/login?next=/bulk-orders"; return; }
              if (!supplierApproved) { setShowSupplierApplication(true); window.setTimeout(() => document.getElementById("supplier-application")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0); return; }
              setShowComposer(true);
            }}>{supplierApproved ? "＋ Create Bulk Order" : "Become a Supplier"}</button>
            <div className="account-menu-wrap bulk-account-menu-wrap">
              <button type="button" className="account-menu-trigger bulk-feed-profile-link" aria-label="Open account menu" aria-expanded={showAccountMenu} aria-haspopup="menu" onClick={() => setShowAccountMenu(open => !open)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c.5-4.2 3.2-6.5 8-6.5s7.5 2.3 8 6.5"/></svg>
              </button>
              {showAccountMenu && <>
                <button className="mobile-seller-drawer-backdrop" aria-label="Close seller menu" onClick={() => setShowAccountMenu(false)} />
                <aside className="mobile-seller-drawer" aria-label="Seller dashboard menu">
                  <section className="mobile-seller-drawer-profile" aria-label="Seller profile">
                    <div className="mobile-seller-drawer-avatar">{sellerMenuProfile.avatarUrl ? <img src={sellerMenuProfile.avatarUrl} alt="" /> : <span>{sellerMenuProfile.storeName.slice(0,1).toUpperCase()}</span>}</div>
                    <div className="mobile-seller-drawer-profile-copy">
                      <span>WELCOME,</span>
                      <strong>{sellerMenuProfile.storeName}{sellerMenuProfile.verificationStatus === "verified" && <span className="bulk-menu-verified-check">✓</span>}</strong>
                      {sellerMenuProfile.verificationStatus !== "verified" && <small className="mobile-seller-pending">{sellerMenuProfile.verificationStatus === "pending" ? "◷ Verification Pending" : "Seller Verification"}</small>}
                    </div>
                    {sellerMenuProfile.location && <div className="mobile-seller-location-row"><small className="mobile-seller-location"><span aria-hidden="true">📍</span><span>{sellerMenuProfile.location}</span></small></div>}
                    {sellerMenuProfile.verificationStatus === "verified" && <b className="mobile-seller-approved">✓ VERIFIED SELLER</b>}
                  </section>
                  {userId ? <nav>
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
                  </nav> : <Link href="/login" onClick={() => setShowAccountMenu(false)}>Login</Link>}
                </aside>
              </>}
            </div>
          </div>
        </div>
      </header>


      <section className="bulk-feed-banner">
        <div className="bulk-feed-banner-icon">▦</div>
        <div><small>WHOLESALE • DEALER • RESELLER</small><h1>SUPPLIER <span>HUB</span></h1><p>Store supply · Bulk discounts · Wholesale deals</p></div>
        <div className="bulk-feed-banner-shoe">👟</div>
      </section>

      {loading ? <div className="bulk-feed-empty">Loading Supplier Hub…</div> : !supplierApproved ? (
        <section className="supplier-apply-page" id="supplier-application">
          <div className="supplier-apply-card">
            <div className="supplier-apply-intro">
              <div className="supplier-apply-icon">▣</div>
              <div>
                {sellerVerified && <span className="supplier-verified-chip">✓ VERIFIED SELLER</span>}
                <h2>{supplierApplication?.status === "pending" ? "Application Under Review" : supplierApplication?.status === "rejected" ? "Update Your Supplier Application" : "Become a Supplier"}</h2>
                <p>{supplierApplication?.status === "pending" ? "Your application has been submitted. You can access the Supplier Hub once our admin team approves it." : supplierApplication?.status === "rejected" ? "Your previous application was not approved. Review the details below and submit an updated application." : "Apply to become an approved supplier and publish wholesale and bulk offers in the Supplier Hub."}</p>
              </div>
            </div>
            {supplierApplication?.status === "pending" ? (
              <div className="supplier-application-status"><span>◷</span><div><strong>Pending Admin Review</strong><small>Submitted {new Date(supplierApplication.created_at).toLocaleDateString("en-PH")}. We’ll update your access after review.</small></div></div>
            ) : !sellerVerified ? (
              <div className="supplier-application-status supplier-application-warning"><span>!</span><div><strong>Seller Verification Required</strong><small>Complete Marketplace Seller Verification first. After your account is verified, you can apply to become a Supplier.</small><Link href="/verification">Go to Seller Verification →</Link></div></div>
            ) : !showSupplierApplication ? (
              <div className="supplier-apply-cta" style={{display:"grid",gap:12,marginTop:22,padding:20,border:"1px solid #e8def5",borderRadius:18,background:"linear-gradient(135deg,#fbf8ff,#ffffff)"}}>
                <p style={{margin:0,color:"#5f5b68",lineHeight:1.6}}>{supplierApplication?.status === "rejected" ? "Review and update your supplier details, then send them back for approval." : "Ready to offer wholesale and bulk deals? Start your supplier application when you’re ready."}</p>
                <button type="button" className="supplier-apply-submit" onClick={() => setShowSupplierApplication(true)}>{supplierApplication?.status === "rejected" ? "Update Application  ›" : "Apply Now  ›"}</button>
                <small className="supplier-apply-cta-note" style={{color:"#77717f",lineHeight:1.5}}>Your details and documents will only be requested after you continue.</small>
              </div>
            ) : (
              <>
              <button type="button" className="supplier-application-back" onClick={() => setShowSupplierApplication(false)} style={{justifySelf:"start",border:0,background:"transparent",color:"#6230a0",fontWeight:700,padding:"8px 0",cursor:"pointer"}}>← Back to Supplier Hub</button>
              <form className="supplier-application-form" onSubmit={event => { event.preventDefault(); void submitSupplierApplication(); }}>
                <div className="supplier-form-grid">
                  <label>Contact Person *<input required value={applicationDraft.contact_person} onChange={event => setApplicationDraft(v => ({...v,contact_person:event.target.value}))} placeholder="Full name" /></label>
                  <label>Mobile Number *<input required value={applicationDraft.mobile_number} onChange={event => setApplicationDraft(v => ({...v,mobile_number:event.target.value}))} placeholder="09XXXXXXXXX" inputMode="tel" /></label>
                  <label>Email Address *<input required type="email" value={applicationDraft.email} onChange={event => setApplicationDraft(v => ({...v,email:event.target.value}))} placeholder="you@example.com" /></label>
                  <label>Business Type *<select value={applicationDraft.business_type} onChange={event => setApplicationDraft(v => ({...v,business_type:event.target.value}))}><option value="retailer_reseller">Retailer / Reseller</option><option value="wholesaler">Wholesaler</option><option value="distributor">Distributor</option><option value="manufacturer">Manufacturer</option></select></label>
                  <label>Business Registration *<select value={applicationDraft.registration_type} onChange={event => { setApplicationDraft(v => ({...v,registration_type:event.target.value})); setRegistrationDocument(null); setGovernmentIdOne(null); setGovernmentIdTwo(null); }}><option value="NOT_REGISTERED">Not Registered</option><option value="DTI">DTI</option><option value="SEC">SEC</option><option value="CDA">CDA</option><option value="BARANGAY_PERMIT">Barangay Permit</option><option value="MAYORS_PERMIT">Mayor’s Permit</option></select></label>
                  {applicationDraft.registration_type !== "NOT_REGISTERED" ? (
                    <label className="supplier-form-full supplier-document-upload">Business Registration Document *<small>Upload a clear photo or scanned copy of your {applicationDraft.registration_type === "BARANGAY_PERMIT" ? "Barangay Permit" : applicationDraft.registration_type === "MAYORS_PERMIT" ? "Mayor’s Permit" : applicationDraft.registration_type + " certificate"}.</small><input required type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={event => setRegistrationDocument(event.target.files?.[0] || null)} /><small>JPG, PNG, WEBP, or PDF · Maximum 10 MB</small>{registrationDocument && <small className="supplier-document-selected">Selected: {registrationDocument.name}</small>}</label>
                  ) : (
                    <>
                      <label className="supplier-document-upload">Government ID 1 *<small>Upload one valid government-issued ID.</small><input required type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={event => setGovernmentIdOne(event.target.files?.[0] || null)} /><small>JPG, PNG, WEBP, or PDF · Maximum 10 MB</small>{governmentIdOne && <small className="supplier-document-selected">Selected: {governmentIdOne.name}</small>}</label>
                      <label className="supplier-document-upload">Government ID 2 *<small>Upload a second valid government-issued ID.</small><input required type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={event => setGovernmentIdTwo(event.target.files?.[0] || null)} /><small>JPG, PNG, WEBP, or PDF · Maximum 10 MB</small>{governmentIdTwo && <small className="supplier-document-selected">Selected: {governmentIdTwo.name}</small>}</label>
                    </>
                  )}
                  <label className="supplier-form-full">Business Address *<input required value={applicationDraft.business_address} onChange={event => setApplicationDraft(v => ({...v,business_address:event.target.value}))} placeholder="Complete business address" /></label>
                  <label className="supplier-form-full">Business Description *<textarea required rows={4} minLength={30} maxLength={1000} value={applicationDraft.description} onChange={event => setApplicationDraft(v => ({...v,description:event.target.value}))} placeholder="Tell us about your products, wholesale supply, and business experience (at least 30 characters)." /></label>
                  <label>Store / Social Link<input type="url" value={applicationDraft.facebook_url} onChange={event => setApplicationDraft(v => ({...v,facebook_url:event.target.value}))} placeholder="https://your-store-or-social-link" /></label>
                  <label>Instagram URL<input type="url" value={applicationDraft.instagram_url} onChange={event => setApplicationDraft(v => ({...v,instagram_url:event.target.value}))} placeholder="https://instagram.com/..." /></label>
                  <label className="supplier-form-full">Other Store / Website URL<input type="url" value={applicationDraft.other_store_url} onChange={event => setApplicationDraft(v => ({...v,other_store_url:event.target.value}))} placeholder="Optional" /></label>
                </div>
                <p className="supplier-document-privacy">Your verification documents are stored privately and can only be reviewed by authorized SOLE MARKET PH admins.</p>
                {applicationMessage && <p className="supplier-application-message" role="status">{applicationMessage}</p>}
                <button className="supplier-apply-submit" type="submit" disabled={applicationSubmitting}>{applicationSubmitting ? "Submitting Application…" : "Apply to Become a Supplier  ›"}</button>
              </form>
              </>
            )}
            {applicationMessage && supplierApplication?.status === "pending" && <p className="supplier-application-message" role="status">{applicationMessage}</p>}
            <div className="supplier-apply-benefits"><h3>Supplier Benefits</h3><div><span>▦<small>Publish Bulk Offers</small></span><span>％<small>Access Bulk Buyers</small></span><span>⌂<small>Grow Your Business</small></span></div></div>
            <p className="supplier-apply-note">Note: Supplier Hub access is exclusive to approved suppliers. Even if you are a Verified Seller, you still need to apply and receive admin approval.</p>
          </div>
          <div className="supplier-locked-feed"><span>♙</span><h3>Supplier Hub Feed</h3><p>Only approved suppliers can publish and view wholesale offers.</p><div>▣</div><small>Supplier offers will appear here once your application is approved.</small></div>
        </section>
      ) : <>
      <section className="bulk-feed-section">
        <div className="bulk-feed-tools bulk-feed-search-tools">
          <div className="bulk-feed-searchbox">
            <span className="bulk-feed-search-symbol" aria-hidden="true">⌕</span>
            <input value={search} onChange={event => { setSearch(event.target.value); if (bulkVisualPostIds.length) setBulkVisualPostIds([]); }} placeholder="Search products, brands, suppliers…" aria-label="Search bulk orders" />
            {search && <button type="button" className="bulk-feed-search-clear" onClick={() => setSearch("")} aria-label="Clear search">×</button>}
            <button type="button" className={isVoiceSearching ? "bulk-feed-search-action is-listening" : "bulk-feed-search-action"} onClick={() => {
              const browserWindow = window as Window & { SpeechRecognition?: VoiceRecognitionConstructor; webkitSpeechRecognition?: VoiceRecognitionConstructor };
              const SpeechRecognition = browserWindow.SpeechRecognition || browserWindow.webkitSpeechRecognition;
              if (!SpeechRecognition) { window.alert("Voice search is not supported by this browser. Please use Chrome or type your search."); return; }
              if (isVoiceSearching) { voiceRecognitionRef.current?.stop?.(); setIsVoiceSearching(false); return; }
              const recognition = new SpeechRecognition(); voiceRecognitionRef.current = recognition;
              recognition.lang = "en-PH"; recognition.interimResults = false; recognition.maxAlternatives = 1;
              recognition.onstart = () => setIsVoiceSearching(true);
              recognition.onresult = (event: VoiceRecognitionResultEvent) => { const spoken = event.results?.[0]?.[0]?.transcript?.trim(); if (spoken) { setSearch(spoken); setBulkVisualPostIds([]); } };
              recognition.onerror = () => setIsVoiceSearching(false); recognition.onend = () => setIsVoiceSearching(false);
              try { recognition.start(); } catch { setIsVoiceSearching(false); }
            }} aria-label={isVoiceSearching ? "Stop voice search" : "Search by voice"} title={isVoiceSearching ? "Listening — tap to stop" : "Search by voice"}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3m-3 0h6"/></svg>
            </button>
            <button type="button" className="bulk-feed-search-action bulk-feed-camera-action" onClick={() => { setBulkVisualStatus(""); setShowBulkVisualSearch(true); }} aria-label="Search by image" title="Search by image">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H8l1.35-1.7h5.3L16 5h1.5A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z"/><circle cx="12" cy="12" r="3.4"/></svg>
            </button>

          </div>
          {!supplierApproved && (userId ? <span className="bulk-feed-approved-note">Approved suppliers can publish offers</span> : <Link className="bulk-feed-approved-note" href="/login?next=/bulk-orders">Log in to publish</Link>)}
          {bulkVisualPreview && <div className="bulk-visual-selected" style={{display:"flex",alignItems:"center",gap:12,marginTop:10,padding:10,border:"1px solid #e4d9f2",borderRadius:14,background:"#fff"}}>
            <img src={bulkVisualPreview} alt="Selected search" style={{width:64,height:64,objectFit:"cover",borderRadius:10}} />
            <div style={{minWidth:0,flex:1}}><strong style={{display:"block",fontSize:13}}>Photo selected</strong><small style={{display:"block",overflowWrap:"anywhere",color:"#6b6474"}}>{bulkVisualFile?.name || "Selected image"}</small></div>
            <button type="button" onClick={() => { if (bulkVisualPreview) URL.revokeObjectURL(bulkVisualPreview); setBulkVisualPreview(""); setBulkVisualFile(null); setBulkVisualStatus(""); setBulkVisualPostIds([]); }} style={{border:0,background:"transparent",color:"#6230a0",fontWeight:700,padding:8}}>Remove</button>
          </div>}
          {bulkVisualStatus && <p role="status" style={{margin:"6px 2px 0",fontSize:12,color:"#6230a0"}}>{bulkVisualStatus}</p>}
        </div>
        {bulkVisualPostIds.length > 0 && <div className="bulk-visual-results-note" role="status" style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,marginTop:10,padding:"10px 12px",borderRadius:12,background:"#f4edff",color:"#51218b",fontSize:13}}>
          <span>Showing {bulkVisualPostIds.length} visually matching supplier post(s).</span>
          <button type="button" onClick={() => { setBulkVisualPostIds([]); setBulkVisualStatus(""); }} style={{border:0,background:"transparent",color:"#51218b",fontWeight:700}}>Clear</button>
        </div>}
        <nav className="bulk-social-tabs" aria-label="Bulk Orders sections">
          <button type="button" className={feedTab === "news" ? "active" : ""} onClick={() => setFeedTab("news")}><span aria-hidden="true">▤</span><b>News Feed</b></button>
          <button type="button" className={feedTab === "mine" ? "active" : ""} onClick={() => setFeedTab("mine")}><span aria-hidden="true">♙</span><b>My Feed</b></button>
          <button type="button" className="bulk-social-chat-link" onClick={() => void openSoleTalk()}><span aria-hidden="true">▢</span><b>Sole Talk</b>{unreadChatCount > 0 && <em>{unreadChatCount > 99 ? "99+" : unreadChatCount}</em>}</button>
        </nav>
      </section>

      {chatOpen && <div className="sole-talk-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setChatOpen(false); }}>
        <section className="sole-talk-panel" role="dialog" aria-modal="true" aria-label="Sole Talk messages">
          <header className="sole-talk-panel-head"><div><span className="sole-talk-head-icon">▣</span><div><strong>Sole Talk</strong><small>Supplier Hub messages</small></div></div><div className="sole-talk-head-actions"><button type="button" onClick={() => setChatOpen(false)} aria-label="Minimize Sole Talk">—</button><button type="button" onClick={() => setChatOpen(false)} aria-label="Close Sole Talk">×</button></div></header>
          <div className="sole-talk-panel-body">
            <aside className="sole-talk-conversations"><div className="sole-talk-list-title"><strong>Messages</strong><span>{chatConversations.length} chats</span></div>
              <input value={chatSearch} onChange={event => setChatSearch(event.target.value)} placeholder="Search conversations…" />
              {chatConversations.filter(conversation => { const peerId = conversation.participant_one === userId ? conversation.participant_two : conversation.participant_one; const name = chatSellers.find(person => person.id === peerId)?.display_name || "Seller"; return name.toLowerCase().includes(chatSearch.trim().toLowerCase()); }).map(conversation => { const peerId = conversation.participant_one === userId ? conversation.participant_two : conversation.participant_one; const peer = chatSellers.find(person => person.id === peerId); const last = chatMessages.filter(message => message.conversation_id === conversation.id).slice(-1)[0]; return <button type="button" key={conversation.id} className={"sole-talk-conversation "+(activeChatId===conversation.id?"active":"")} onClick={() => setActiveChatId(current => current === conversation.id ? null : conversation.id)}><span className="sole-talk-avatar">{peer?.avatar_url ? <img src={peer.avatar_url} alt="" /> : (peer?.display_name || "S").slice(0,1).toUpperCase()}</span><span><b>{peer?.display_name || "Seller"}</b><small>{last?.body || "Start a conversation"}</small></span></button>; })}
              {chatConversations.length===0 && <p className="sole-talk-empty-list">Your conversations will appear here.</p>}
            </aside>
            <section className="sole-talk-thread">
              {activeChatId ? (() => { const conversation = chatConversations.find(item => item.id === activeChatId); const peerId = conversation ? (conversation.participant_one === userId ? conversation.participant_two : conversation.participant_one) : ""; const peer = chatSellers.find(person => person.id === peerId); const messages = chatMessages.filter(message => message.conversation_id === activeChatId); return <><div className="sole-talk-thread-head"><span className="sole-talk-avatar">{peer?.avatar_url ? <img src={peer.avatar_url} alt="" /> : (peer?.display_name || "S").slice(0,1).toUpperCase()}</span><div style={{flex:1,minWidth:0}}><strong>{peer?.display_name || "Seller"}</strong><small>SOLE MARKET PH member</small></div><button type="button" onClick={() => setVideoCallOpen(true)} style={{display:"inline-flex",alignItems:"center",gap:5,padding:"8px 10px",border:0,borderRadius:9,background:"#0866e8",color:"#fff",fontSize:11,fontWeight:850,whiteSpace:"nowrap",cursor:"pointer"}}>▣ Video Call</button></div><div className="sole-talk-thread-messages">{messages.map(message => <div key={message.id} className={message.sender_id===userId?"mine":""}><p>{message.body}</p><small>{new Date(message.created_at).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</small></div>)}</div><form className="sole-talk-compose" onSubmit={event => {event.preventDefault();void sendPopupMessage();}}><input value={chatDraft} onChange={event => setChatDraft(event.target.value)} placeholder="Type a message…" maxLength={4000} /><button type="submit" disabled={!chatDraft.trim()||chatBusy} aria-label="Send message">➤</button></form></>; })() : <div className="sole-talk-thread-empty"><span>▣</span><strong>Your conversations</strong><p>Select a chat to continue, or open Sole Talk from a supplier’s post.</p></div>}
            </section>
          </div>
          {chatBusy && <div className="sole-talk-loading">Updating messages…</div>}
        </section>
      </div>}
      {showBulkVisualSearch && <div className="visual-search-overlay" role="presentation" style={{position:"fixed",inset:0,zIndex:1000,background:"rgba(15,12,22,.78)",display:"flex",alignItems:"center",justifyContent:"center",padding:12}} onMouseDown={event => { if (event.target === event.currentTarget && !bulkVisualLoading) setShowBulkVisualSearch(false); }}>
        <section className="visual-search-modal" role="dialog" aria-modal="true" aria-labelledby="bulk-visual-search-title" style={{position:"relative",width:"min(680px,100%)",maxHeight:"92vh",overflowY:"auto",border:"1px solid #b46aff",borderRadius:22,background:"#fff",color:"#101828",boxShadow:"0 24px 90px rgba(0,0,0,.35)",padding:20}}>
          <button type="button" className="visual-search-close" aria-label="Close image search" onClick={() => setShowBulkVisualSearch(false)} disabled={bulkVisualLoading}>×</button>
          <div className="visual-search-heading" style={{display:"flex",alignItems:"center",gap:12,paddingRight:34,marginBottom:18}}>
            <span className="visual-search-heading-icon" aria-hidden="true" style={{display:"grid",placeItems:"center",width:48,height:48,flex:"0 0 48px",borderRadius:14,background:"#f2e7ff",color:"#781bd1",fontSize:34,fontWeight:900}}>⌕</span>
            <div><h2 id="bulk-visual-search-title">Search Supplier Hub by Image</h2><p>Upload a shoe photo and we’ll automatically find visually similar supplier posts.</p></div>
          </div>
          <input ref={bulkVisualInputRef} className="visual-search-file-input" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={event => {
            const file = event.target.files?.[0];
            if (!file) return;
            if (!file.type.startsWith("image/")) { setBulkVisualStatus("Please choose an image file."); return; }
            if (file.size > 4 * 1024 * 1024) { setBulkVisualStatus("Image must be 4 MB or smaller for visual search."); return; }
            if (bulkVisualPreview) URL.revokeObjectURL(bulkVisualPreview);
            setBulkVisualPreview(URL.createObjectURL(file));
            setBulkVisualFile(file);
            setBulkVisualStatus("Photo ready. Tap Find Matching Shoes to compare Supplier Hub posts.");
            event.target.value = "";
          }} />
          <div className="visual-search-content">
            <div className="visual-search-upload" style={{minHeight:210,border:"1.5px dashed #a78bca",borderRadius:18,background:"#faf8ff",padding:16,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:14}}>
              {bulkVisualPreview ? <img className="visual-search-upload-preview" style={{width:"100%",height:190,objectFit:"contain",borderRadius:12,background:"#f1f2f5"}} src={bulkVisualPreview} alt="Selected shoe for visual search" /> : <div className="visual-search-empty" style={{display:"flex",flexDirection:"column",alignItems:"center",gap:8,textAlign:"center"}}><span aria-hidden="true">▧</span><strong>Upload or Take a Photo</strong><small>JPG, PNG, WEBP, or HEIC (max 4MB)</small></div>}
              <div className="visual-search-upload-actions" style={{display:"flex",gap:10,flexWrap:"wrap",justifyContent:"center"}}>
                <button type="button" className="visual-search-choose" style={{minHeight:44,padding:"10px 17px",borderRadius:12,border:"1px solid #7619c9",background:"linear-gradient(135deg,#9227e8,#5d16b5)",color:"#fff",fontSize:14,fontWeight:850}} onClick={() => { bulkVisualInputRef.current?.removeAttribute("capture"); bulkVisualInputRef.current?.click(); }}>↑ Choose Photo</button>
                <button type="button" className="visual-search-take" style={{minHeight:44,padding:"10px 17px",borderRadius:12,border:"1px solid #d0d5dd",background:"#fff",color:"#20263a",fontSize:14,fontWeight:850}} onClick={() => { bulkVisualInputRef.current?.setAttribute("capture","environment"); bulkVisualInputRef.current?.click(); }}>◎ Take Photo</button>
              </div>
              {bulkVisualFile && <small className="visual-search-filename">{bulkVisualFile.name}</small>}
            </div>
            {bulkVisualPreview && <div className="visual-search-example"><span>Selected Photo</span><div className="visual-search-example-frame"><img src={bulkVisualPreview} alt="Selected shoe photo" /></div></div>}
          </div>
          {bulkVisualStatus && <p className="visual-search-status" role="status">{bulkVisualStatus}</p>}
          <div className="visual-search-footer" style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:14,marginTop:18,paddingTop:16,borderTop:"1px solid #e4e7ec",flexWrap:"wrap"}}>
            <div><strong>Matching Supplier Posts</strong><small>AI compares the uploaded photo with product images in Supplier Hub.</small></div>
            <button type="button" disabled={!bulkVisualFile || bulkVisualLoading} onClick={() => void runBulkVisualSearch()} style={{minHeight:46,padding:"11px 18px",border:0,borderRadius:12,background:"linear-gradient(135deg,#9227e8,#5d16b5)",color:"#fff",fontWeight:900,whiteSpace:"nowrap",opacity:!bulkVisualFile || bulkVisualLoading ? .45 : 1}}>{bulkVisualLoading ? "Analyzing Photo..." : "⌕ Find Matching Shoes"}</button>
          </div>
          <p className="visual-search-note">Your uploaded photo is used only to compare supplier listings. It is not posted publicly.</p>
        </section>
      </div>}
      {pageError && <div className="bulk-feed-alert" role="alert">{pageError}<button onClick={() => setPageError("")} aria-label="Dismiss">×</button></div>}
      {loading ? <div className="bulk-feed-empty">Loading Bulk Orders…</div> : filteredPosts.length === 0 ? (
        <div className="bulk-feed-empty"><div>▦</div><h3>{search ? "No matching bulk orders" : "No bulk offers posted yet"}</h3><p>{supplierApproved ? "You’re approved. Start by publishing your first wholesale offer." : "Approved supplier offers will appear here."}</p>{supplierApproved && <button className="bulk-feed-create" onClick={() => setShowComposer(true)}>＋ Create your first post</button>}</div>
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
                    <button type="button" className="bulk-feed-pill bulk-feed-talk-link" onClick={() => void openSoleTalk(post.supplier_id)} aria-label={"Sole Talk with " + seller.supplier_name}><span aria-hidden="true">◉</span> Sole Talk</button>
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
      </>}

      {showLogoutConfirm && <div className="bulk-logout-overlay" role="presentation" onMouseDown={event => { if(event.target===event.currentTarget && !isSigningOut) setShowLogoutConfirm(false); }}>
        <section role="alertdialog" aria-modal="true" aria-labelledby="bulk-logout-title">
          <h2 id="bulk-logout-title">Log out of your account?</h2><p>Are you sure you want to log out of SOLE MARKET PH?</p>
          <div><button type="button" onClick={() => setShowLogoutConfirm(false)} disabled={isSigningOut}>Cancel</button><button type="button" disabled={isSigningOut} onClick={async () => { if(!supabase)return; setIsSigningOut(true); const {error}=await supabase.auth.signOut(); setIsSigningOut(false); if(error){setPageError("Unable to log out. Please try again.");setShowLogoutConfirm(false);return;} setShowLogoutConfirm(false);setUserId(null);router.push("/"); }}>{isSigningOut ? "Logging out…" : "Yes, Log Out"}</button></div>
        </section>
      </div>}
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
    {chatOpen && activeChatId && userId && (() => { const activeCallChat = chatConversations.find(item => item.id === activeChatId); const callPeerId = activeCallChat ? (activeCallChat.participant_one === userId ? activeCallChat.participant_two : activeCallChat.participant_one) : ""; return callPeerId ? <WebRTCCallModal conversationId={activeChatId} userId={userId} peerId={callPeerId} peerName={chatSellers.find(person => person.id === callPeerId)?.display_name || undefined} scope="bulk" open={videoCallOpen} onClose={() => setVideoCallOpen(false)} /> : null; })()}
    </main>
  );
}
