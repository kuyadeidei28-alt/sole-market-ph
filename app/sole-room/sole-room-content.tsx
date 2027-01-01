"use client";

import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import Link from "next/link";
import AccountMenu from "@/app/account-menu";
import WebRTCCallModal from "@/app/components/webrtc-call-modal";

type RepostSummary = { post_id: string; repost_count: number; reposted: boolean; latest_member_id: string; latest_at: string };
type Discussion = { id: number; ownerId?: string; author: string; category: string; title: string; body: string; likes: number; comments: number; time: string; createdAt?: string; images?: string[]; taggedSeller?: string; taggedSellerId?: string };

function formatRelativePostTime(createdAt: string | undefined, fallbackId: number, now: number) {
  const parsed = createdAt ? new Date(createdAt).getTime() : Number(fallbackId);
  if (!Number.isFinite(parsed) || parsed <= 0) return "Recently";
  const minutes = Math.max(0, Math.floor((now - parsed) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks} week${weeks === 1 ? "" : "s"} ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months === 1 ? "" : "s"} ago`;
  const years = Math.floor(days / 365);
  return `${years} year${years === 1 ? "" : "s"} ago`;
}

const initialDiscussions: Discussion[] = [];
const discussionFields = "id,owner_id,author,category,title,body,images,tagged_seller,tagged_seller_id,created_at";
type DiscussionMemberProfile = { displayName: string | null; avatarUrl: string | null };
type CommentMention = { id: string; name: string; start: number; end: number };
type MentionOption = { id: string; display_name: string };
type MentionQuery = { postId: number; start: number; end: number; text: string };
type RoomComment = { id: string; post_id: string; author_id: string; body: string; created_at: string; mentions?: CommentMention[] };
function shiftDraftMentions(previous: string, next: string, mentions: CommentMention[]) {
  let start = 0;
  while (start < previous.length && start < next.length && previous[start] === next[start]) start++;
  let oldEnd = previous.length, newEnd = next.length;
  while (oldEnd > start && newEnd > start && previous[oldEnd - 1] === next[newEnd - 1]) { oldEnd--; newEnd--; }
  const delta = newEnd - oldEnd;
  return mentions.flatMap(mention => {
    if (oldEnd <= mention.start) return [{ ...mention, start: mention.start + delta, end: mention.end + delta }];
    if (start >= mention.end) return [mention];
    return [];
  }).filter(mention => next.slice(mention.start, mention.end) === "@" + mention.name);
}
function findMentionQuery(postId: number, value: string, cursor: number, selected: CommentMention[]): MentionQuery | null {
  if (cursor <= 0) return null;
  const start = value.lastIndexOf("@", cursor - 1);
  if (start < 0 || (start > 0 && !/[\s(\[]/.test(value[start - 1])) || selected.some(mention => start >= mention.start && start < mention.end)) return null;
  const text = value.slice(start + 1, cursor);
  if (text.length > 80 || /[@\n\r]/.test(text) || selected.length >= 10) return null;
  return { postId, start, end: cursor, text };
}
function serializedCommentMentions(raw: string, mentions: CommentMention[]) {
  const body = raw.trim();
  const leading = raw.length - raw.trimStart().length;
  return mentions.filter(mention => mention.start >= leading && raw.slice(mention.start, mention.end) === "@" + mention.name && mention.end - leading <= body.length)
    .sort((a, b) => a.start - b.start)
    .map(mention => ({ ...mention, start: Array.from(body.slice(0, mention.start - leading)).length, end: Array.from(body.slice(0, mention.end - leading)).length }));
}
type CommentSummary = { post_id: string; comment_count: number; unread_count: number; latest_unread_at: string | null };
const commentFields = "id,post_id,author_id,body,created_at,mentions";
async function getDiscussionAuthorProfiles(ownerIds: string[]) {
  const profiles: Record<string, DiscussionMemberProfile> = {};
  if (!ownerIds.length) return profiles;
  if (!supabase) throw new Error("Discussion service unavailable.");
  const { data, error } = await supabase.rpc("get_sole_room_author_profiles", { p_owner_ids: Array.from(new Set(ownerIds)) });
  if (error) throw error;
  for (const row of (data || []) as Array<{ id: string; display_name: string | null; avatar_url: string | null }>) {
    profiles[row.id] = { displayName: row.display_name, avatarUrl: row.avatar_url };
  }
  return profiles;
}
type DiscussionRow = { id: string; owner_id: string; author: string; category: string; title: string; body: string; images: string[]; tagged_seller: string | null; tagged_seller_id: string | null; created_at: string };
function fromRow(row: DiscussionRow): Discussion {
  return { id: Number(row.id), ownerId: row.owner_id, author: row.author === "You" ? "SOLE MARKET PH Member" : row.author, category: row.category, title: row.title, body: row.body, likes: 0, comments: 0, time: "Just now", createdAt: row.created_at, images: row.images || [], taggedSeller: row.tagged_seller || undefined, taggedSellerId: row.tagged_seller_id || undefined };
}
function newDiscussionId() {
  const random = crypto.getRandomValues(new Uint32Array(2));
  return (random[0] & 0x1fffff) * 4294967296 + random[1];
}

const categories = ["All", "Sneaker Talk", "Legit Check & Vouching", "Market Updates"];

export default function SoleRoomContent({ embedded = false }: { embedded?: boolean }) {
  const [posts, setPosts] = useState(initialDiscussions);
  const [repostSummaries, setRepostSummaries] = useState<Record<string, RepostSummary>>({});
  const [repostReady, setRepostReady] = useState(false);
  const [repostError, setRepostError] = useState("");
  const [repostBusy, setRepostBusy] = useState<number | null>(null);
  const repostLock = useRef(false);
  const [postsLoaded, setPostsLoaded] = useState(false);
  const [feedError, setFeedError] = useState("");
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [legacyPosts, setLegacyPosts] = useState<Discussion[]>([]);
  const [legacyBusy, setLegacyBusy] = useState(false);
  const [legacyNotice, setLegacyNotice] = useState("");
  const loadSequence = useRef(0);
  const [authorProfile, setAuthorProfile] = useState<{ displayName: string; avatarUrl: string | null }>({ displayName: "", avatarUrl: null });
  const [discussionAuthors, setDiscussionAuthors] = useState<Record<string, DiscussionMemberProfile>>({});
  const [clockNow, setClockNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  const loadDiscussions = useCallback(async () => {
    const request = ++loadSequence.current;
    if (!supabase) { setFeedError("Discussion service unavailable. Please try again."); setPostsLoaded(true); return; }
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (request !== loadSequence.current) return;
      if (!auth.user) {
        setViewerId(null); setPosts([]); setDiscussionAuthors({}); setRepostSummaries({}); setRepostReady(false); setRepostError("");
        setFeedError(authError && authError.name !== "AuthSessionMissingError" ? "Could not check your session. Please try again." : "Sign in to view and create discussions.");
        return;
      }
      setViewerId(auth.user.id);
      const { data: profile } = await supabase.from("profiles").select("display_name,avatar_url").eq("id", auth.user.id).maybeSingle();
      const { data, error } = await supabase.from("sole_room_discussions").select(discussionFields).order("created_at", { ascending: false });
      if (request !== loadSequence.current) return;
      if (error) throw error;
      const rows = (data || []) as DiscussionRow[];
      let repostRows: RepostSummary[] = [];
      let repostLoadError = "";
      if (rows.length) {
        try {
          const { data: summaries, error: summaryError } = await supabase.rpc("get_sole_room_repost_summary", { p_post_ids: rows.map(row => row.id) });
          if (summaryError) throw summaryError;
          repostRows = (summaries || []) as RepostSummary[];
        } catch { repostLoadError = "Unable to load reposts. Please retry."; }
      }
      const authorProfiles = await getDiscussionAuthorProfiles([...rows.map(row => row.owner_id), ...repostRows.map(row => row.latest_member_id)]);
      if (request !== loadSequence.current) return;
      setAuthorProfile({ displayName: String(profile?.display_name || "SOLE MARKET PH Member"), avatarUrl: profile?.avatar_url || null });
      setDiscussionAuthors(current => ({ ...current, ...authorProfiles }));
      setPosts(rows.map(fromRow));
      if (!repostLoadError) setRepostSummaries(Object.fromEntries(repostRows.map(row => [row.post_id, row])));
      setRepostReady(!repostLoadError);
      setRepostError(repostLoadError);
      setFeedError("");
    } catch {
      if (request === loadSequence.current) setFeedError("Unable to load discussions. Please try again.");
    } finally {
      if (request === loadSequence.current) setPostsLoaded(true);
    }
  }, []);
  useEffect(() => {
    void loadDiscussions();
    const refresh = () => { if (document.visibilityState === "visible") void loadDiscussions(); };
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 30000);
    return () => { ++loadSequence.current; window.removeEventListener("focus", refresh); window.clearInterval(timer); };
  }, [loadDiscussions]);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("sole-room-discussions-v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setLegacyPosts(parsed.filter((post: Discussion) => post.author === "You"));
      }
    } catch (error) { console.error("Unable to restore saved Sole Room discussions", error); }
  }, []);
  function removeLegacyPost(id: number) {
    setLegacyPosts(current => current.filter(post => post.id !== id));
    try {
      const saved = JSON.parse(window.localStorage.getItem("sole-room-discussions-v1") || "[]");
      if (Array.isArray(saved)) window.localStorage.setItem("sole-room-discussions-v1", JSON.stringify(saved.filter((post: Discussion) => post.id !== id)));
    } catch (error) { console.error("Unable to update saved Sole Room discussions", error); }
  }
  const [category, setCategory] = useState("All");
  const [soleTalkOpen, setSoleTalkOpen] = useState(false);
  const [showComposer, setShowComposer] = useState(false);
  const [body, setBody] = useState("");
  const [images, setImages] = useState<File[]>([]);
  const [sellerSearch, setSellerSearch] = useState("");
  const [selectedSeller, setSelectedSeller] = useState<{ id: string; name: string } | null>(null);
  const [sellerOptions, setSellerOptions] = useState<Array<{ id: string; name: string }>>([]);
  const [sellerLoading, setSellerLoading] = useState(false);
  const [memberPage, setMemberPage] = useState(0);
  const [memberHasMore, setMemberHasMore] = useState(false);
  const [memberError, setMemberError] = useState("");
  const [memberRetry, setMemberRetry] = useState(0);
  const [tagPreviewName, setTagPreviewName] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [postCategory, setPostCategory] = useState("Sneaker Talk");
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [liked, setLiked] = useState<number[]>([]);
  const [openComments, setOpenComments] = useState<number | null>(null);
  const [commentThreads, setCommentThreads] = useState<Record<number, RoomComment[]>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});
  const [commentMentionDrafts, setCommentMentionDrafts] = useState<Record<number, CommentMention[]>>({});
  const [commentMentionQuery, setCommentMentionQuery] = useState<MentionQuery | null>(null);
  const [commentMentionResults, setCommentMentionResults] = useState<MentionOption[]>([]);
  const [commentMentionLoading, setCommentMentionLoading] = useState(false);
  const [commentMentionError, setCommentMentionError] = useState("");
  const [commentMentionPage, setCommentMentionPage] = useState(0);
  const [commentMentionMore, setCommentMentionMore] = useState(false);
  const [commentMentionRetry, setCommentMentionRetry] = useState(0);
  const commentInputRef = useRef<HTMLInputElement | null>(null);
  const [commentSummaries, setCommentSummaries] = useState<Record<number, CommentSummary>>({});
  const [commentSummaryError, setCommentSummaryError] = useState("");
  const [commentLoading, setCommentLoading] = useState(false);
  const [commentBusy, setCommentBusy] = useState<number | null>(null);
  const [commentErrors, setCommentErrors] = useState<Record<number, string>>({});
  const [commentHighlights, setCommentHighlights] = useState<Record<number, string[]>>({});
  const [commentLimits, setCommentLimits] = useState<Record<number, number>>({});
  const summarySequence = useRef(0);
  const commentSequence = useRef(0);
  const activeCommentRef = useRef<number | null>(null);
  const sendCommentLock = useRef(false);
  const [sellerPreviewId, setSellerPreviewId] = useState<string | null>(null);
  const [sellerPreview, setSellerPreview] = useState<{ seller: { display_name: string; avatar_url?: string | null; location?: string | null; bio?: string | null }; products?: Array<{ id: string }> } | null>(null);
  const [sellerPreviewLoading, setSellerPreviewLoading] = useState(false);
  const [miniChat, setMiniChat] = useState<{ sellerId: string; sellerName: string; sellerLocation: string | null; conversationId: string } | null>(null);
  const [miniChatVideoCallOpen, setMiniChatVideoCallOpen] = useState(false);
  const [miniChatIsSelf, setMiniChatIsSelf] = useState(false);
  const [miniChatMessages, setMiniChatMessages] = useState<Array<{ id: string; conversation_id: string; sender_id: string; recipient_id: string; body: string; created_at: string }>>([]);
  const [miniChatUserId, setMiniChatUserId] = useState<string | null>(null);
  const [miniChatDraft, setMiniChatDraft] = useState("");
  const [miniChatBusy, setMiniChatBusy] = useState(false);
  const [miniChatError, setMiniChatError] = useState("");
  const [miniChatMinimized, setMiniChatMinimized] = useState(false);
  const [publishMessage, setPublishMessage] = useState("");
  const [postMenuOpen, setPostMenuOpen] = useState<number | null>(null);
  const [editingPost, setEditingPost] = useState<Discussion | null>(null);
  const [editBody, setEditBody] = useState("");
  const [editMessage, setEditMessage] = useState("");
  const [editBusy, setEditBusy] = useState(false);
  const [sharePost, setSharePost] = useState<Discussion | null>(null);
  const [shareSearch, setShareSearch] = useState("");
  const [shareSellers, setShareSellers] = useState<Array<{ id: string; name: string }>>([]);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareNotice, setShareNotice] = useState("");
  const [sharedItems, setSharedItems] = useState<Array<{ id: string; sender_id: string; original_post_id: string; post_snapshot: Discussion; created_at: string }>>([]);
  const [sharedLoading, setSharedLoading] = useState(false);
  const [sharedNotice, setSharedNotice] = useState("");
  const [selectedShared, setSelectedShared] = useState<Discussion | null>(null);
  const [photoViewer, setPhotoViewer] = useState<{ images: string[]; index: number; title: string } | null>(null);
  const photoTouchStartX = useRef<number | null>(null);
  useEffect(() => {
    if (!photoViewer) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setPhotoViewer(null); };
    window.addEventListener("keydown", handleKeyDown);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", handleKeyDown); };
  }, [photoViewer]);
  const filtered = useMemo(() => {
    const visible = posts.filter(post => category === "All" || (category === "My Posts" && !!viewerId && post.ownerId === viewerId) || (category === "ReHype" && !!viewerId && repostReady && repostSummaries[String(post.id)]?.reposted));
    if ((category !== "All" && category !== "ReHype") || !Object.keys(repostSummaries).length) return visible;
    const activity = (post: Discussion) => Math.max(Date.parse(post.createdAt || "") || 0, Date.parse(repostSummaries[String(post.id)]?.latest_at || "") || 0);
    return visible.sort((a, b) => activity(b) - activity(a));
  }, [posts, category, viewerId, repostSummaries, repostReady]);
  async function toggleRepost(post: Discussion) {
    if (!supabase || !viewerId || !repostReady || repostLock.current) return;
    repostLock.current = true; setRepostBusy(post.id); setRepostError("");
    try {
      const id = String(post.id);
      const existing = repostSummaries[id]?.reposted;
      const { error } = existing
        ? await supabase.from("sole_room_reposts").delete().eq("post_id", id).eq("member_id", viewerId)
        : await supabase.from("sole_room_reposts").insert({ post_id: id });
      if (error && error.code !== "23505") throw error;
      await loadDiscussions();
    } catch { setRepostError("Unable to update repost. Please retry."); }
    finally { repostLock.current = false; setRepostBusy(null); }
  }
  const postIdsKey = posts.map(post => String(post.id)).join("|");
  const unreadCount = Object.values(commentSummaries).reduce((total, summary) => total + Number(summary.unread_count || 0), 0);
  const activeCommentPost = filtered.find(post => post.id === openComments);
  const activeCommentId = activeCommentPost?.id ?? null;
  const activeCommentOwner = activeCommentPost?.ownerId;
  const activeCommentLimit = activeCommentId === null ? 50 : (commentLimits[activeCommentId] || 50);

  const refreshCommentSummary = useCallback(async () => {
    const request = ++summarySequence.current;
    if (!supabase || !viewerId || !postIdsKey) {
      setCommentSummaries({}); setCommentSummaryError(""); return;
    }
    try {
      const { data, error } = await supabase.rpc("get_sole_room_comment_summary", { p_post_ids: postIdsKey.split("|") });
      if (request !== summarySequence.current) return;
      if (error) throw error;
      const summaries: Record<number, CommentSummary> = {};
      for (const row of (data || []) as CommentSummary[]) summaries[Number(row.post_id)] = { ...row, comment_count: Number(row.comment_count), unread_count: Number(row.unread_count) };
      setCommentSummaries(summaries);
      setCommentSummaryError("");
    } catch {
      if (request === summarySequence.current) setCommentSummaryError("Unable to refresh comment notifications.");
    }
  }, [postIdsKey, viewerId]);

  useEffect(() => {
    setCommentSummaries({});
    setCommentThreads({});
    setCommentHighlights({});
    setCommentDrafts({}); setCommentMentionDrafts({}); setCommentMentionQuery(null);
  }, [viewerId]);
  useEffect(() => {
    void refreshCommentSummary();
    const refresh = () => { if (document.visibilityState === "visible") void refreshCommentSummary(); };
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 10000);
    return () => { ++summarySequence.current; window.removeEventListener("focus", refresh); window.clearInterval(timer); };
  }, [refreshCommentSummary]);

  const loadCommentThread = useCallback(async (postId: number, ownerId: string | undefined, limit: number, initial = false) => {
    if (!supabase || !viewerId || activeCommentRef.current !== postId) return;
    const request = ++commentSequence.current;
    const client = supabase;
    if (initial) setCommentLoading(true);
    try {
      const { data, error } = await client.from("sole_room_comments").select(commentFields).eq("post_id", String(postId)).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(limit);
      if (request !== commentSequence.current || activeCommentRef.current !== postId) return;
      if (error) throw error;
      const rows = (data || []) as RoomComment[];
      const profiles = await getDiscussionAuthorProfiles(rows.map(row => row.author_id));
      if (request !== commentSequence.current || activeCommentRef.current !== postId) return;
      setDiscussionAuthors(current => ({ ...current, ...profiles }));
      setCommentThreads(current => ({ ...current, [postId]: rows }));
      setCommentErrors(current => ({ ...current, [postId]: "" }));
      if (ownerId === viewerId && document.visibilityState === "visible") {
        const incomingIds = rows.filter(row => row.author_id !== viewerId).map(row => row.id);
        const unreadIds: string[] = [];
        for (let offset = 0; offset < incomingIds.length; offset += 50) {
          const batch = incomingIds.slice(offset, offset + 50);
          const { data: receipts, error: readError } = await client.from("sole_room_comment_reads").select("comment_id").in("comment_id", batch);
          if (request !== commentSequence.current || activeCommentRef.current !== postId || document.visibilityState !== "visible") return;
          if (readError) throw readError;
          const read = new Set((receipts || []).map((row: { comment_id: string }) => row.comment_id));
          unreadIds.push(...batch.filter(id => !read.has(id)));
        }
        if (unreadIds.length && activeCommentRef.current === postId && document.visibilityState === "visible") {
          const { error: receiptError } = await client.from("sole_room_comment_reads").upsert(unreadIds.map(comment_id => ({ comment_id })), { onConflict: "comment_id", ignoreDuplicates: true });
          if (receiptError) throw receiptError;
          if (request === commentSequence.current && activeCommentRef.current === postId) setCommentHighlights(current => ({ ...current, [postId]: Array.from(new Set([...(current[postId] || []), ...unreadIds])) }));
          void refreshCommentSummary();
        }
      }
    } catch { if (request === commentSequence.current) setCommentErrors(current => ({ ...current, [postId]: "Unable to load comments or update their read status. Please retry." })); }
    finally { if (request === commentSequence.current) setCommentLoading(false); }
  }, [viewerId, refreshCommentSummary]);

  useEffect(() => {
    activeCommentRef.current = activeCommentId;
    if (activeCommentId === null) { setCommentLoading(false); return; }
    void loadCommentThread(activeCommentId, activeCommentOwner, activeCommentLimit, true);
    const refresh = () => { if (document.visibilityState === "visible") void loadCommentThread(activeCommentId, activeCommentOwner, activeCommentLimit); };
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 10000);
    return () => { ++commentSequence.current; activeCommentRef.current = null; window.removeEventListener("focus", refresh); window.clearInterval(timer); };
  }, [activeCommentId, activeCommentOwner, activeCommentLimit, loadCommentThread]);

  function updateCommentMentionQuery(next: MentionQuery | null) {
    if (!next || commentMentionQuery?.postId !== next.postId || commentMentionQuery?.start !== next.start || commentMentionQuery?.text !== next.text) {
      setCommentMentionPage(0); setCommentMentionResults([]); setCommentMentionMore(false);
    }
    setCommentMentionQuery(next);
  }
  function changeCommentDraft(postId: number, value: string, cursor: number) {
    const nextMentions = shiftDraftMentions(commentDrafts[postId] || "", value, commentMentionDrafts[postId] || []);
    setCommentDrafts(current => ({ ...current, [postId]: value }));
    setCommentMentionDrafts(current => ({ ...current, [postId]: nextMentions }));
    updateCommentMentionQuery(findMentionQuery(postId, value, cursor, nextMentions));
  }
  useEffect(() => {
    if (!supabase || !viewerId || !commentMentionQuery || commentMentionQuery.postId !== activeCommentId) {
      setCommentMentionLoading(false); setCommentMentionError(""); return;
    }
    const client = supabase;
    let active = true;
    setCommentMentionLoading(true); setCommentMentionError("");
    const timer = window.setTimeout(async () => {
      try {
        const { data, error } = await client.rpc("list_sole_room_tag_members", { p_search: commentMentionQuery.text, p_offset: commentMentionPage * 50 });
        if (!active) return;
        if (error) throw error;
        const members = (data || []) as MentionOption[];
        setCommentMentionResults(current => commentMentionPage === 0 ? members.slice(0, 50) : [...current, ...members.slice(0, 50).filter(member => !current.some(existing => existing.id === member.id))]);
        setCommentMentionMore(members.length > 50);
      } catch { if (active) setCommentMentionError("Unable to load members."); }
      finally { if (active) setCommentMentionLoading(false); }
    }, 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [viewerId, activeCommentId, commentMentionQuery?.postId, commentMentionQuery?.start, commentMentionQuery?.text, commentMentionPage, commentMentionRetry]);
  function selectCommentMember(postId: number, member: MentionOption) {
    if (!commentMentionQuery || commentMentionQuery.postId !== postId) return;
    const raw = commentDrafts[postId] || "";
    const { start, end } = commentMentionQuery;
    const tag = "@" + member.display_name;
    const after = raw.slice(end);
    const suffix = after.length && /^\s/.test(after) ? "" : " ";
    const value = raw.slice(0, start) + tag + suffix + after;
    if (value.length > 500) { setCommentMentionError("The comment is too long. Shorten it before tagging."); return; }
    const nextMentions = shiftDraftMentions(raw, value, commentMentionDrafts[postId] || []);
    nextMentions.push({ id: member.id, name: member.display_name, start, end: start + tag.length });
    setCommentDrafts(current => ({ ...current, [postId]: value }));
    setCommentMentionDrafts(current => ({ ...current, [postId]: nextMentions.sort((a, b) => a.start - b.start) }));
    setCommentMentionQuery(null); setCommentMentionResults([]); setCommentMentionPage(0);
    const cursor = start + tag.length + suffix.length;
    window.requestAnimationFrame(() => { commentInputRef.current?.focus(); commentInputRef.current?.setSelectionRange(cursor, cursor); });
  }
  function renderCommentBody(comment: RoomComment) {
    const chars = Array.from(comment.body);
    const parts: ReactNode[] = [];
    let cursor = 0;
    for (const mention of (Array.isArray(comment.mentions) ? [...comment.mentions] : []).sort((a, b) => a.start - b.start)) {
      if (!Number.isInteger(mention.start) || !Number.isInteger(mention.end) || mention.start < cursor || mention.end <= mention.start || mention.end > chars.length || chars.slice(mention.start, mention.end).join("") !== "@" + mention.name) continue;
      parts.push(chars.slice(cursor, mention.start).join(""));
      parts.push(<button key={mention.id + ":" + mention.start} type="button" onClick={() => { setTagPreviewName(mention.name); setSellerPreviewId(mention.id); }} style={{ display: "inline", padding: 0, border: 0, background: "transparent", color: "#0866e8", fontWeight: 850, fontSize: "inherit", cursor: "pointer", overflowWrap: "anywhere" }}>{"@" + mention.name}</button>);
      cursor = mention.end;
    }
    parts.push(chars.slice(cursor).join(""));
    return parts;
  }
  function showDiscussionComments(postId: number, scroll = false) {
    if (openComments !== postId) setCommentHighlights(current => ({ ...current, [postId]: [] }));
    setOpenComments(postId);
    if (scroll) window.setTimeout(() => document.getElementById("sole-room-comments-" + postId)?.scrollIntoView({ behavior: "smooth", block: "start" }), 160);
  }
  function openMyPosts() {
    setCategory("My Posts");
    const newest = posts.filter(post => post.ownerId === viewerId && Number(commentSummaries[post.id]?.unread_count || 0) > 0)
      .sort((a, b) => String(commentSummaries[b.id]?.latest_unread_at || "").localeCompare(String(commentSummaries[a.id]?.latest_unread_at || "")))[0];
    if (newest) showDiscussionComments(newest.id, true);
  }
  async function sendDiscussionComment(post: Discussion) {
    const raw = commentDrafts[post.id] || "";
    const value = raw.trim();
    if (!supabase || !viewerId || !value || sendCommentLock.current) return;
    const mentions = serializedCommentMentions(raw, commentMentionDrafts[post.id] || []);
    sendCommentLock.current = true; setCommentBusy(post.id);
    setCommentErrors(current => ({ ...current, [post.id]: "" }));
    try {
      const { error } = await supabase.from("sole_room_comments").insert({ post_id: String(post.id), body: value, mentions });
      if (error) throw error;
      setCommentDrafts(current => ({ ...current, [post.id]: current[post.id]?.trim() === value ? "" : current[post.id] }));
      setCommentMentionDrafts(current => ({ ...current, [post.id]: [] }));
      setCommentMentionQuery(null);
      void refreshCommentSummary();
      if (activeCommentRef.current === post.id) await loadCommentThread(post.id, post.ownerId, commentLimits[post.id] || 50);
    } catch { setCommentErrors(current => ({ ...current, [post.id]: "Unable to send comment. Your message is still here; please check any member tags and try again." })); }
    finally { sendCommentLock.current = false; setCommentBusy(null); }
  }
  const unpublishedLegacy = legacyPosts.filter(post => !posts.some(remote => remote.id === post.id));
  const isMine = (post: Discussion) => !!viewerId && post.ownerId === viewerId;
  function getPostAuthor(post: Discussion) {
    const profile = post.ownerId ? discussionAuthors[post.ownerId] : undefined;
    return {
      name: profile?.displayName || (isMine(post) ? authorProfile.displayName : "") || post.author || "SOLE MARKET PH Member",
      avatarUrl: profile?.avatarUrl || (isMine(post) ? authorProfile.avatarUrl : null)
    };
  }
  async function recoverLegacy(post: Discussion) {
    if (!supabase || legacyBusy) return;
    if (!window.confirm("Publish this discussion saved on this device to the community under your signed-in account?")) return;
    setLegacyBusy(true); setLegacyNotice("");
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Please sign in before publishing.");
      const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", auth.user.id).maybeSingle();
      const author = String(profile?.display_name || auth.user.email?.split("@")[0] || "SOLE MARKET PH Member");
      const { data, error } = await supabase.from("sole_room_discussions").insert({ id: String(post.id), owner_id: auth.user.id, author, category: post.category, title: post.title, body: post.body, images: post.images || [], tagged_seller: post.taggedSeller || null, tagged_seller_id: post.taggedSellerId || null }).select(discussionFields).single();
      if (error || !data) throw new Error("Unable to publish this saved discussion. It is still saved on this device.");
      ++loadSequence.current;
      setViewerId(auth.user.id);
      setPosts(current => [fromRow(data), ...current.filter(item => item.id !== post.id)]);
      removeLegacyPost(post.id);
      setLegacyNotice("Discussion published.");
      void loadDiscussions();
    } catch (error) { setLegacyNotice(error instanceof Error ? error.message : "Unable to publish this saved discussion."); }
    finally { setLegacyBusy(false); }
  }

  function beginEditPost(post: Discussion) {
    setEditingPost(post);
    setEditBody(post.body);
    setEditMessage("");
    setPostMenuOpen(null);
  }

  async function saveEditedPost() {
    if (!supabase || !editingPost || !isMine(editingPost) || !editBody.trim() || editBusy) return;
    setEditBusy(true); setEditMessage("");
    try {
      const { data, error } = await supabase.from("sole_room_discussions").update({ body: editBody.trim() }).eq("id", String(editingPost.id)).eq("owner_id", viewerId).select(discussionFields).single();
      if (error || !data) throw new Error("Unable to save changes. Please try again.");
      ++loadSequence.current;
      setPosts(current => current.map(post => post.id === editingPost.id ? fromRow(data) : post));
      setEditingPost(null);
      void loadDiscussions();
    } catch (error) { setEditMessage(error instanceof Error ? error.message : "Unable to save changes."); }
    finally { setEditBusy(false); }
  }

  async function deleteOwnPost(post: Discussion) {
    setPostMenuOpen(null);
    if (!supabase || !isMine(post)) return;
    if (!window.confirm("Delete this discussion? This cannot be undone.")) return;
    const { data, error } = await supabase.from("sole_room_discussions").delete().eq("id", String(post.id)).eq("owner_id", viewerId).select("id").single();
    if (error || !data) { setFeedError("Unable to delete this discussion. Please try again."); return; }
    ++loadSequence.current;
    setPosts(current => current.filter(item => item.id !== post.id));
    removeLegacyPost(post.id);
    setLiked(current => current.filter(id => id !== post.id));
    setCommentThreads(current => { const next = { ...current }; delete next[post.id]; return next; });
    setCommentSummaries(current => { const next = { ...current }; delete next[post.id]; return next; });
    setOpenComments(current => current === post.id ? null : current);
    void loadDiscussions();
  }

  useEffect(() => {
    if (category !== "Shared with Me" || !supabase) return;
    let active = true;
    setSharedLoading(true);
    void (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) {
        if (active) { setSharedItems([]); setSharedLoading(false); }
        return;
      }
      const { data, error } = await supabase.from("sole_room_discussion_shares").select("id,sender_id,original_post_id,post_snapshot,created_at").eq("recipient_id", auth.user.id).order("created_at", { ascending: false }).limit(100);
      if (!active) return;
      if (error) setShareNotice("Hindi ma-load ang shared discussions. Pakisubukan ulit.");
      else setSharedItems((data || []) as typeof sharedItems);
      setSharedLoading(false);
    })();
    return () => { active = false; };
  }, [category]);

  async function openShareDialog(post: Discussion) {
    if (!supabase) { setShareNotice("Hindi available ang sharing sa ngayon."); return; }
    setSharePost(post);
    setShareSearch("");
    setShareNotice("");
    setShareBusy(true);
    const { data, error } = await supabase.rpc("list_bulk_chat_sellers");
    if (error) setShareNotice("Hindi ma-load ang verified sellers. Pakisubukan ulit.");
    else {
      const sellers = (data || []).map((row: { id: string; display_name: string | null }) => ({ id: row.id, name: String(row.display_name || "").trim() })).filter((row: { id: string; name: string }) => row.id && row.name);
      const { data: auth } = await supabase.auth.getUser();
      if (auth.user && !sellers.some((seller: { id: string }) => seller.id === auth.user?.id)) {
        const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", auth.user.id).maybeSingle();
        sellers.unshift({ id: auth.user.id, name: String(profile?.display_name || auth.user.user_metadata?.full_name || auth.user.email || "My account") + " (You)" });
      }
      setShareSellers(sellers);
    }
    setShareBusy(false);
  }

  async function openSharedDiscussion(item: { original_post_id: string; post_snapshot: Discussion }) {
    setSharedNotice("");
    if (!supabase) { setSharedNotice("Discussion service unavailable."); return; }
    const { data, error } = await supabase.from("sole_room_discussions").select(discussionFields).eq("id", item.original_post_id).maybeSingle();
    if (error || !data) { setSharedNotice(error ? "Unable to load this discussion. Please try again." : "The original discussion is no longer available."); return; }
    const original = fromRow(data);
    if (original.ownerId && !discussionAuthors[original.ownerId]) {
      try {
        const profiles = await getDiscussionAuthorProfiles([original.ownerId]);
        setDiscussionAuthors(current => ({ ...current, ...profiles }));
      } catch { setSharedNotice("Unable to load the discussion author. Please try again."); return; }
    }
    setPosts(current => [original, ...current.filter(post => String(post.id) !== String(original.id))]);
    setSelectedShared(null);
    setCategory("All");
    window.setTimeout(() => {
      const target = document.getElementById("sole-room-post-" + original.id);
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 180);
  }

  async function sendDiscussionShare(recipientId: string) {
    if (!supabase || !sharePost || shareBusy) return;
    setShareBusy(true);
    setShareNotice("");
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      setShareBusy(false);
      window.location.href = "/login?next=/sole-room";
      return;
    }
    const { data: original, error: originalError } = await supabase.from("sole_room_discussions").select(discussionFields).eq("id", String(sharePost.id)).maybeSingle();
    if (originalError || !original) {
      setShareNotice("Hindi mahanap ang original discussion. Pakisubukan ulit.");
      setShareBusy(false);
      return;
    }
    const { error } = await supabase.from("sole_room_discussion_shares").insert({
      sender_id: auth.user.id,
      recipient_id: recipientId,
      original_post_id: String(sharePost.id),
      post_snapshot: fromRow(original)
    });
    if (error) setShareNotice("Hindi naipadala ang discussion. Pakisubukan ulit.");
    else {
      setShareNotice("Discussion shared successfully.");
      setSharePost(null);
    }
    setShareBusy(false);
  }

  async function openMiniChat(post: Discussion) {
    if (!supabase) { setMiniChatError("Hindi available ang chat connection sa ngayon."); return; }
    const taggedName = (post.taggedSeller || "").replace(/^@/, "").trim();
    if (!post.taggedSellerId && !taggedName) { setMiniChatError("Walang seller na naka-tag sa discussion na ito."); return; }
    setMiniChatBusy(true); setMiniChatError(""); setMiniChatMinimized(false); setMiniChatIsSelf(false);
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (authError || !uid) { window.location.href = "/login?next=/sole-room"; return; }

      if (post.taggedSellerId === uid) {
        const { data: profile } = await supabase.from("profiles").select("display_name,location").eq("id", uid).maybeSingle();
        const selfName = profile?.display_name || auth.user?.user_metadata?.full_name || auth.user?.email || "Myself";
        const { data: history, error: historyError } = await supabase.from("self_chat_messages").select("*").eq("owner_id", uid).order("created_at", { ascending: true }).limit(500);
        if (historyError) throw new Error(historyError.message);
        setMiniChatUserId(uid);
        setMiniChatMessages((history || []).map((item: { id: string; owner_id: string; body: string; created_at: string }) => ({ id: item.id, conversation_id: "self", sender_id: uid, recipient_id: uid, body: item.body, created_at: item.created_at })));
        setMiniChatIsSelf(true);
        setMiniChat({ sellerId: uid, sellerName: String(selfName) + " (You)", sellerLocation: profile?.location || null, conversationId: "self" });
        return;
      }

      const { data: people, error: peopleError } = await supabase.rpc("list_bulk_chat_sellers");
      if (peopleError) throw new Error("Hindi ma-load ang verified seller directory. Pakisubukan ulit.");

      const availableSellers = (people || []) as Array<{ id: string; display_name: string | null; location?: string | null }>;
      let seller = availableSellers.find(item => !!post.taggedSellerId && item.id === post.taggedSellerId)
        || (!post.taggedSellerId ? availableSellers.find(item => !!taggedName && (item.display_name || "").trim().replace(/^@/, "").toLowerCase() === taggedName.toLowerCase()) : undefined);

      // Legacy discussions may have only a seller name, or an outdated seller ID.
      // Resolve the tag against approved marketplace listings, then match that owner
      // to the verified TALK directory before opening the existing conversation.
      if (!seller && (taggedName || post.taggedSellerId)) {
        let productQuery = supabase.from("products").select("seller_id,seller_name").eq("status", "approved").not("seller_id", "is", null).limit(100);
        if (post.taggedSellerId) productQuery = productQuery.eq("seller_id", post.taggedSellerId);
        else productQuery = productQuery.ilike("seller_name", taggedName);
        const { data: products, error: productError } = await productQuery;
        if (productError) throw new Error("Hindi ma-verify ang seller tag mula sa marketplace listings.");
        const matchedProduct = (products || []).find((row: { seller_id: string | null; seller_name: string | null }) => {
          const rowName = (row.seller_name || "").trim().replace(/^@/, "").toLowerCase();
          return !!row.seller_id && (!taggedName || rowName === taggedName.toLowerCase());
        });
        if (matchedProduct?.seller_id) seller = availableSellers.find(item => item.id === matchedProduct.seller_id);
      }

      if (!seller) {
        throw new Error("This member is not available in Sole Talk. Only verified sellers can receive Sole Talk chats.");
      }
      if (uid === seller.id) throw new Error("Sarili mong account ito.");

      const pair = [uid, seller.id].sort();
      let { data: conversation, error: conversationError } = await supabase.from("bulk_chat_conversations").select("*").eq("participant_one", pair[0]).eq("participant_two", pair[1]).maybeSingle();
      if (!conversation && !conversationError) {
        const created = await supabase.from("bulk_chat_conversations").insert({ participant_one: pair[0], participant_two: pair[1] }).select("*").single();
        conversation = created.data; conversationError = created.error;
      }
      if (conversationError || !conversation) throw new Error(conversationError?.message || "Hindi mabuksan ang conversation.");

      const { data: history, error: historyError } = await supabase.from("bulk_chat_messages").select("*").eq("conversation_id", conversation.id).order("created_at", { ascending: true }).limit(500);
      if (historyError) throw new Error(historyError.message);
      setMiniChatUserId(uid);
      setMiniChatMessages((history || []) as Array<{ id: string; conversation_id: string; sender_id: string; recipient_id: string; body: string; created_at: string }>);
      setMiniChat({ sellerId: seller.id, sellerName: seller.display_name || taggedName || "Verified Seller", sellerLocation: seller.location || null, conversationId: conversation.id });
    } catch (error) {
      setMiniChatError(error instanceof Error ? error.message : "Hindi mabuksan ang chat. Pakisubukan ulit.");
    } finally {
      setMiniChatBusy(false);
    }
  }

  useEffect(() => {
    if (!miniChat || !supabase || miniChatIsSelf) return;
    const channel = supabase.channel("sole-room-mini-" + miniChat.conversationId)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "bulk_chat_messages", filter: "conversation_id=eq." + miniChat.conversationId }, payload => {
        const next = payload.new as { id: string; conversation_id: string; sender_id: string; recipient_id: string; body: string; created_at: string };
        setMiniChatMessages(current => current.some(item => item.id === next.id) ? current : [...current, next]);
      }).subscribe();
    return () => { void supabase?.removeChannel(channel); };
  }, [miniChat?.conversationId, miniChatIsSelf]);

  async function sendMiniChatMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !miniChat || !miniChatUserId || !miniChatDraft.trim() || miniChatBusy) return;
    setMiniChatBusy(true); setMiniChatError("");
    if (miniChatIsSelf) {
      const { data, error } = await supabase.from("self_chat_messages").insert({ owner_id: miniChatUserId, body: miniChatDraft.trim() }).select("*").single();
      if (error) setMiniChatError(error.message);
      else {
        setMiniChatMessages(current => [...current, { id: data.id, conversation_id: "self", sender_id: miniChatUserId, recipient_id: miniChatUserId, body: data.body, created_at: data.created_at }]);
        setMiniChatDraft("");
      }
      setMiniChatBusy(false);
      return;
    }
    const { data, error } = await supabase.from("bulk_chat_messages").insert({
      conversation_id: miniChat.conversationId, sender_id: miniChatUserId, recipient_id: miniChat.sellerId, body: miniChatDraft.trim()
    }).select("*").single();
    if (error) setMiniChatError(error.message);
    else {
      setMiniChatMessages(current => current.some(item => item.id === data.id) ? current : [...current, data as typeof current[number]]);
      setMiniChatDraft("");
      await supabase.from("bulk_chat_conversations").update({ updated_at: new Date().toISOString() }).eq("id", miniChat.conversationId);
    }
    setMiniChatBusy(false);
  }
  useEffect(() => {
    if (!showComposer || postCategory !== "Legit Check & Vouching" || selectedSeller) return;
    if (!supabase || !viewerId) {
      setSellerOptions([]); setMemberHasMore(false); setSellerLoading(false);
      setMemberError(viewerId ? "Member directory unavailable." : "");
      return;
    }
    let active = true;
    const client = supabase;
    setSellerLoading(true); setMemberError("");
    if (memberPage === 0) { setSellerOptions([]); setMemberHasMore(false); }
    const timer = window.setTimeout(async () => {
      try {
        const { data, error } = await client.rpc("list_sole_room_tag_members", { p_search: sellerSearch, p_offset: memberPage * 50 });
        if (!active) return;
        if (error) throw error;
        const rows = (data || []) as Array<{ id: string; display_name: string }>;
        const options = rows.slice(0, 50).map(row => ({ id: row.id, name: row.display_name }));
        setSellerOptions(current => memberPage === 0 ? options : [...current, ...options.filter(row => !current.some(existing => existing.id === row.id))]);
        setMemberHasMore(rows.length > 50);
      } catch {
        if (active) setMemberError("Unable to load members. Please try again.");
      } finally { if (active) setSellerLoading(false); }
    }, 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [showComposer, postCategory, selectedSeller, viewerId, sellerSearch, memberPage, memberRetry]);
  useEffect(() => {
    if (!sellerPreviewId || !supabase) return;
    let active = true;
    setSellerPreviewLoading(true);
    setSellerPreview(null);
    supabase.rpc("get_public_marketplace_seller_stock", { p_seller_id: sellerPreviewId }).then(({ data, error }) => {
      if (!active) return;
      if (error) console.warn("Seller preview unavailable", error);
      setSellerPreview(data || null);
      setSellerPreviewLoading(false);
    });
    return () => { active = false; };
  }, [sellerPreviewId]);
  function openAuthorSellerPreview(post: Discussion) {
    const author = getPostAuthor(post);
    setTagPreviewName(author.name);
    setSellerPreviewId(post.ownerId || "unavailable");
  }

  async function openSellerPreview(post: Discussion) {
    setTagPreviewName(post.taggedSeller || "SOLE MARKET PH Member");
    if (post.taggedSellerId) {
      setSellerPreviewId(post.taggedSellerId);
      return;
    }
    if (!post.taggedSeller || !supabase) return;
    const { data, error } = await supabase.from("products").select("seller_id").eq("seller_name", post.taggedSeller).eq("status", "approved").limit(1).maybeSingle();
    if (error || !data?.seller_id) {
      setSellerPreview(null);
      setSellerPreviewId("unavailable");
      return;
    }
    setSellerPreviewId(data.seller_id);
  }
  async function publish() {
    if (uploading) return;
    if (!body.trim()) { setPublishMessage("Please write your discussion."); return; }
    
    if (postCategory !== "Legit Check & Vouching" && images.length) { setPublishMessage("Photo uploads are only available for Legit Check & Vouching."); return; }
    setUploading(true); setPublishMessage("");
    try {
      if (!supabase) throw new Error("Discussion service unavailable. Please try again.");
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) throw new Error("Please sign in before publishing a discussion.");
      const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", authData.user.id).maybeSingle();
      const author = String(profile?.display_name || authData.user.email?.split("@")[0] || "SOLE MARKET PH Member");
      const uploadedImages: string[] = [];
      if (images.length) {
        for (const file of images) {
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
          const filePath = `${authData.user.id}/sole-room/${Date.now()}-${Math.random().toString(36).slice(2)}-${safeName}`;
          const { error } = await supabase.storage.from("product-images").upload(filePath, file, { upsert: false, contentType: file.type });
          if (error) throw error;
          const { data } = supabase.storage.from("product-images").getPublicUrl(filePath);
          uploadedImages.push(data.publicUrl);
        }
      }
      const { data, error } = await supabase.from("sole_room_discussions").insert({
        id: String(newDiscussionId()), owner_id: authData.user.id, author, category: postCategory,
        title: "", body: body.trim(), images: uploadedImages,
        tagged_seller: postCategory === "Legit Check & Vouching" ? selectedSeller?.name || null : null,
        tagged_seller_id: postCategory === "Legit Check & Vouching" ? selectedSeller?.id || null : null
      }).select(discussionFields).single();
      if (error || !data) throw new Error("Unable to publish discussion. Your draft is still here; please try again.");
      ++loadSequence.current;
      setViewerId(authData.user.id);
      setPosts(current => [fromRow(data), ...current.filter(post => post.id !== Number(data.id))]);
      setCategory("All");
      setBody(""); setImages([]); setSelectedSeller(null); setSellerSearch(""); setMemberPage(0); setShowComposer(false); setPublishMessage("Your discussion is now live.");
      void loadDiscussions();
    } catch (error) {
      setPublishMessage(error instanceof Error ? error.message : "Unable to publish this discussion.");
    } finally { setUploading(false); }
  }
  return (
    <main className="sole-room-page" style={{ minHeight: embedded ? "auto" : "100vh", width: "100%", overflowX: "hidden", background: embedded ? "transparent" : "#f7f9fc", color: "#111827" }}>
      {!embedded && <header className="site-header">
        <div className="header-inner">
          <Link className="brand" href="/" aria-label="Sole Market PH home">
            <img className="brand-mark-image" src="/sole-market-logo.svg" alt="Sole Market PH logo" />
            <span>SOLE MARKET <b>PH</b></span>
          </Link>
          <nav className="main-nav" aria-label="Main navigation">
            <Link href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 5 5h14l2 5.5M4 10.5V20h16v-9.5M3 10.5c0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0"/></svg><span>Marketplace</span></Link>
            <Link href="/apparel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4 12 2l4 2 4 2-2 5-2-1v10H8V10l-2 1-2-5 4-2Z"/></svg><span>Essentials</span></Link>
            <Link href="/stores"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 6.5L8 16l2.5-6.5L16 8Z"/></svg><span>Discovery</span></Link>
            <Link className="nav-active" href="/sole-room" aria-current="page"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 20c.4-4 2.7-6 6.5-6s6.1 2 6.5 6M15 14.5c3.5-.2 5.5 1.5 6 4.5"/></svg><span>Community</span></Link>
          </nav>
          <div className="header-actions">
            <Link className="btn" href="/seller" style={{ order: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", height: 43, minHeight: 43, padding: "0 13px", whiteSpace: "nowrap" }}>+ Post a Product</Link>
            <AccountMenu />
          </div>
        </div>
      </header>}
      <div className={`sole-room-content${embedded ? " sole-room-embedded" : ""}`} style={{ width: "100%", maxWidth: embedded ? "none" : 900, boxSizing: "border-box", margin: "0 auto", padding: embedded ? "0" : "24px 16px 60px" }}>
        <section aria-label="Sole Hype Community" className="smp-section-hero" style={{ flexWrap: "wrap", marginBottom: 16 }}>
          <div className="smp-section-hero-orb" />
          <div className="smp-section-icon" aria-hidden="true">♧</div>
          <div className="smp-section-hero-copy">
            <p className="smp-section-eyebrow">SOLE MARKET PH · COMMUNITY</p>
            <h1 className="smp-section-title">SOLE HYPE COMMUNITY</h1>
            <p className="smp-section-description">The community for sneaker buyers, sellers, collectors, and shoe enthusiasts.</p>
          </div>
          <Link href="https://www.facebook.com/share/g/19rvbpYqBp/" target="_blank" rel="noopener noreferrer" style={{ position: "relative", display: "flex", flex: "1 0 100%", width: "100%", minHeight: 56, alignItems: "center", justifyContent: "center", boxSizing: "border-box", margin: "4px 0 0", padding: "15px 18px", borderRadius: 13, background: "#0866e8", color: "#fff", fontSize: 15, fontWeight: 900, textAlign: "center", textDecoration: "none" }}>Join SOLE HYPE COMMUNITY</Link>
        </section>
        <nav aria-label="Community feed filters" className="sole-room-tabs" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 4, margin: "18px 0 12px", padding: 6, border: "1px solid #e2e8f0", borderRadius: 16, background: "#fff" }}>
          {[
            { id: "All", label: "Feed", icon: <><rect x="3" y="4" width="7" height="6" rx="1"/><rect x="3" y="14" width="7" height="6" rx="1"/><path d="M14 6h7M14 9h7M14 16h7M14 19h7"/></> },
            { id: "My Posts", label: "Drops", icon: <><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/></> },
            { id: "Shared with Me", label: "Shared", icon: <><path d="M4 4h16l2 10v5a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-5L4 4Z"/><path d="M2 14h6l2 3h4l2-3h6"/></> },
            { id: "ReHype", label: "ReHype", icon: <path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-3v4a3 3 0 0 1-3 3H3"/> }
          ].map(tab => {
            const selected = category === tab.id;
            const gold = tab.id === "ReHype";
            return <button key={tab.id} type="button" aria-pressed={selected} aria-label={tab.id === "My Posts" && unreadCount > 0 ? "Drops, " + unreadCount + " unread comments" : tab.label} onClick={() => tab.id === "My Posts" ? openMyPosts() : setCategory(tab.id)} style={{ position: "relative", minWidth: 0, minHeight: 62, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 5, padding: "8px 3px", border: 0, borderRadius: 11, background: selected ? (gold ? "#fef3c7" : "#eaf2ff") : "transparent", color: gold ? "#a77b00" : selected ? "#075ce5" : "#334155", fontSize: 12, fontWeight: 800, cursor: "pointer" }}>
              <span style={{ display: "inline-flex", position: "relative" }}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{tab.icon}</svg>{tab.id === "My Posts" && unreadCount > 0 && <span style={{ position: "absolute", top: -6, right: -11, minWidth: 17, height: 17, padding: "0 3px", borderRadius: 999, background: "#e11327", color: "#fff", border: "1px solid #fff", fontSize: 9, fontWeight: 900, display: "inline-flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box" }}>{unreadCount > 99 ? "99+" : unreadCount}</span>}</span>
              <span>{tab.label}</span>
            </button>;
          })}
        </nav>
        <button onClick={() => setShowComposer((v) => !v)} style={{ width: "100%", marginTop: 0, border: 0, borderRadius: 13, padding: 16, background: "#0866e8", color: "#fff", fontSize: 15, fontWeight: 900, cursor: "pointer" }}>＋ Create a Discussion</button>
        {!showComposer && publishMessage === "Your discussion is now live." && <p role="status" style={{ color: "#15803d", fontSize: 13, textAlign: "center" }}>{publishMessage}</p>}
        {showComposer && <section style={{ marginTop: 12, padding: 16, borderRadius: 16, background: "#fff", border: "1px solid #dce3ed", display: "grid", gap: 10 }}>
          <div style={{ display: "grid", gap: 7 }}>
            <span style={{ fontSize: 12, fontWeight: 800, color: "#334155" }}>Category</span>
            <button type="button" aria-expanded={categoryMenuOpen} onClick={() => setCategoryMenuOpen((open) => !open)} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "15px 16px", border: "1px solid #cbd5e1", borderRadius: 12, background: "#fff", color: "#111827", fontSize: 15, fontWeight: 800, textAlign: "left", cursor: "pointer" }}>
              <span>{postCategory}</span><span aria-hidden="true" style={{ color: "#64748b", fontSize: 18 }}>{categoryMenuOpen ? "⌃" : "⌄"}</span>
            </button>
            {categoryMenuOpen && <div style={{ border: "1px solid #dbe3ee", borderRadius: 14, background: "#fff", overflow: "hidden", boxShadow: "0 12px 30px rgba(15,23,42,.10)" }}>
              {[
                { name: "Sneaker Talk", description: "Sneaker discussions, recommendations and upcoming releases." },
                { name: "Legit Check & Vouching", description: "Ask for authenticity checks, upload shoe photos, tag members, and share transaction feedback or vouches." },
                { name: "Market Updates", description: "Discuss sneaker market news, price trends and industry updates." }
              ].map((item, index) => <button key={item.name} type="button" onClick={() => { setPostCategory(item.name); setCategoryMenuOpen(false); }} style={{ width: "100%", display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", alignItems: "center", gap: 10, padding: "13px 14px", border: 0, borderBottom: index === 3 ? 0 : "1px solid #edf1f6", background: postCategory === item.name ? "#eff6ff" : "#fff", color: "#111827", textAlign: "left", cursor: "pointer" }}>
                <span><strong style={{ display: "block", fontSize: 14 }}>{item.name}</strong><small style={{ display: "block", marginTop: 4, color: "#64748b", fontSize: 11, lineHeight: 1.4, fontWeight: 500 }}>{item.description}</small></span>
                <span aria-hidden="true" style={{ color: postCategory === item.name ? "#0866e8" : "#cbd5e1", fontSize: 17, fontWeight: 900 }}>{postCategory === item.name ? "✓" : "○"}</span>
              </button>)}
            </div>}
          </div>
          {postCategory === "Legit Check & Vouching" && <div style={{ display: "grid", gap: 7 }}>
            <label htmlFor="sole-room-seller" style={{ fontSize: 12, fontWeight: 800, color: "#334155" }}>Tag a Member <span style={{ color: "#64748b", fontWeight: 500 }}>(optional)</span></label>
            <div style={{ position: "relative" }}>
              <span aria-hidden="true" style={{ position: "absolute", left: 13, top: 12, color: "#0866e8", fontSize: 18, fontWeight: 900 }}>@</span>
              <input id="sole-room-seller" value={sellerSearch} onChange={(e) => { setSellerSearch(e.target.value); setSelectedSeller(null); setMemberPage(0); setSellerOptions([]); setMemberHasMore(false); }} placeholder="Search and tag a member..." style={{ width: "100%", padding: "13px 14px 13px 38px", border: "1px solid #93c5fd", borderRadius: 11, fontSize: 14 }} />
            </div>
            {selectedSeller && <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "10px 12px", background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 10 }}><b style={{ color: "#1d4ed8", fontSize: 13 }}>@{selectedSeller.name}</b><button type="button" onClick={() => { setSelectedSeller(null); setSellerSearch(""); setMemberPage(0); }} style={{ border: 0, background: "transparent", color: "#64748b", fontWeight: 800 }}>Change</button></div>}
            {!selectedSeller && <div style={{ border: "1px solid #e2e8f0", borderRadius: 11, maxHeight: 252, overflowY: "auto", background: "#fff" }}>
              {!viewerId ? <p style={{ margin: 0, padding: 12, color: "#64748b", fontSize: 12 }}>Sign in to tag a member.</p> : <>
                {sellerOptions.map(member => <button key={member.id} type="button" onClick={() => { setSelectedSeller(member); setSellerSearch(member.name); }} style={{ width: "100%", padding: "12px 14px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, border: 0, borderBottom: "1px solid #eef2f7", background: "#fff", color: "#111827", textAlign: "left", fontWeight: 750 }}><span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{member.name}{member.id === viewerId ? " (You)" : ""}</span><span style={{ flexShrink: 0, color: "#0866e8", fontSize: 11 }}>Select</span></button>)}
                {sellerLoading && <p style={{ margin: 0, padding: 12, color: "#64748b", fontSize: 12 }}>Loading members...</p>}
                {!!memberError && <p role="status" style={{ margin: 0, padding: 12, color: "#b91c1c", fontSize: 12 }}>{memberError} <button type="button" onClick={() => setMemberRetry(v => v + 1)} style={{ border: 0, background: "transparent", color: "#0866e8", fontWeight: 800 }}>Retry</button></p>}
                {!sellerLoading && !memberError && sellerOptions.length === 0 && <p style={{ margin: 0, padding: 12, color: "#64748b", fontSize: 12 }}>{sellerSearch.trim() ? "No matching member found." : "No members available yet."}</p>}
                {memberHasMore && !sellerLoading && !memberError && <button type="button" onClick={() => setMemberPage(page => page + 1)} style={{ width: "100%", padding: 12, border: 0, background: "#f8fbff", color: "#0866e8", fontWeight: 800 }}>Load more members</button>}
              </>}
            </div>}
            <small style={{ color: "#64748b", fontSize: 11 }}>Select any registered SOLE MARKET PH member.</small>
          </div>}
          {postCategory === "Legit Check & Vouching" && <div style={{ display: "grid", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}><label htmlFor="sole-room-photos" style={{ fontSize: 12, fontWeight: 850 }}>Upload Photos (Max 4)</label><span style={{ color: "#64748b", fontSize: 12, fontWeight: 800 }}>{images.length} / 4</span></div>
            <input id="sole-room-photos" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => { const selected = Array.from(e.target.files || []).slice(0, 4); setImages(selected); setPublishMessage(""); }} style={{ width: "100%", padding: 11, border: "1px dashed #93c5fd", borderRadius: 11, background: "#f8fbff", fontSize: 12 }} />
            {images.length > 0 && <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 7 }}>{images.map((file, index) => <div key={file.name + index} style={{ minWidth: 0 }}><img src={URL.createObjectURL(file)} alt={`Legit Check photo ${index + 1}`} style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 9, border: "1px solid #dbeafe" }} /><button type="button" onClick={() => setImages((current) => current.filter((_, i) => i !== index))} style={{ width: "100%", marginTop: 4, border: 0, borderRadius: 6, padding: 5, background: "#fee2e2", color: "#991b1b", fontSize: 10, fontWeight: 800 }}>Remove</button></div>)}</div>}
            <small style={{ color: "#64748b", fontSize: 11 }}>You can upload up to 4 photos for Legit Check only. JPG, PNG or WebP.</small>
          </div>}
          <textarea required value={body} onChange={(e) => { setBody(e.target.value); setPublishMessage(""); }} maxLength={2000} rows={4} placeholder={postCategory === "Legit Check & Vouching" ? "Describe the item, ask for a legit check, or share your transaction experience and vouch..." : "Write your discussion..."} style={{ padding: 13, border: "1px solid #cbd5e1", borderRadius: 10, fontSize: 14, resize: "vertical" }} />
          <p style={{ margin: 0, color: "#64748b", fontSize: 11 }}>{postCategory === "Legit Check & Vouching" ? "You can upload up to 4 photos and optionally tag a member for a legit check or vouch." : "Text only. Photo and file attachments are not allowed."}</p>
          {!viewerId && postsLoaded && <p style={{ margin: 0, fontSize: 13 }}><Link href="/login?next=/sole-room">Sign in</Link> to publish your discussion.</p>}
          <p role="status" style={{ margin: 0, color: publishMessage.includes("added") ? "#15803d" : "#64748b", fontSize: 12 }}>{publishMessage}</p><div style={{ display: "flex", justifyContent: "flex-end" }}><button type="button" onClick={publish} disabled={!body.trim() || uploading} style={{ minWidth: 150, padding: "12px 20px", border: 0, borderRadius: 11, background: "#0866e8", color: "#fff", fontWeight: 850, fontSize: 15, cursor: !body.trim() ? "not-allowed" : "pointer", opacity: !body.trim() ? .55 : 1 }}>{uploading ? "Uploading..." : "Publish"}</button></div>
        </section>}

        
        {soleTalkOpen && <div role="dialog" aria-modal="true" aria-label="Sole Talk" onMouseDown={(event) => { if (event.target === event.currentTarget) setSoleTalkOpen(false); }} style={{ position: "fixed", inset: 0, zIndex: 10000, display: "flex", alignItems: "center", justifyContent: "center", padding: "8px", background: "rgba(7, 14, 28, .68)", backdropFilter: "blur(5px)", boxSizing: "border-box" }}>
          <section style={{ position: "relative", width: "100%", maxWidth: 1180, height: "calc(100dvh - 16px)", maxHeight: 980, minWidth: 0, overflow: "hidden", borderRadius: 20, background: "#f7f9fc", boxShadow: "0 28px 90px rgba(0,0,0,.35)", border: "1px solid rgba(255,255,255,.7)", boxSizing: "border-box" }}>
            <button type="button" onClick={() => setSoleTalkOpen(false)} aria-label="Close Sole Talk" style={{ position: "absolute", zIndex: 2, top: 12, right: 12, width: 42, height: 42, border: "1px solid #dce3ed", borderRadius: "50%", background: "#fff", color: "#111827", fontSize: 28, lineHeight: 1, cursor: "pointer", boxShadow: "0 3px 12px rgba(15,23,42,.12)" }}>×</button>
            <iframe title="Sole Talk seller chat" src="/talk?embed=1" style={{ display: "block", width: "100%", height: "100%", border: 0, background: "#f7f9fc" }} />
          </section>
        </div>}
        {category === "Shared with Me" ? <div style={{ display: "grid", gap: 12, marginTop: 14 }}>
          {sharedNotice && <p role="status" style={{ color: "#b91c1c", fontSize: 13 }}>{sharedNotice}</p>}
          {sharedLoading && <p style={{ padding: 20, textAlign: "center", color: "#64748b" }}>Loading shared discussions...</p>}
          {!sharedLoading && sharedItems.length === 0 && <p style={{ padding: 24, textAlign: "center", color: "#64748b" }}>No shared discussions yet.</p>}
          {sharedItems.map(item => <article key={item.id} style={{ background: "#fff", border: "1px solid #cfe0ff", borderRadius: 16, padding: 16 }}>
            <p style={{ margin: "0 0 8px", color: "#2563eb", fontSize: 12, fontWeight: 850 }}>↗ Shared discussion · {new Date(item.created_at).toLocaleString()}</p>
            {!!item.post_snapshot.title?.trim() && <h2 style={{ margin: "4px 0", fontSize: 17 }}>{item.post_snapshot.title}</h2>}
            <p style={{ margin: "4px 0", color: "#64748b", fontSize: 12 }}>{item.post_snapshot.category}</p>
            <p style={{ margin: "10px 0", color: "#475569", fontSize: 14, whiteSpace: "pre-wrap" }}>{item.post_snapshot.body}</p>
            <button type="button" onClick={() => { void openSharedDiscussion(item); }} style={{ width: "100%", padding: 12, border: 0, borderRadius: 11, background: "#0866e8", color: "#fff", fontWeight: 850 }}>View Discussion ↗</button>
          </article>)}
        </div> : <div style={{ display: "grid", gap: 12, marginTop: 14 }}>
          {filtered.map((post) => <article id={"sole-room-post-" + post.id} key={post.id} style={{ background: "#fff", border: "1px solid #dce3ed", borderRadius: 16, padding: 16, boxShadow: "0 3px 12px rgba(15,23,42,.035)" }}>
            {(category === "All" || category === "ReHype") && repostSummaries[String(post.id)] && <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10, color: "#946600", fontSize: 12, fontWeight: 750 }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-3v4a3 3 0 0 1-3 3H3"/></svg><span>Reposted by {category === "ReHype" || repostSummaries[String(post.id)].latest_member_id === viewerId ? "You" : discussionAuthors[repostSummaries[String(post.id)].latest_member_id]?.displayName || "SOLE MARKET PH Member"}</span></div>}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, flex: 1 }}>
                <div style={{ position: "relative", width: 42, height: 42, flex: "0 0 42px", overflow: "hidden", display: "grid", placeItems: "center", borderRadius: "50%", background: "#eaf2ff", color: "#0866e8", fontSize: 17, fontWeight: 850 }}>{getPostAuthor(post).name.slice(0,1).toUpperCase()}{getPostAuthor(post).avatarUrl && <img src={getPostAuthor(post).avatarUrl!} alt="" onError={event => { event.currentTarget.style.display = "none"; }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}</div>
                <div style={{ minWidth: 0 }}><button type="button" onClick={() => openAuthorSellerPreview(post)} style={{ display: "block", padding: 0, border: 0, background: "transparent", color: "#111827", fontSize: 14, lineHeight: 1.25, fontWeight: 800, textAlign: "left", cursor: "pointer" }}>{getPostAuthor(post).name}</button>
                  <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6, marginTop: 5 }}><span style={{ color: "#64748b", fontSize: 11, fontWeight: 650 }}>{formatRelativePostTime(post.createdAt, post.id, clockNow)}</span>
                    {post.category === "Legit Check & Vouching" ? <><span aria-label="Legit Check" style={{ padding: "3px 7px", borderRadius: 999, background: "#f3e8ff", color: "#7e22ce", fontSize: 9, fontWeight: 900, letterSpacing: ".02em" }}>⌕ LEGIT CHECK</span><span aria-label="Vouching" style={{ padding: "3px 7px", borderRadius: 999, background: "#fef3c7", color: "#92400e", fontSize: 9, fontWeight: 900, letterSpacing: ".02em" }}>✓ VOUCHING</span></> : <span style={{ padding: "3px 7px", borderRadius: 999, background: post.category === "Market Updates" ? "#dcfce7" : "#eaf2ff", color: post.category === "Market Updates" ? "#166534" : "#075ce5", fontSize: 9, fontWeight: 850 }}>{post.category.toUpperCase()}</span>}
                  </div>
                </div>
              </div>
              {(isMine(post) || post.taggedSellerId || post.taggedSeller) ? <div style={{ position: "relative" }}>
                <button type="button" aria-label="Post options" aria-expanded={postMenuOpen === post.id} onClick={() => setPostMenuOpen(current => current === post.id ? null : post.id)} style={{ width: 36, height: 36, border: "1px solid #e2e8f0", borderRadius: "50%", background: "#f8fafc", color: "#334155", fontSize: 21, fontWeight: 900, cursor: "pointer" }}>···</button>
                {postMenuOpen === post.id && <div style={{ position: "absolute", right: 0, top: 40, zIndex: 20, width: 156, padding: 6, border: "1px solid #e2e8f0", borderRadius: 13, background: "#fff", boxShadow: "0 10px 30px rgba(15,23,42,.16)" }}>
                  {isMine(post) && <><button type="button" onClick={() => beginEditPost(post)} style={{ display: "block", width: "100%", padding: "10px 11px", border: 0, borderRadius: 8, background: "#eff6ff", color: "#075ce5", textAlign: "left", fontWeight: 800, cursor: "pointer" }}>✎ Edit Post</button>
                  <button type="button" onClick={() => deleteOwnPost(post)} style={{ display: "block", width: "100%", marginTop: 4, padding: "10px 11px", border: 0, borderRadius: 8, background: "#fff1f2", color: "#dc2626", textAlign: "left", fontWeight: 800, cursor: "pointer" }}>⌫ Delete Post</button></>}
                  {(post.taggedSellerId || post.taggedSeller) && <button type="button" onClick={() => { setPostMenuOpen(null); void openMiniChat(post); }} style={{ display: "block", width: "100%", marginTop: 4, padding: "10px 11px", border: 0, borderRadius: 8, background: "#f3e8ff", color: "#7e22ce", textAlign: "left", fontWeight: 800, cursor: "pointer" }}>Sole Talk</button>}
                </div>}
              </div> : <span aria-hidden="true" style={{ color: "#0866e8", fontSize: 12, fontWeight: 900 }}>●</span>}
            </div>
            {!!post.title?.trim() && <h2 style={{ margin: "12px 0 5px", fontSize: 17, lineHeight: 1.3 }}>{post.title}</h2>}
            <p style={{ margin: post.title?.trim() ? 0 : "12px 0 0", color: "#475569", fontSize: 14, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{post.body}</p>{post.taggedSeller && <button type="button" onClick={() => openSellerPreview(post)} style={{ display: "inline-flex", alignItems: "center", margin: "8px 0 0", padding: 0, border: 0, background: "transparent", color: "#1d4ed8", fontWeight: 800, fontSize: 13, cursor: "pointer" }}>@{post.taggedSeller}</button>}{post.images?.length ? <div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(post.images.length, 2)}, minmax(0,1fr))`, gap: 7, marginTop: 12 }}>{post.images.map((url, index) => <button key={url + index} type="button" onClick={() => setPhotoViewer({ images: post.images || [], index, title: post.title || "Discussion photo" })} aria-label={`View discussion photo ${index + 1} full screen`} style={{ display: "block", minWidth: 0, padding: 0, border: 0, borderRadius: 10, background: "transparent", cursor: "zoom-in", overflow: "hidden" }}><img src={url} alt={`Discussion attachment ${index + 1}`} loading="lazy" style={{ display: "block", width: "100%", maxHeight: 240, objectFit: "cover", borderRadius: 10, border: "1px solid #e2e8f0" }} /></button>)}</div> : null}
            {isMine(post) && Number(commentSummaries[post.id]?.unread_count || 0) > 0 && <button type="button" onClick={() => showDiscussionComments(post.id, true)} style={{ display: "block", width: "fit-content", marginTop: 10, padding: "5px 9px", border: 0, borderRadius: 999, color: "#075ce5", background: "#dbeafe", fontSize: 12, fontWeight: 850, cursor: "pointer" }}>{commentSummaries[post.id].unread_count} new comment{commentSummaries[post.id].unread_count === 1 ? "" : "s"}</button>}
            <div className="sole-room-post-actions" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", alignItems: "center", gap: 4, marginTop: 14, borderTop: "1px solid #eef1f5", paddingTop: 11 }}>
              <button type="button" aria-label="Like" aria-pressed={liked.includes(post.id)} onClick={() => setLiked((current) => current.includes(post.id) ? current.filter((id) => id !== post.id) : [...current, post.id])} style={{ minWidth: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 5, border: 0, borderRadius: 9, padding: "9px 3px", background: "transparent", color: "#ef3340", fontSize: 14, lineHeight: 1.2, fontWeight: 800, cursor: "pointer" }}><span style={{ fontSize: 25, lineHeight: 1 }}>♡</span><span style={{ color: "#334155" }}>{post.likes + (liked.includes(post.id) ? 1 : 0)}</span></button>
              <button type="button" aria-label="Comments" aria-expanded={openComments === post.id} onClick={() => { if (openComments === post.id) setOpenComments(null); else showDiscussionComments(post.id); }} style={{ minWidth: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 5, border: 0, borderRadius: 9, padding: "9px 3px", background: "transparent", color: "#1677ee", fontSize: 14, lineHeight: 1.2, fontWeight: 800, cursor: "pointer" }}><span style={{ fontSize: 24, lineHeight: 1 }}>◯</span><span style={{ color: "#334155" }}>{commentSummaries[post.id]?.comment_count ?? commentThreads[post.id]?.length ?? 0}</span></button>
              <button type="button" aria-label="Share" onClick={() => { void openShareDialog(post); }} style={{ minWidth: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 4, border: 0, borderRadius: 9, padding: "9px 3px", background: "transparent", color: "#16a34a", fontSize: 23, lineHeight: 1, fontWeight: 850, cursor: "pointer" }}>↗</button>
              <button type="button" aria-label={repostSummaries[String(post.id)]?.reposted ? "Undo repost" : "Repost"} title={repostSummaries[String(post.id)]?.reposted ? "Undo repost" : "Repost"} aria-pressed={!!repostSummaries[String(post.id)]?.reposted} disabled={!viewerId || !repostReady || repostBusy !== null} onClick={() => void toggleRepost(post)} style={{ minWidth: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 4, border: 0, padding: "9px 3px", background: "transparent", color: repostSummaries[String(post.id)]?.reposted ? "#986b00" : "#d4a000", opacity: !repostReady || repostBusy === post.id ? .55 : 1, fontSize: 14, fontWeight: 800, cursor: "pointer" }}><svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={repostSummaries[String(post.id)]?.reposted ? 2.8 : 2.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-3v4a3 3 0 0 1-3 3H3"/></svg>{Number(repostSummaries[String(post.id)]?.repost_count || 0) > 0 && <span style={{ color: "#946600" }}>{repostSummaries[String(post.id)].repost_count}</span>}</button>
            </div>
            {openComments === post.id && <section id={"sole-room-comments-" + post.id} aria-label="Discussion comments" style={{ marginTop: 8, paddingTop: 12, borderTop: "1px solid #eef1f5", display: "grid", gap: 10, scrollMarginTop: 100 }}>
              {commentLoading && !(commentThreads[post.id]?.length) && <small style={{ color: "#64748b" }}>Loading comments...</small>}
              {!commentLoading && !commentErrors[post.id] && (commentThreads[post.id]?.length || 0) === 0 && <small style={{ color: "#64748b" }}>No comments yet.</small>}
              {(commentThreads[post.id] || []).map(comment => {
                const profile = discussionAuthors[comment.author_id];
                const name = profile?.displayName || (comment.author_id === viewerId ? authorProfile.displayName : "") || "SOLE MARKET PH Member";
                const avatar = profile?.avatarUrl || (comment.author_id === viewerId ? authorProfile.avatarUrl : null);
                const isNew = commentHighlights[post.id]?.includes(comment.id);
                return <article key={comment.id} style={{ margin: 0, padding: "10px 11px", borderRadius: 10, background: isNew ? "#eaf2ff" : "#f3f6fa", border: isNew ? "1px solid #bfdbfe" : "1px solid transparent", color: "#334155", fontSize: 13, lineHeight: 1.4, display: "flex", alignItems: "flex-start", gap: 9 }}>
                  <div style={{ position: "relative", flex: "0 0 32px", height: 32, borderRadius: "50%", overflow: "hidden", display: "grid", placeItems: "center", background: "#dbeafe", color: "#0866e8", fontWeight: 850 }}>{name.slice(0,1).toUpperCase()}{avatar && <img src={avatar} alt="" onError={event => { event.currentTarget.style.display = "none"; }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}</div>
                  <div style={{ minWidth: 0, flex: 1 }}><div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}><button type="button" onClick={() => { setTagPreviewName(name); setSellerPreviewId(comment.author_id); }} style={{ padding: 0, border: 0, background: "transparent", color: "#111827", fontWeight: 850, textAlign: "left" }}>{name}</button><span style={{ color: "#64748b", fontSize: 11 }}>{formatRelativePostTime(comment.created_at, 0, clockNow)}</span>{isNew && <span style={{ color: "#075ce5", fontSize: 10, fontWeight: 850 }}>New</span>}</div><p style={{ margin: "4px 0 0", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{renderCommentBody(comment)}</p></div>
                </article>;
              })}
              {(commentSummaries[post.id]?.comment_count || 0) > (commentThreads[post.id]?.length || 0) && (commentLimits[post.id] || 50) < 1000 && <button type="button" disabled={commentLoading} onClick={() => setCommentLimits(current => ({ ...current, [post.id]: Math.min(1000, (current[post.id] || 50) + 50) }))} style={{ padding: 9, border: 0, background: "transparent", color: "#0866e8", fontWeight: 800 }}>Load older comments</button>}
              {commentErrors[post.id] && <p role="status" style={{ margin: 0, color: "#b91c1c", fontSize: 12 }}>{commentErrors[post.id]} <button type="button" onClick={() => void loadCommentThread(post.id, post.ownerId, commentLimits[post.id] || 50, true)} style={{ border: 0, background: "transparent", color: "#0866e8", fontWeight: 800 }}>Retry</button></p>}
              {commentMentionQuery?.postId === post.id && viewerId && <div style={{ border: "1px solid #dbeafe", borderRadius: 11, background: "#fff", maxHeight: 230, overflowY: "auto" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "9px 12px", color: "#64748b", fontSize: 11, fontWeight: 800, borderBottom: "1px solid #edf1f6" }}>Tag a member<button type="button" aria-label="Close member suggestions" onClick={() => setCommentMentionQuery(null)} style={{ padding: "0 4px", border: 0, background: "transparent", fontSize: 16, color: "#64748b" }}>×</button></div>
                {commentMentionResults.map(member => <button key={member.id} type="button" onMouseDown={event => event.preventDefault()} onClick={() => selectCommentMember(post.id, member)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, width: "100%", padding: "10px 12px", border: 0, borderBottom: "1px solid #edf1f6", background: "#fff", color: "#111827", textAlign: "left", fontWeight: 750, fontSize: 13 }}><span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{member.display_name}{member.id === viewerId ? " (You)" : ""}</span><span style={{ color: "#0866e8", fontSize: 11 }}>Select</span></button>)}
                {commentMentionLoading && <p style={{ padding: 10, margin: 0, fontSize: 12, color: "#64748b" }}>Loading members...</p>}
                {commentMentionError && <p role="status" style={{ padding: 10, margin: 0, fontSize: 12, color: "#b91c1c" }}>{commentMentionError} <button type="button" onClick={() => setCommentMentionRetry(value => value + 1)} style={{ border: 0, background: "transparent", color: "#0866e8", fontWeight: 800 }}>Retry</button></p>}
                {!commentMentionLoading && !commentMentionError && !commentMentionResults.length && <p style={{ padding: 10, margin: 0, fontSize: 12, color: "#64748b" }}>No matching members.</p>}
                {commentMentionMore && !commentMentionLoading && !commentMentionError && <button type="button" onClick={() => setCommentMentionPage(page => page + 1)} style={{ width: "100%", padding: 10, border: 0, background: "#f8fbff", fontWeight: 800, color: "#0866e8" }}>Load more members</button>}
              </div>}
              <form onSubmit={(event) => { event.preventDefault(); void sendDiscussionComment(post); }} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input ref={commentInputRef} aria-label="Write a comment" value={commentDrafts[post.id] || ""} disabled={commentBusy === post.id} onChange={event => changeCommentDraft(post.id, event.target.value, event.target.selectionStart ?? event.target.value.length)} onClick={event => updateCommentMentionQuery(findMentionQuery(post.id, event.currentTarget.value, event.currentTarget.selectionStart ?? event.currentTarget.value.length, commentMentionDrafts[post.id] || []))} onKeyUp={event => { if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) updateCommentMentionQuery(findMentionQuery(post.id, event.currentTarget.value, event.currentTarget.selectionStart ?? event.currentTarget.value.length, commentMentionDrafts[post.id] || [])); }} onKeyDown={event => { if (event.key === "Escape") { setCommentMentionQuery(null); event.preventDefault(); } }} placeholder="Write a comment..." maxLength={500} style={{ minWidth: 0, flex: 1, padding: "11px 12px", border: "1px solid #cbd5e1", borderRadius: 10, background: "#fff", color: "#111827", fontSize: 13 }} />
                <button type="submit" disabled={!viewerId || !(commentDrafts[post.id] || "").trim() || commentBusy !== null} style={{ flex: "0 0 auto", border: 0, borderRadius: 10, padding: "11px 14px", background: "#0866e8", color: "#fff", fontSize: 13, fontWeight: 800, opacity: viewerId && (commentDrafts[post.id] || "").trim() && commentBusy === null ? 1 : .5 }}>{commentBusy === post.id ? "Sending..." : "Send"}</button>
              </form>
            </section>}
          </article>)}
        </div> }
        {category !== "Shared with Me" && commentSummaryError && <p role="status" style={{ textAlign: "center", color: "#64748b", fontSize: 12 }}>{commentSummaryError} <button type="button" onClick={() => void refreshCommentSummary()} style={{ border: 0, background: "transparent", color: "#0866e8", fontWeight: 800 }}>Retry</button></p>}
        {category !== "Shared with Me" && !postsLoaded && <p style={{ padding: 24, textAlign: "center", color: "#64748b" }}>Loading discussions...</p>}
        {category !== "Shared with Me" && repostError && viewerId && <p role="status" style={{ textAlign: "center", color: "#b45309", fontSize: 12 }}>{repostError} <button type="button" onClick={() => void loadDiscussions()} style={{ border: 0, background: "transparent", color: "#0866e8", fontWeight: 800 }}>Retry</button></p>}
        {category !== "Shared with Me" && feedError && <div role="status" style={{ padding: 20, textAlign: "center", color: "#64748b" }}>{feedError} <button type="button" onClick={() => void loadDiscussions()} style={{ border: 0, background: "transparent", color: "#0866e8", fontWeight: 800 }}>Retry</button>{!viewerId && <Link href="/login?next=/sole-room" style={{ color: "#0866e8", fontWeight: 800 }}> Sign in</Link>}</div>}
        {category === "ReHype" && postsLoaded && !feedError && !repostReady && !repostError && <p style={{ padding: 24, textAlign: "center", color: "#64748b" }}>Loading reposts...</p>}
        {category !== "Shared with Me" && postsLoaded && !feedError && (category !== "ReHype" || repostReady) && filtered.length === 0 && <p style={{ padding: 24, textAlign: "center", color: "#64748b" }}>{category === "My Posts" ? "You have not published a discussion yet." : category === "ReHype" ? "No reposts yet. ReHype a discussion to see it here." : "No discussions yet. Be the first to start a discussion!"}</p>}
        {category === "My Posts" && unpublishedLegacy.length > 0 && <section style={{ marginTop: 16, display: "grid", gap: 10 }}>
          <h3 style={{ fontSize: 15, margin: 0 }}>Saved on this device (not published)</h3>
          {unpublishedLegacy.map(post => <article key={post.id} style={{ background: "#fff", border: "1px solid #dce3ed", borderRadius: 12, padding: 14 }}>{!!post.title?.trim() && <strong>{post.title}</strong>}<p style={{ whiteSpace: "pre-wrap", color: "#475569" }}>{post.body}</p><button type="button" disabled={!viewerId || legacyBusy} onClick={() => void recoverLegacy(post)} style={{ border: 0, borderRadius: 9, padding: "10px 14px", background: "#0866e8", color: "#fff", fontWeight: 800, opacity: !viewerId || legacyBusy ? .5 : 1 }}>Publish saved discussion</button></article>)}
          {legacyNotice && <p role="status">{legacyNotice}</p>}
        </section>}
      </div>
      {photoViewer && <div role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setPhotoViewer(null); }} style={{ position: "fixed", inset: 0, zIndex: 2000, display: "flex", flexDirection: "column", background: "rgba(0,0,0,.96)", color: "#fff", padding: "max(12px, env(safe-area-inset-top)) 12px max(14px, env(safe-area-inset-bottom))" }}>
        <header style={{ flex: "0 0 auto", display: "grid", gridTemplateColumns: "44px 1fr 44px", alignItems: "center", gap: 8, minHeight: 48 }}>
          <button type="button" onClick={() => setPhotoViewer(null)} aria-label="Close photo viewer" style={{ width: 42, height: 42, border: 0, borderRadius: "50%", background: "rgba(255,255,255,.12)", color: "#fff", fontSize: 28, cursor: "pointer" }}>×</button>
          <strong style={{ textAlign: "center", fontSize: 14, fontWeight: 800 }}>{photoViewer.index + 1} / {photoViewer.images.length}</strong>
          <span />
        </header>
        <div onTouchStart={event => { photoTouchStartX.current = event.touches[0]?.clientX ?? null; }} onTouchEnd={event => { if (photoTouchStartX.current === null || photoViewer.images.length < 2) return; const delta = (event.changedTouches[0]?.clientX ?? photoTouchStartX.current) - photoTouchStartX.current; if (Math.abs(delta) > 45) setPhotoViewer(current => current ? { ...current, index: Math.max(0, Math.min(current.images.length - 1, current.index + (delta < 0 ? 1 : -1))) } : null); photoTouchStartX.current = null; }} style={{ flex: "1 1 auto", minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", touchAction: "pan-y" }}>
          <img src={photoViewer.images[photoViewer.index]} alt={photoViewer.title + " photo " + (photoViewer.index + 1)} style={{ display: "block", maxWidth: "100%", maxHeight: "100%", width: "auto", height: "auto", objectFit: "contain", borderRadius: 8, userSelect: "none" }} draggable={false} />
        </div>
        {photoViewer.images.length > 1 && <div style={{ flex: "0 0 auto", display: "flex", justifyContent: "center", gap: 8, overflowX: "auto", padding: "12px 2px 2px" }}>{photoViewer.images.map((url, index) => <button key={url + index} type="button" onClick={() => setPhotoViewer(current => current ? { ...current, index } : null)} aria-label={"Show photo " + (index + 1)} style={{ flex: "0 0 54px", width: 54, height: 54, padding: 2, border: index === photoViewer.index ? "2px solid #60a5fa" : "1px solid rgba(255,255,255,.35)", borderRadius: 8, background: "transparent", opacity: index === photoViewer.index ? 1 : .65 }}><img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 5 }} /></button>)}</div>}
      </div>}
      {editingPost && <div role="presentation" onClick={() => setEditingPost(null)} style={{ position: "fixed", inset: 0, zIndex: 1400, display: "grid", placeItems: "center", padding: 14, background: "rgba(15,23,42,.58)", backdropFilter: "blur(3px)" }}>
        <section role="dialog" aria-modal="true" aria-label="Edit Discussion" onClick={event => event.stopPropagation()} style={{ width: "min(100%, 520px)", maxHeight: "88vh", overflowY: "auto", padding: 20, borderRadius: 20, background: "#fff", boxShadow: "0 24px 70px rgba(15,23,42,.25)" }}>
          <header style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}><h2 style={{ flex: 1, margin: 0, fontSize: 21, fontWeight: 900, color: "#111827" }}>Edit Discussion</h2><button type="button" onClick={() => setEditingPost(null)} aria-label="Close" style={{ border: 0, background: "transparent", color: "#64748b", fontSize: 26, cursor: "pointer" }}>×</button></header>
          <label style={{ display: "block", margin: "16px 0 7px", color: "#334155", fontSize: 13, fontWeight: 800 }}>Details *</label>
          <textarea value={editBody} onChange={event => setEditBody(event.target.value)} rows={5} maxLength={4000} style={{ width: "100%", boxSizing: "border-box", resize: "vertical", padding: "13px 14px", border: "1px solid #cbd5e1", borderRadius: 11, color: "#111827", background: "#fff", font: "inherit" }} />
          {editingPost.images?.length ? <div style={{ marginTop: 14 }}><p style={{ margin: "0 0 8px", color: "#334155", fontSize: 13, fontWeight: 800 }}>Attached photos (kept as posted)</p><div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 7 }}>{editingPost.images.map((url,index) => <img key={url + index} src={url} alt={"Attached photo " + (index + 1)} style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 9, border: "1px solid #e2e8f0" }} />)}</div></div> : null}
          <p role="status" style={{ margin: "12px 0 0", color: "#64748b", fontSize: 12 }}>{editMessage || "Photos and seller tag are preserved."}</p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1.35fr", gap: 9, marginTop: 18 }}><button type="button" onClick={() => setEditingPost(null)} style={{ padding: 13, border: "1px solid #dbe2ea", borderRadius: 11, background: "#f8fafc", color: "#334155", fontWeight: 850 }}>Cancel</button><button type="button" disabled={!editBody.trim() || editBusy} onClick={saveEditedPost} style={{ padding: 13, border: 0, borderRadius: 11, background: "#0866e8", color: "#fff", fontWeight: 850, opacity: !editBody.trim() ? .55 : 1 }}>✓ Save Changes</button></div>
        </section>
      </div>}
      {sharePost && <div role="presentation" onClick={() => setSharePost(null)} style={{ position: "fixed", inset: 0, zIndex: 1300, display: "grid", placeItems: "center", padding: 14, background: "rgba(15,23,42,.55)" }}>
        <section role="dialog" aria-modal="true" aria-label="Share Discussion" onClick={event => event.stopPropagation()} style={{ width: "min(100%, 480px)", maxHeight: "82vh", display: "flex", flexDirection: "column", overflow: "hidden", borderRadius: 22, background: "#fff", boxShadow: "0 24px 70px rgba(15,23,42,.25)" }}>
          <header style={{ display: "flex", alignItems: "center", gap: 10, padding: "17px 18px", borderBottom: "1px solid #e5e7eb" }}>
            <div style={{ flex: 1 }}><h2 style={{ margin: 0, fontSize: 20, fontWeight: 900 }}>Share Discussion</h2><p style={{ margin: "4px 0 0", color: "#64748b", fontSize: 13 }}>Send this post to a verified seller.</p></div>
            <button type="button" onClick={() => setSharePost(null)} aria-label="Close" style={{ border: 0, background: "transparent", fontSize: 25, color: "#64748b" }}>×</button>
          </header>
          <div style={{ padding: 14 }}><input value={shareSearch} onChange={event => setShareSearch(event.target.value)} placeholder="Search verified seller..." aria-label="Search verified seller" style={{ width: "100%", padding: "13px 14px", border: "1.5px solid #8b5cf6", borderRadius: 13, color: "#111827" }} /></div>
          <div style={{ overflowY: "auto", padding: 12 }}>
            {shareBusy && <p style={{ textAlign: "center", color: "#64748b", fontSize: 13 }}>Loading verified sellers...</p>}
            {!shareBusy && shareSellers.filter(seller => seller.name.toLowerCase().includes(shareSearch.toLowerCase())).map(seller => <div key={seller.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 8px", borderBottom: "1px solid #eef1f5" }}>
              <div style={{ width: 40, height: 40, display: "grid", placeItems: "center", borderRadius: "50%", background: "#eaf2ff", color: "#075ce5", fontWeight: 900 }}>{seller.name.slice(0,1).toUpperCase()}</div>
              <div style={{ flex: 1, minWidth: 0 }}><strong style={{ display: "block", fontSize: 14 }}>{seller.name}</strong><small style={{ color: "#2563eb", fontSize: 11, fontWeight: 750 }}>✓ Verified Seller</small></div>
              <button type="button" disabled={shareBusy} onClick={() => { void sendDiscussionShare(seller.id); }} style={{ padding: "9px 13px", border: "1px solid #0866e8", borderRadius: 10, background: "#fff", color: "#0866e8", fontWeight: 850 }}>Send</button>
            </div>)}
            {!shareBusy && shareSellers.filter(seller => seller.name.toLowerCase().includes(shareSearch.toLowerCase())).length === 0 && <p style={{ padding: 18, textAlign: "center", color: "#64748b", fontSize: 13 }}>No verified sellers found.</p>}
          </div>
          {shareNotice && <p role="status" style={{ margin: 0, padding: 12, color: "#2563eb", fontSize: 13 }}>{shareNotice}</p>}
        </section>
      </div>}
      {selectedShared && <div role="presentation" onClick={() => setSelectedShared(null)} style={{ position: "fixed", inset: 0, zIndex: 1250, display: "grid", placeItems: "center", padding: 14, background: "rgba(15,23,42,.55)" }}>
        <section role="dialog" aria-modal="true" aria-label="Shared discussion" onClick={event => event.stopPropagation()} style={{ width: "min(100%, 520px)", maxHeight: "85vh", overflowY: "auto", padding: 20, borderRadius: 20, background: "#fff" }}>
          <button type="button" onClick={() => setSelectedShared(null)} style={{ float: "right", border: 0, background: "transparent", fontSize: 24 }}>×</button>
          <p style={{ color: "#2563eb", fontWeight: 850, fontSize: 12 }}>SHARED DISCUSSION</p>{!!selectedShared.title?.trim() && <h2>{selectedShared.title}</h2>}<p style={{ color: "#64748b", fontSize: 12 }}>{selectedShared.category}</p>
          <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.55 }}>{selectedShared.body}</p>
          {selectedShared.taggedSeller && <p style={{ color: "#1d4ed8", fontWeight: 800 }}>@{selectedShared.taggedSeller}</p>}
          {selectedShared.images?.map((url,index) => <img key={url} src={url} alt={"Shared discussion image " + (index + 1)} style={{ width: "100%", maxHeight: 300, objectFit: "contain", marginTop: 8, borderRadius: 12 }} />)}
        </section>
      </div>}
      {miniChatError && !miniChat && <div role="alert" style={{ position: "fixed", left: 16, right: 16, bottom: 18, zIndex: 1200, maxWidth: 520, margin: "0 auto", padding: "12px 15px", border: "1px solid #fecaca", borderRadius: 12, background: "#fff1f2", color: "#9f1239", boxShadow: "0 8px 30px rgba(15,23,42,.16)", fontSize: 13 }}>{miniChatError}<button type="button" onClick={() => setMiniChatError("")} style={{ float: "right", border: 0, background: "transparent", color: "inherit", fontWeight: 900 }}>×</button></div>}
      {miniChat && !miniChatIsSelf && miniChatUserId && <WebRTCCallModal conversationId={miniChat.conversationId} userId={miniChatUserId} peerId={miniChat.sellerId} peerName={miniChat.sellerName} scope="bulk" open={miniChatVideoCallOpen} onClose={() => setMiniChatVideoCallOpen(false)} />}
      {miniChat && <div role="presentation" onClick={() => { setMiniChat(null); setMiniChatMinimized(false); setMiniChatVideoCallOpen(false); }} style={{ position: "fixed", inset: 0, zIndex: 1100, display: "grid", placeItems: "center", padding: 12, background: "rgba(15,23,42,.48)", backdropFilter: "blur(2px)" }}>
        <section role="dialog" aria-modal="true" aria-label={"Chat with " + miniChat.sellerName} onClick={event => event.stopPropagation()} style={{ width: "min(100%, 680px)", height: miniChatMinimized ? "auto" : "min(58dvh, 500px)", maxHeight: "calc(100dvh - 28px)", display: "flex", flexDirection: "column", minHeight: 0, overflow: "hidden", border: "1px solid #d8b4fe", borderRadius: 22, background: "#fff", boxShadow: "0 24px 80px rgba(15,23,42,.28)" }}>
          <header style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 16px", background: "linear-gradient(110deg,#f3e8ff,#eef2ff)", borderBottom: "1px solid #e9d5ff" }}>
            <span style={{ width: 42, height: 42, display: "grid", placeItems: "center", borderRadius: "50%", background: "#7e22ce", color: "#fff", fontWeight: 900 }}>{miniChat.sellerName.slice(0,1).toUpperCase()}</span>
            <div style={{ minWidth: 0, flex: 1 }}><strong style={{ display: "block", color: "#111827", fontSize: 16 }}>{miniChat.sellerName}</strong>{!miniChatIsSelf && <small style={{ display:"block",marginTop:3,color:"#64748b",fontWeight:650,fontSize:12 }}>⌖ {miniChat.sellerLocation || "Location not added"}</small>}</div>
            {!miniChatIsSelf && <button type="button" aria-label="Start video call" title="Video call" onClick={() => setMiniChatVideoCallOpen(true)} style={{ width:42,height:42,flex:"0 0 42px",display:"grid",placeItems:"center",border:0,borderRadius:14,background:"#7e22ce",color:"#fff",fontSize:20,cursor:"pointer" }}>▣</button>}
            <button type="button" aria-label={miniChatMinimized ? "Expand chat" : "Minimize chat"} onClick={() => setMiniChatMinimized(value => !value)} style={{ width: 36, height: 36, border: 0, borderRadius: 18, background: "transparent", color: "#334155", fontSize: 23 }}>{miniChatMinimized ? "□" : "—"}</button>
            <button type="button" aria-label="Close chat" onClick={() => { setMiniChat(null); setMiniChatMinimized(false); }} style={{ width: 36, height: 36, border: 0, borderRadius: 18, background: "transparent", color: "#334155", fontSize: 25 }}>×</button>
          </header>
          {!miniChatMinimized && <>
            <div style={{ flex: "1 1 0", minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", display: "flex", flexDirection: "column", gap: 10, padding: 14, background: "#fbfaff" }}>
              {miniChatMessages.length === 0 && <p style={{ margin: "auto", color: "#64748b", fontSize: 13, textAlign: "center" }}>Start a private conversation with {miniChat.sellerName}.</p>}
              {miniChatMessages.map(message => <div key={message.id} style={{ alignSelf: message.sender_id === miniChatUserId ? "flex-end" : "flex-start", maxWidth: "82%", padding: "10px 13px", borderRadius: 16, background: message.sender_id === miniChatUserId ? "#9333ea" : "#eef0f4", color: message.sender_id === miniChatUserId ? "#fff" : "#111827", overflowWrap: "anywhere" }}>
                <p style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: 14, lineHeight: 1.4 }}>{message.body}</p><small style={{ display: "block", marginTop: 5, textAlign: "right", opacity: .72, fontSize: 10 }}>{new Date(message.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</small>
              </div>)}
            </div>
            {miniChatError && <p role="alert" style={{ margin: 0, padding: "5px 12px", color: "#be123c", fontSize: 12 }}>{miniChatError}</p>}
            <form onSubmit={sendMiniChatMessage} style={{ display: "flex", gap: 8, padding: 12, borderTop: "1px solid #e9d5ff", background: "#fff" }}>
              <input value={miniChatDraft} onChange={event => setMiniChatDraft(event.target.value)} maxLength={4000} placeholder="Type a message..." aria-label="Type a message" style={{ minWidth: 0, flex: 1, padding: "12px 15px", border: "1px solid #ddd6fe", borderRadius: 24, outlineColor: "#9333ea", fontSize: 14 }} />
              <button type="submit" disabled={!miniChatDraft.trim() || miniChatBusy} aria-label="Send message" style={{ width: 46, flex: "0 0 46px", border: 0, borderRadius: "50%", background: "#9333ea", color: "#fff", fontSize: 21, opacity: !miniChatDraft.trim() || miniChatBusy ? .5 : 1 }}>➤</button>
            </form>
          </>}
        </section>
      </div>}
      {sellerPreviewId && <div role="presentation" onClick={() => setSellerPreviewId(null)} style={{ position: "fixed", inset: 0, zIndex: 1000, display: "grid", placeItems: "center", padding: 16, background: "rgba(15,23,42,.62)", backdropFilter: "blur(3px)" }}>
        <section role="dialog" aria-modal="true" aria-label={sellerPreview?.seller ? "Seller preview" : "Member preview"} onClick={(event) => event.stopPropagation()} style={{ position: "relative", width: "min(100%, 440px)", maxHeight: "min(88vh, 760px)", overflowY: "auto", borderRadius: 22, background: "#fff", color: "#111827", boxShadow: "0 24px 70px rgba(0,0,0,.28)" }}>
          <button type="button" aria-label="Close seller preview" onClick={() => setSellerPreviewId(null)} style={{ position: "absolute", top: 12, right: 12, zIndex: 2, width: 38, height: 38, border: "1px solid #e2e8f0", borderRadius: 999, background: "#fff", color: "#334155", fontSize: 22, cursor: "pointer" }}>×</button>
          <div style={{ minHeight: 132, padding: "26px 20px 20px", display: "grid", placeItems: "center", textAlign: "center", color: "#fff", background: "radial-gradient(circle at 78% 15%,rgba(37,99,235,.35),transparent 32%),linear-gradient(135deg,#05070c,#101d32 65%,#07101e)" }}>
            <div style={{ color: "#93c5fd", fontSize: 10, fontWeight: 900, letterSpacing: 2 }}>SOLE MARKET PH · {sellerPreview?.seller ? "SELLER PREVIEW" : tagPreviewName ? "MEMBER PREVIEW" : "SELLER PREVIEW"}</div><div style={{ marginTop: 10, width: 76, height: 76, display: "grid", placeItems: "center", overflow: "hidden", borderRadius: "50%", border: "2px solid rgba(147,197,253,.7)", background: "#050505", color: "#fff", fontSize: 25, fontWeight: 950, boxShadow: "0 5px 18px rgba(0,0,0,.28)" }}>{sellerPreview?.seller?.avatar_url ? <img src={sellerPreview.seller.avatar_url} alt={`${sellerPreview.seller.display_name} profile`} onError={(event) => { event.currentTarget.style.display = "none"; }} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (sellerPreview?.seller?.display_name || tagPreviewName || "S").trim().slice(0,1).toUpperCase()}</div><div style={{ marginTop: 8, fontSize: 12, color: "#cbd5e1" }}>{sellerPreview?.seller ? "Seller information and available stock" : tagPreviewName ? "Community member" : "Seller information and available stock"}</div>
          </div><div style={{ padding: "0 20px 20px" }}>
            {sellerPreviewLoading ? <div style={{ padding: 34, textAlign: "center", color: "#64748b", fontSize: 13 }}>Loading details...</div> : sellerPreview?.seller ? <>
              <h2 style={{ margin: "14px 0 4px", textAlign: "center", fontSize: 22, fontWeight: 900 }}>{sellerPreview.seller.display_name}</h2>
              <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 7, flexWrap: "wrap" }}><span style={{ padding: "5px 10px", borderRadius: 999, background: "#eff6ff", color: "#1d4ed8", fontSize: 11, fontWeight: 850 }}>✓ Verified Seller</span>{sellerPreview.seller.location && <span style={{ color: "#64748b", fontSize: 11 }}>⌖ {sellerPreview.seller.location}</span>}</div>
              {sellerPreview.seller.bio && <p style={{ margin: "12px 0", textAlign: "center", color: "#475569", fontSize: 13, lineHeight: 1.5 }}>{sellerPreview.seller.bio}</p>}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 18 }}><div style={{ padding: 12, border: "1px solid #e2e8f0", borderRadius: 12, textAlign: "center" }}><strong style={{ display: "block", fontSize: 20 }}>{sellerPreview.products?.length || 0}</strong><span style={{ color: "#64748b", fontSize: 11 }}>Available listings</span></div><div style={{ padding: 12, border: "1px solid #e2e8f0", borderRadius: 12, textAlign: "center" }}><strong style={{ display: "block", fontSize: 20 }}>✓</strong><span style={{ color: "#64748b", fontSize: 11 }}>Verified status</span></div></div>
              <Link href={"/seller-stock/" + sellerPreviewId} onClick={() => setSellerPreviewId(null)} style={{ display: "flex", justifyContent: "center", alignItems: "center", marginTop: 16, padding: 13, borderRadius: 12, background: "#0866e8", color: "#fff", textDecoration: "none", fontWeight: 850, fontSize: 14 }}>View Stock ↗</Link>
            </> : <div style={{ padding: "24px 8px 10px", textAlign: "center" }}><h2 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>{tagPreviewName || "Seller stock unavailable"}</h2><p style={{ margin: "8px 0 16px", color: "#64748b", fontSize: 13, lineHeight: 1.5 }}>{tagPreviewName ? "No public seller stock is available for this member." : "This seller’s public stock preview is not currently available. Their tag is still visible in the discussion."}</p><button type="button" onClick={() => setSellerPreviewId(null)} style={{ padding: "11px 18px", border: "1px solid #cbd5e1", borderRadius: 10, background: "#fff", color: "#334155", fontWeight: 800 }}>Close</button></div>}
          </div></section></div>}
      <style>{`
        .sole-room-page, .sole-room-page * { box-sizing: border-box; }
        .smp-section-hero { position:relative; display:flex; align-items:center; gap:18px; overflow:hidden; margin:0 0 24px; padding:clamp(16px,3vw,28px); border:1px solid #d8e8ff; border-radius:20px; background:linear-gradient(120deg,#fff 0%,#f1f7ff 58%,#e5f1ff 100%); box-shadow:0 8px 22px rgba(15,72,145,.06); }
        .smp-section-hero-orb { position:absolute; top:-90px; right:-65px; width:210px; height:210px; border-radius:50%; background:rgba(37,99,235,.07); pointer-events:none; }
        .smp-section-hero-copy { position:relative; flex:1 1 0; min-width:0; }
        .smp-section-eyebrow { margin:0 0 8px; color:#075ce5; font-size:10px; font-weight:900; letter-spacing:1.5px; }
        .smp-section-title { margin:0; color:#101827; font-size:clamp(22px,3.4vw,34px); line-height:1.12; font-weight:950; letter-spacing:-.7px; }
        .smp-section-description { max-width:480px; margin:9px 0 0; color:#475569; font-size:13px; line-height:1.45; }
        .smp-section-icon { position:relative; flex:0 0 88px; width:88px; height:88px; display:grid; place-items:center; border-radius:22px; background:#eaf2ff; color:#075ce5; font-size:42px; }
        @media(max-width:640px) { .smp-section-hero { gap:12px; padding:18px 16px; } .smp-section-icon { flex-basis:64px; width:64px; height:64px; border-radius:18px; font-size:32px; } .smp-section-title { font-size:clamp(22px,5.8vw,30px); } .smp-section-description { font-size:13px; } }
        @media (max-width: 640px) {
          .sole-room-page { margin: 0 !important; padding: 0 !important; }
          .sole-room-page .site-header { margin: 0 !important; padding: 0 !important; }
          .sole-room-page .sole-room-content { padding: 14px 12px 44px !important; }
          .sole-room-page .sole-room-hero-row { gap: 10px !important; }
        }
        .sole-room-page button, .sole-room-page input, .sole-room-page textarea, .sole-room-page select { font: inherit; }
        .sole-room-nav { scrollbar-width: none; }
        .sole-room-embedded { width: 100% !important; max-width: none !important; margin: 0 !important; padding: 0 !important; }
        .sole-room-embedded > section:first-of-type { width: 100% !important; max-width: none !important; margin: 0 !important; }
        .sole-room-embedded > button { width: 100% !important; margin-top: 12px !important; }
        .sole-room-embedded > section:not(:first-of-type), .sole-room-embedded > article { width: 100% !important; max-width: none !important; }
        .sole-room-nav::-webkit-scrollbar { display: none; }
        .sole-room-tabs button { min-width: 0; white-space: normal; line-height: 1.2; }
        @media (max-width: 600px) {
          .sole-room-post-actions { grid-template-columns: repeat(4, minmax(0, 1fr)) !important; gap: 3px !important; }
          .sole-room-post-actions button { min-height: 42px; padding: 8px 2px !important; font-size: 12px !important; white-space: nowrap; }
          .sole-room-topbar { padding: 10px 12px !important; gap: 7px !important; }
          .sole-room-brand { font-size: 14px; letter-spacing: -.35px; }
          .sole-room-actions { gap: 6px !important; }
          .sole-room-actions > a { padding: 10px 9px !important; font-size: 10px !important; }
          .sole-room-nav { padding-left: 12px !important; padding-right: 12px !important; gap: 6px !important; }
          .sole-room-nav a { padding: 10px 9px !important; font-size: 11px !important; }
          .sole-room-content { padding: 18px 12px 44px !important; }
          .sole-room-embedded { padding: 0 !important; }
          .sole-room-embedded > section:first-of-type { padding: 18px 14px !important; border-radius: 16px !important; }
          .sole-room-embedded > button { margin-top: 12px !important; }
          .sole-room-hero-row { gap: 10px !important; }
          .sole-room-hero-row h1 { font-size: clamp(21px, 6vw, 28px) !important; line-height: 1.08 !important; }
          .sole-room-tabs { grid-template-columns: repeat(4, minmax(0, 1fr)) !important; }
          .sole-room-tabs button { padding: 8px 2px !important; font-size: 12px !important; }
          .sole-room-categories button { padding: 8px 11px !important; font-size: 11px !important; }
        }
      `}</style>
    </main>
  );
}
