"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Category = "meme" | "sneaker" | "random" | "reseller";
type Post = { id: string; author_id: string; author_name: string; category: Category; body: string; created_at: string };
type Comment = { id: string; post_id: string; author_id: string; author_name: string; body: string; created_at: string };
type Reaction = "like" | "love" | "fire" | "haha" | "wow" | "clap";
type ReactionRow = { reaction: Reaction; reaction_count: number; reacted_by_me: boolean };
type ReactionState = Record<string, { counts: Partial<Record<Reaction, number>>; mine: Reaction | null }>;

const categories: { id: Category; icon: string; title: string; subtitle: string; color: string; background: string }[] = [
  { id: "meme", icon: "😂", title: "Meme Tambayan", subtitle: "Reseller jokes & fun", color: "#7c22d6", background: "linear-gradient(145deg,#7620c9,#32106f)" },
  { id: "sneaker", icon: "👟", title: "Sneaker Talk", subtitle: "Shoes, trends & reco", color: "#1688f8", background: "linear-gradient(145deg,#087bea,#06418f)" },
  { id: "random", icon: "💬", title: "Random Kwentuhan", subtitle: "Anything under the sun", color: "#13b66b", background: "linear-gradient(145deg,#079b55,#075b37)" },
  { id: "reseller", icon: "📦", title: "Reseller Life", subtitle: "Buyer & seller stories", color: "#e6b600", background: "linear-gradient(145deg,#d9a900,#775900)" },
];
const reactions: { id: Reaction; emoji: string; label: string }[] = [
  { id: "like", emoji: "👍", label: "Like" }, { id: "love", emoji: "❤️", label: "Love" },
  { id: "fire", emoji: "🔥", label: "Fire" }, { id: "haha", emoji: "😂", label: "Haha" },
  { id: "wow", emoji: "😮", label: "Wow" }, { id: "clap", emoji: "👏", label: "Clap" },
];
const card = { background: "#fff", border: "1px solid #dbe5f2", borderRadius: 15, padding: 14, marginBottom: 11, overflowWrap: "anywhere" as const };
function timeLabel(value: string) {
  return new Date(value).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" });
}

export default function CommunityDiscussion() {
  const [activeCategory, setActiveCategory] = useState<Category | "all">("all");
  const [posts, setPosts] = useState<Post[]>([]);
  const [comments, setComments] = useState<Record<string, Comment[]>>({});
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [verifiedSeller, setVerifiedSeller] = useState(false);
  const [verificationLoading, setVerificationLoading] = useState(true);
  const [reactionState, setReactionState] = useState<ReactionState>({});
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [commenting, setCommenting] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);

  const loadReactionSummary = useCallback(async (items: Post[]) => {
    if (!supabase || items.length === 0) { setReactionState({}); return; }
    const results = await Promise.all(items.map(async (post) => {
      const { data } = await supabase!.rpc("get_community_post_reaction_summary", { p_post_id: post.id });
      const rows = (data || []) as ReactionRow[];
      const counts: Partial<Record<Reaction, number>> = {};
      let mine: Reaction | null = null;
      rows.forEach((row) => { counts[row.reaction] = Number(row.reaction_count); if (row.reacted_by_me) mine = row.reaction; });
      return [post.id, { counts, mine }] as const;
    }));
    setReactionState(Object.fromEntries(results));
  }, []);

  const loadPosts = useCallback(async () => {
    if (!supabase) { setNotice("Community is temporarily unavailable. Please try again later."); setLoading(false); return; }
    setLoading(true);
    let query = supabase.from("community_posts").select("*").eq("status", "published").order("created_at", { ascending: false }).limit(20);
    if (activeCategory !== "all") query = query.eq("category", activeCategory);
    const { data, error } = await query;
    if (error) setNotice("Unable to load posts. Please refresh and try again.");
    else {
      const items = (data || []) as Post[];
      setPosts(items); setNotice("");
      await loadReactionSummary(items);
    }
    setLoading(false);
  }, [activeCategory, loadReactionSummary]);

  useEffect(() => {
    if (!supabase) { setLoading(false); setVerificationLoading(false); return; }
    void supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function checkVerification() {
      setVerificationLoading(true);
      if (!supabase || !userId) { setVerifiedSeller(false); setVerificationLoading(false); return; }
      const { data, error } = await supabase.from("seller_verifications").select("status").eq("seller_id", userId).maybeSingle();
      if (!cancelled) { setVerifiedSeller(!error && data?.status === "verified"); setVerificationLoading(false); }
    }
    void checkVerification();
    return () => { cancelled = true; };
  }, [userId]);

  useEffect(() => { void loadPosts(); }, [loadPosts]);

  async function submitPost(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || !userId || !verifiedSeller || !draft.trim() || posting) return;
    setPosting(true); setNotice("");
    const { error } = await supabase.rpc("create_community_post", {
      p_category: activeCategory === "all" ? "random" : activeCategory, p_body: draft.trim(),
    });
    setPosting(false);
    if (error) setNotice(error.message);
    else { setDraft(""); setNotice("Your discussion is now live."); await loadPosts(); }
  }

  async function toggleComments(postId: string) {
    const willOpen = !openComments[postId];
    setOpenComments((current) => ({ ...current, [postId]: willOpen }));
    if (willOpen && !comments[postId] && supabase) {
      const { data, error } = await supabase.from("community_comments").select("*").eq("post_id", postId).order("created_at", { ascending: true }).limit(100);
      if (error) setNotice("Unable to load comments.");
      else setComments((current) => ({ ...current, [postId]: (data || []) as Comment[] }));
    }
  }

  async function submitComment(e: React.FormEvent<HTMLFormElement>, postId: string) {
    e.preventDefault();
    const body = (commentDrafts[postId] || "").trim();
    if (!supabase || !userId || !body || commenting) return;
    setCommenting(postId); setNotice("");
    const { data, error } = await supabase.rpc("create_community_comment", { p_post_id: postId, p_body: body });
    setCommenting(null);
    if (error) setNotice(error.message);
    else {
      const created = data as Comment;
      setComments((current) => ({ ...current, [postId]: [...(current[postId] || []), created] }));
      setCommentDrafts((current) => ({ ...current, [postId]: "" }));
    }
  }

  async function reactToPost(postId: string, reaction: Reaction) {
    if (!supabase || !userId) { setNotice("Log in to react to a discussion."); return; }
    const { data, error } = await supabase.rpc("set_community_post_reaction", { p_post_id: postId, p_reaction: reaction });
    if (error) { setNotice(error.message); return; }
    setReactionState((current) => {
      const previous = current[postId] || { counts: {}, mine: null };
      const counts = { ...previous.counts };
      if (previous.mine) counts[previous.mine] = Math.max(0, (counts[previous.mine] || 0) - 1);
      const next = (data as Reaction | null) || null;
      if (next) counts[next] = (counts[next] || 0) + 1;
      return { ...current, [postId]: { counts, mine: next } };
    });
  }

  async function deletePost(post: Post) {
    if (!supabase || !userId || post.author_id !== userId || !window.confirm("Delete this post? Its comments and reactions will also be removed.")) return;
    setDeleting(post.id);
    const { error } = await supabase.from("community_posts").delete().eq("id", post.id).eq("author_id", userId);
    setDeleting(null);
    if (error) setNotice("Unable to delete this post. Please try again.");
    else { setPosts((current) => current.filter((item) => item.id !== post.id)); setComments((current) => { const next = { ...current }; delete next[post.id]; return next; }); setNotice("Post deleted."); }
  }

  async function deleteComment(comment: Comment) {
    if (!supabase || !userId || comment.author_id !== userId || !window.confirm("Delete this comment?")) return;
    setDeleting(comment.id);
    const { error } = await supabase.from("community_comments").delete().eq("id", comment.id).eq("author_id", userId);
    setDeleting(null);
    if (error) setNotice("Unable to delete this comment. Please try again.");
    else { setComments((current) => ({ ...current, [comment.post_id]: (current[comment.post_id] || []).filter((item) => item.id !== comment.id) })); setNotice("Comment deleted."); }
  }

  const active = categories.find((item) => item.id === activeCategory);

  return (
    <section aria-labelledby="discussion-title" className="community-discussion-panel" style={{ marginTop: 20, padding: "20px 16px", border: "1px solid #d5e3f5", borderRadius: 22, background: "linear-gradient(145deg,#f8fbff,#edf4ff)", boxShadow: "0 12px 32px rgba(15,45,90,.08)", boxSizing: "border-box", width: "100%", minWidth: 0 }}>
      <div className="community-discussion-heading" style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
        <div aria-hidden="true" style={{ width: 48, height: 48, flex: "0 0 48px", display: "grid", placeItems: "center", borderRadius: 15, background: "linear-gradient(145deg,#1677f8,#0646ad)", color: "#fff", fontSize: 26 }}>✦</div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h3 id="discussion-title" style={{ margin: 0, color: "#101827", fontSize: "clamp(19px,4.5vw,24px)", fontWeight: 900, lineHeight: 1.18, letterSpacing: "-.35px", overflowWrap: "normal" }}>SOLE HYPE Discussions</h3>
          <p style={{ margin: "5px 0 0", color: "#52627b", fontSize: 12, fontWeight: 600, lineHeight: 1.4 }}>Real talk. Sneaker culture. Reseller community.</p>
        </div>
        <span style={{ flex: "0 0 auto", padding: "6px 11px", borderRadius: 20, background: "#fee2e2", color: "#b91c1c", fontSize: 10, fontWeight: 900, letterSpacing: ".6px" }}>● LIVE</span>
      </div>

      <div className="community-discussion-categories">
        {categories.map((category) => (
          <button key={category.id} type="button" onClick={() => setActiveCategory(category.id)} aria-pressed={activeCategory === category.id} style={{ minWidth: 0, minHeight: 116, padding: "12px 6px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 7, textAlign: "center", border: activeCategory === category.id ? "3px solid #101827" : `1px solid ${category.color}`, borderRadius: 16, background: category.background, color: "#fff", boxShadow: "0 5px 12px rgba(15,23,42,.13)", cursor: "pointer" }}>
            <span aria-hidden="true" style={{ fontSize: 27, lineHeight: 1.1 }}>{category.icon}</span>
            <strong style={{ fontSize: "clamp(10px,2.7vw,14px)", lineHeight: 1.15 }}>{category.title}</strong>
            <span style={{ fontSize: "clamp(8px,2.1vw,11px)", lineHeight: 1.25 }}>{category.subtitle}</span>
          </button>
        ))}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, margin: "16px 0 10px" }}>
        <button type="button" onClick={() => setActiveCategory("all")} style={{ border: activeCategory === "all" ? "2px solid #075ce5" : "1px solid #cbd5e1", borderRadius: 20, background: "#fff", color: "#1e293b", padding: "7px 13px", fontWeight: 800, cursor: "pointer" }}>All discussions</button>
        <button type="button" onClick={() => void loadPosts()} style={{ border: "1px solid #cbd5e1", borderRadius: 20, background: "#fff", color: "#1e293b", padding: "7px 13px", fontWeight: 700, cursor: "pointer" }}>↻ Refresh</button>
      </div>

      <div style={{ background: "#fff", border: "1px solid #dbeafe", borderRadius: 16, padding: 15, marginBottom: 15 }}>
        {userId && verificationLoading ? <p style={{ color: "#64748b", margin: 0, fontSize: 13 }}>Checking seller verification...</p> : userId && verifiedSeller ? (
          <form onSubmit={submitPost}>
            <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 9 }}>
              <span aria-hidden="true">🛡️</span><label htmlFor="community-post" style={{ color: "#111827", fontWeight: 850 }}>Post as a Verified Seller</label>
            </div>
            <textarea id="community-post" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={1000} rows={3} placeholder={active ? `Write in ${active.title}...` : "Share your sneaker or reseller story..."} style={{ width: "100%", boxSizing: "border-box", resize: "vertical", border: "1px solid #cbd5e1", borderRadius: 11, padding: 12, font: "inherit", color: "#111827" }} />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 8 }}>
              <span style={{ color: "#64748b", fontSize: 11 }}>{draft.length}/1,000 · Text only</span>
              <button type="submit" disabled={posting || !draft.trim()} style={{ border: 0, borderRadius: 10, background: posting || !draft.trim() ? "#94a3b8" : "#075ce5", color: "#fff", padding: "10px 17px", fontWeight: 800, cursor: posting || !draft.trim() ? "not-allowed" : "pointer" }}>{posting ? "Publishing..." : "Publish discussion"}</button>
            </div>
          </form>
        ) : userId ? (
          <div>
            <strong style={{ color: "#111827" }}>Posting is reserved for Verified Sellers</strong>
            <p style={{ margin: "6px 0 11px", color: "#64748b", fontSize: 13, lineHeight: 1.55 }}>You can still read discussions and join the comments. Complete seller verification to publish your own discussion.</p>
            <Link href="/verification" style={{ display: "inline-block", background: "#075ce5", color: "#fff", borderRadius: 9, padding: "9px 14px", fontWeight: 800, textDecoration: "none" }}>Verify seller account</Link>
          </div>
        ) : (
          <div>
            <strong style={{ color: "#111827" }}>Join the SOLE HYPE conversation</strong>
            <p style={{ margin: "5px 0 10px", color: "#64748b", fontSize: 13 }}>Log in to comment and react. Posting is available to Verified Sellers.</p>
            <Link href="/login" style={{ display: "inline-block", background: "#075ce5", color: "#fff", borderRadius: 9, padding: "9px 14px", fontWeight: 800, textDecoration: "none" }}>Log in / Create account</Link>
          </div>
        )}
      </div>

      {notice && <p role="status" style={{ color: /live|deleted/i.test(notice) ? "#047857" : "#b91c1c", fontSize: 13, fontWeight: 700, margin: "8px 2px 12px", overflowWrap: "anywhere" }}>{notice}</p>}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <strong style={{ color: "#111827" }}>{active ? active.title : "Latest discussions"}</strong>
        <span style={{ color: "#64748b", fontSize: 11 }}>Latest 20 posts</span>
      </div>

      {loading ? <p style={{ color: "#64748b", textAlign: "center", padding: 20 }}>Loading discussions...</p> : posts.length === 0 ? (
        <div style={{ textAlign: "center", background: "#fff", border: "1px dashed #bfdbfe", borderRadius: 14, padding: 24, color: "#64748b" }}>
          <div style={{ fontSize: 30, marginBottom: 6 }}>💬</div><strong style={{ color: "#334155" }}>No discussions yet.</strong>
          <p style={{ fontSize: 13, margin: "6px 0 0" }}>Start a conversation and connect with the community.</p>
        </div>
      ) : posts.map((post) => {
        const state = reactionState[post.id] || { counts: {}, mine: null };
        return (
          <article key={post.id} style={card}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
              <div><strong style={{ color: "#111827", fontSize: 13 }}>{post.author_name}</strong><div style={{ color: "#64748b", fontSize: 10, marginTop: 3 }}>{timeLabel(post.created_at)}</div></div>
              {userId === post.author_id && <button type="button" disabled={deleting === post.id} onClick={() => void deletePost(post)} style={{ border: "1px solid #fecaca", borderRadius: 8, background: "#fff7f7", color: "#b91c1c", padding: "6px 9px", fontSize: 11, fontWeight: 800, cursor: "pointer" }}>{deleting === post.id ? "Deleting..." : "Delete post"}</button>}
            </div>
            <span style={{ display: "inline-block", borderRadius: 20, padding: "4px 8px", background: "#eff6ff", color: "#075ce5", fontSize: 10, fontWeight: 800, marginBottom: 8 }}>{categories.find((item) => item.id === post.category)?.title || post.category}</span>
            <p style={{ whiteSpace: "pre-wrap", color: "#334155", lineHeight: 1.6, margin: "0 0 12px" }}>{post.body}</p>
            <div aria-label="Reactions" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 5 }}>
              {reactions.map((reaction) => {
                const count = state.counts[reaction.id] || 0;
                const selected = state.mine === reaction.id;
                return <button key={reaction.id} type="button" aria-pressed={selected} onClick={() => void reactToPost(post.id, reaction.id)} style={{ border: selected ? "1px solid #075ce5" : "1px solid #dbe3ef", borderRadius: 20, background: selected ? "#e8f1ff" : "#f8fafc", color: "#334155", padding: "5px 9px", fontSize: 12, cursor: "pointer", fontWeight: selected ? 850 : 600 }}>{reaction.emoji} {count > 0 ? count : ""}</button>;
              })}
            </div>
            <button type="button" onClick={() => void toggleComments(post.id)} style={{ border: 0, background: "transparent", color: "#075ce5", fontWeight: 800, padding: "10px 0 0", cursor: "pointer" }}>{openComments[post.id] ? "Hide comments" : "View / Comment"}</button>
            {openComments[post.id] && (
              <div style={{ borderTop: "1px solid #e2e8f0", marginTop: 10, paddingTop: 10 }}>
                {(comments[post.id] || []).map((comment) => (
                  <div key={comment.id} style={{ background: "#f8fafc", borderRadius: 10, padding: 10, marginBottom: 7 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <div><strong style={{ color: "#334155", fontSize: 12 }}>{comment.author_name}</strong><div style={{ color: "#94a3b8", fontSize: 10, marginTop: 2 }}>{timeLabel(comment.created_at)}</div></div>
                      {userId === comment.author_id && <button type="button" disabled={deleting === comment.id} onClick={() => void deleteComment(comment)} style={{ border: 0, background: "transparent", color: "#b91c1c", fontSize: 11, fontWeight: 800, cursor: "pointer" }}>{deleting === comment.id ? "Deleting..." : "Delete"}</button>}
                    </div>
                    <p style={{ color: "#475569", fontSize: 13, margin: "6px 0 0", whiteSpace: "pre-wrap" }}>{comment.body}</p>
                  </div>
                ))}
                {userId ? (
                  <form onSubmit={(e) => void submitComment(e, post.id)} style={{ display: "flex", gap: 7, marginTop: 8 }}>
                    <input value={commentDrafts[post.id] || ""} onChange={(e) => setCommentDrafts((current) => ({ ...current, [post.id]: e.target.value }))} maxLength={500} placeholder="Write a comment..." style={{ minWidth: 0, flex: 1, border: "1px solid #cbd5e1", borderRadius: 9, padding: "9px 10px", color: "#111827", font: "inherit" }} />
                    <button type="submit" disabled={commenting === post.id || !(commentDrafts[post.id] || "").trim()} style={{ border: 0, borderRadius: 9, background: "#075ce5", color: "#fff", padding: "8px 11px", fontWeight: 800 }}>Send</button>
                  </form>
                ) : <p style={{ fontSize: 12, color: "#64748b" }}>Log in to comment.</p>}
              </div>
            )}
          </article>
        );
      })}
      <p style={{ margin: "12px 2px 0", color: "#64748b", fontSize: 11, textAlign: "center" }}>Verified Seller posting · Community guidelines apply · Text-only discussions</p>
      <style>{`
        .community-discussion-categories { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:9px; }
        @media(max-width:640px) { .community-discussion-panel { margin-left:0!important; margin-right:0!important; width:100%!important; border-radius:16px!important; padding:16px 12px!important; } .community-discussion-heading { gap:9px!important; align-items:flex-start!important; } .community-discussion-heading h3 { font-size:clamp(18px,5vw,22px)!important; } }
        @media(max-width:420px) { .community-discussion-categories { gap:6px; } .community-discussion-categories button { min-height:108px!important; padding:8px 4px!important; border-radius:13px!important; } }
      `}</style>
    </section>
  );
}
