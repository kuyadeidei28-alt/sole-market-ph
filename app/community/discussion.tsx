"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Category = "meme" | "sneaker" | "random" | "reseller";
type Post = {
  id: string;
  author_id: string;
  author_name: string;
  category: Category;
  body: string;
  created_at: string;
};
type Comment = {
  id: string;
  post_id: string;
  author_id: string;
  author_name: string;
  body: string;
  created_at: string;
};

const categories: { id: Category; icon: string; title: string; subtitle: string; color: string; background: string }[] = [
  { id: "meme", icon: "😂", title: "Meme Tambayan", subtitle: "Reseller jokes & fun", color: "#7c22d6", background: "linear-gradient(145deg,#7620c9,#32106f)" },
  { id: "sneaker", icon: "👟", title: "Sneaker Talk", subtitle: "Shoes, trends & reco", color: "#1688f8", background: "linear-gradient(145deg,#087bea,#06418f)" },
  { id: "random", icon: "💬", title: "Random Kwentuhan", subtitle: "Anything under the sun", color: "#13b66b", background: "linear-gradient(145deg,#079b55,#075b37)" },
  { id: "reseller", icon: "📦", title: "Reseller Life", subtitle: "Buyer & seller stories", color: "#e6b600", background: "linear-gradient(145deg,#d9a900,#775900)" },
];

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
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [commenting, setCommenting] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const loadPosts = useCallback(async () => {
    if (!supabase) {
      setNotice("Community is temporarily unavailable. Please try again later.");
      setLoading(false);
      return;
    }
    setLoading(true);
    let query = supabase.from("community_posts").select("*").eq("status", "published").order("created_at", { ascending: false }).limit(20);
    if (activeCategory !== "all") query = query.eq("category", activeCategory);
    const { data, error } = await query;
    if (error) setNotice("Unable to load posts. Please refresh and try again.");
    else {
      setPosts((data || []) as Post[]);
      setNotice("");
    }
    setLoading(false);
  }, [activeCategory]);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    void supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => { void loadPosts(); }, [loadPosts]);

  async function submitPost(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || !userId || !draft.trim() || posting) return;
    setPosting(true);
    setNotice("");
    const { error } = await supabase.rpc("create_community_post", {
      p_category: activeCategory === "all" ? "random" : activeCategory,
      p_body: draft.trim(),
    });
    setPosting(false);
    if (error) setNotice(error.message);
    else {
      setDraft("");
      setNotice("Post published!");
      await loadPosts();
    }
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
    setCommenting(postId);
    setNotice("");
    const { data, error } = await supabase.rpc("create_community_comment", { p_post_id: postId, p_body: body });
    setCommenting(null);
    if (error) setNotice(error.message);
    else {
      const created = data as Comment;
      setComments((current) => ({ ...current, [postId]: [...(current[postId] || []), created] }));
      setCommentDrafts((current) => ({ ...current, [postId]: "" }));
    }
  }

  const active = categories.find((item) => item.id === activeCategory);

  return (
    <section aria-labelledby="discussion-title" style={{ marginTop: 20, padding: "18px 16px 20px", border: "1.5px solid #9bc5ff", borderRadius: 20, background: "linear-gradient(145deg,#f7fbff,#eef5ff)", boxShadow: "0 7px 20px rgba(7,92,229,.07)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
        <div aria-hidden="true" style={{ width: 48, height: 48, flex: "0 0 48px", display: "grid", placeItems: "center", borderRadius: 14, background: "#dcecff", color: "#075ce5", fontSize: 27 }}>👥</div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h3 id="discussion-title" style={{ margin: 0, color: "#111827", fontSize: "clamp(18px,3.8vw,23px)", fontWeight: 900, lineHeight: 1.2 }}>Community Discussion</h3>
          <p style={{ margin: "5px 0 0", color: "#52627b", fontSize: 12, fontWeight: 600 }}>Tambayan ng Sneakerheads</p>
        </div>
        <span style={{ padding: "5px 10px", borderRadius: 20, background: "#0878ef", color: "#fff", fontSize: 10, fontWeight: 900 }}>LIVE</span>
      </div>

      <div className="community-discussion-categories">
        {categories.map((category) => (
          <button key={category.id} type="button" onClick={() => setActiveCategory(category.id)} aria-pressed={activeCategory === category.id} style={{ minWidth: 0, minHeight: 126, padding: "12px 6px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 7, textAlign: "center", border: activeCategory === category.id ? "3px solid #111827" : `1.5px solid ${category.color}`, borderRadius: 16, background: category.background, color: "#fff", boxShadow: "0 5px 12px rgba(15,23,42,.13)", cursor: "pointer" }}>
            <span aria-hidden="true" style={{ fontSize: 29, lineHeight: 1.1 }}>{category.icon}</span>
            <strong style={{ fontSize: "clamp(10px,2.7vw,14px)", lineHeight: 1.15 }}>{category.title}</strong>
            <span style={{ fontSize: "clamp(8px,2.1vw,11px)", lineHeight: 1.25 }}>{category.subtitle}</span>
          </button>
        ))}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, margin: "16px 0 10px" }}>
        <button type="button" onClick={() => setActiveCategory("all")} style={{ border: activeCategory === "all" ? "2px solid #075ce5" : "1px solid #cbd5e1", borderRadius: 20, background: "#fff", color: "#1e293b", padding: "7px 13px", fontWeight: 800, cursor: "pointer" }}>All discussions</button>
        <button type="button" onClick={() => void loadPosts()} style={{ border: "1px solid #cbd5e1", borderRadius: 20, background: "#fff", color: "#1e293b", padding: "7px 13px", fontWeight: 700, cursor: "pointer" }}>↻ Refresh</button>
      </div>

      <div style={{ background: "#fff", border: "1px solid #dbeafe", borderRadius: 14, padding: 14, marginBottom: 14 }}>
        {userId ? (
          <form onSubmit={submitPost}>
            <label htmlFor="community-post" style={{ display: "block", color: "#111827", fontWeight: 800, marginBottom: 8 }}>Share something with the community</label>
            <textarea id="community-post" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={1000} rows={3} placeholder={active ? `Write in ${active.title}...` : "What's on your mind, sneakerhead?"} style={{ width: "100%", boxSizing: "border-box", resize: "vertical", border: "1px solid #cbd5e1", borderRadius: 10, padding: 12, font: "inherit", color: "#111827" }} />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 8 }}>
              <span style={{ color: "#64748b", fontSize: 11 }}>{draft.length}/1,000 · Text only</span>
              <button type="submit" disabled={posting || !draft.trim()} style={{ border: 0, borderRadius: 10, background: posting || !draft.trim() ? "#94a3b8" : "#075ce5", color: "#fff", padding: "10px 17px", fontWeight: 800, cursor: posting || !draft.trim() ? "not-allowed" : "pointer" }}>{posting ? "Posting..." : "Publish Post"}</button>
            </div>
          </form>
        ) : (
          <div>
            <strong style={{ color: "#111827" }}>Want to join the conversation?</strong>
            <p style={{ margin: "5px 0 10px", color: "#64748b", fontSize: 13 }}>Log in to create posts and comment. Anyone can read public discussions.</p>
            <Link href="/login" style={{ display: "inline-block", background: "#075ce5", color: "#fff", borderRadius: 9, padding: "9px 14px", fontWeight: 800, textDecoration: "none" }}>Log in / Create account</Link>
          </div>
        )}
      </div>

      {notice && <p role="status" style={{ color: notice === "Post published!" ? "#047857" : "#b91c1c", fontSize: 13, fontWeight: 700, margin: "8px 2px 12px", overflowWrap: "anywhere" }}>{notice}</p>}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <strong style={{ color: "#111827" }}>{active ? active.title : "Latest discussions"}</strong>
        <span style={{ color: "#64748b", fontSize: 11 }}>Latest 20 posts</span>
      </div>

      {loading ? <p style={{ color: "#64748b", textAlign: "center", padding: 20 }}>Loading discussions...</p> : posts.length === 0 ? (
        <div style={{ textAlign: "center", background: "#fff", border: "1px dashed #bfdbfe", borderRadius: 12, padding: 24, color: "#64748b" }}>
          <div style={{ fontSize: 30, marginBottom: 6 }}>💬</div>
          <strong style={{ color: "#334155" }}>Wala pang post dito.</strong>
          <p style={{ fontSize: 13, margin: "6px 0 0" }}>Be the first to start the conversation!</p>
        </div>
      ) : posts.map((post) => (
        <article key={post.id} style={{ background: "#fff", border: "1px solid #dbeafe", borderRadius: 13, padding: 14, marginBottom: 10, overflowWrap: "anywhere" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
            <strong style={{ color: "#111827", fontSize: 13 }}>{post.author_name}</strong>
            <span style={{ color: "#64748b", fontSize: 10 }}>{timeLabel(post.created_at)}</span>
          </div>
          <span style={{ display: "inline-block", borderRadius: 20, padding: "4px 8px", background: "#eff6ff", color: "#075ce5", fontSize: 10, fontWeight: 800, marginBottom: 8 }}>{categories.find((item) => item.id === post.category)?.title || post.category}</span>
          <p style={{ whiteSpace: "pre-wrap", color: "#334155", lineHeight: 1.6, margin: 0 }}>{post.body}</p>
          <button type="button" onClick={() => void toggleComments(post.id)} style={{ border: 0, background: "transparent", color: "#075ce5", fontWeight: 800, padding: "12px 0 0", cursor: "pointer" }}>{openComments[post.id] ? "Hide comments" : "View / Comment"}</button>
          {openComments[post.id] && (
            <div style={{ borderTop: "1px solid #e2e8f0", marginTop: 10, paddingTop: 10 }}>
              {(comments[post.id] || []).map((comment) => (
                <div key={comment.id} style={{ background: "#f8fafc", borderRadius: 9, padding: 9, marginBottom: 7 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><strong style={{ color: "#334155", fontSize: 12 }}>{comment.author_name}</strong><span style={{ color: "#94a3b8", fontSize: 10 }}>{timeLabel(comment.created_at)}</span></div>
                  <p style={{ color: "#475569", fontSize: 13, margin: "5px 0 0", whiteSpace: "pre-wrap" }}>{comment.body}</p>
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
      ))}
      <p style={{ margin: "12px 2px 0", color: "#64748b", fontSize: 11, textAlign: "center" }}>Text-only community · No photo or video uploads · Anti-spam limits are active</p>
      <style>{`
        .community-discussion-categories { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:9px; }
        @media(max-width:420px) { .community-discussion-categories { gap:6px; } .community-discussion-categories button { min-height:118px!important; padding:9px 4px!important; border-radius:13px!important; } }
      `}</style>
    </section>
  );
}
