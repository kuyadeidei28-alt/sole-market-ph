"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import AccountMenu from "@/app/account-menu";
import WebRTCCallModal from "@/app/components/webrtc-call-modal";

type Seller = { id: string; display_name: string | null; avatar_url: string | null };
type Conversation = { id: string; participant_one: string; participant_two: string; updated_at: string };
type Message = { id: string; conversation_id: string; sender_id: string; recipient_id: string; body: string; created_at: string; read_at: string | null };
type SharedPost = { title: string; body: string; category: string };

export default function TalkContent() {
  const params = useSearchParams();
  const requestedSeller = params.get("to");
  const embedded = params.get("embed") === "1";
  const sharedPost = useMemo<SharedPost | null>(() => {
    const raw = params.get("share");
    if (!raw) return null;
    try { const value = JSON.parse(raw); return value && typeof value.title === "string" ? value : null; } catch { return null; }
  }, [params]);
  const [userId, setUserId] = useState<string | null>(null);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shareSent, setShareSent] = useState(false);
  const [videoCallOpen, setVideoCallOpen] = useState(false);
  const [onlineSellerIds, setOnlineSellerIds] = useState<string[]>([]);
  const [sellerFilter, setSellerFilter] = useState<"all" | "verified" | "online">("all");

  const load = useCallback(async (uid: string) => {
    if (!supabase) return;
    const [{ data: people, error: peopleError }, { data: chats, error: chatError }, { data: inbox, error: messageError }] = await Promise.all([
      supabase.rpc("list_bulk_chat_sellers"),
      supabase.from("bulk_chat_conversations").select("*").or("participant_one.eq." + uid + ",participant_two.eq." + uid).order("updated_at", { ascending: false }),
      supabase.from("bulk_chat_messages").select("*").or("sender_id.eq." + uid + ",recipient_id.eq." + uid).order("created_at", { ascending: true }).limit(500)
    ]);
    if (peopleError) setError(peopleError.message);
    if (chatError) setError(chatError.message);
    if (messageError) setError(messageError.message);
    setSellers(((people || []) as Seller[]).filter(person => person.id !== uid));
    setConversations((chats || []) as Conversation[]);
    setMessages((inbox || []) as Message[]);
  }, []);

  const openChat = useCallback(async (sellerId: string) => {
    if (!supabase || !userId || sellerId === userId) return;
    setBusy(true); setError("");
    const pair = [userId, sellerId].sort();
    let { data, error: findError } = await supabase.from("bulk_chat_conversations").select("*").eq("participant_one", pair[0]).eq("participant_two", pair[1]).maybeSingle();
    if (!data && !findError) {
      const created = await supabase.from("bulk_chat_conversations").insert({ participant_one: pair[0], participant_two: pair[1] }).select("*").single();
      data = created.data; findError = created.error;
    }
    if (findError) setError(findError.message);
    if (data) { setActiveId(data.id); await load(userId); }
    setBusy(false);
  }, [userId, load]);

  useEffect(() => {
    let active = true;
    async function init() {
      if (!supabase) { setError("Messaging is currently unavailable."); setLoading(false); return; }
      const { data, error: authError } = await supabase.auth.getUser();
      if (!active) return;
      if (authError || !data.user) { window.location.href = "/login?next=/talk"; return; }
      setUserId(data.user.id);
      await load(data.user.id);
      if (active) setLoading(false);
    }
    void init();
    return () => { active = false; };
  }, [load]);

  useEffect(() => {
    if (!requestedSeller || !userId || !sellers.some(s => s.id === requestedSeller)) return;
    void openChat(requestedSeller);
  }, [requestedSeller, userId, sellers, openChat]);

  useEffect(() => {
    if (!userId || !supabase) return;
    const channel = supabase.channel("sole-talk-presence", { config: { presence: { key: userId } } });
    const syncOnline = () => setOnlineSellerIds(Object.keys(channel.presenceState()));
    channel.on("presence", { event: "sync" }, syncOnline)
      .on("presence", { event: "join" }, syncOnline)
      .on("presence", { event: "leave" }, syncOnline)
      .subscribe(async status => {
        if (status === "SUBSCRIBED") {
          await channel.track({ user_id: userId, online_at: new Date().toISOString() });
          syncOnline();
        }
      });
    return () => { void supabase?.removeChannel(channel); };
  }, [userId]);

  useEffect(() => {
    if (!activeId || !supabase) return;
    const channel = supabase.channel("talk-" + activeId)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "bulk_chat_messages", filter: "conversation_id=eq." + activeId }, payload => {
        const next = payload.new as Message;
        setMessages(current => current.some(item => item.id === next.id) ? current : [...current, next]);
      }).subscribe();
    return () => { void supabase?.removeChannel(channel); };
  }, [activeId]);

  async function sendMessage() {
    if (!supabase || !userId || !activeId || !draft.trim()) return;
    const conversation = conversations.find(item => item.id === activeId);
    if (!conversation) return;
    const recipientId = conversation.participant_one === userId ? conversation.participant_two : conversation.participant_one;
    setBusy(true); setError("");
    const { data, error: sendError } = await supabase.from("bulk_chat_messages").insert({
      conversation_id: activeId, sender_id: userId, recipient_id: recipientId, body: draft.trim()
    }).select("*").single();
    if (sendError) setError(sendError.message);
    else {
      setMessages(current => current.some(item => item.id === data.id) ? current : [...current, data as Message]);
      setDraft("");
      await supabase.from("bulk_chat_conversations").update({ updated_at: new Date().toISOString() }).eq("id", activeId);
      await load(userId);
    }
    setBusy(false);
  }

  async function shareDiscussion() {
    if (!sharedPost || shareSent || !activeId) return;
    const text = "Shared from SOLE MARKET PH · " + sharedPost.category + "\n" + sharedPost.title + "\n" + sharedPost.body;
    setDraft(text);
    setShareSent(true);
  }

  const onlineSellers = sellers.filter(person => onlineSellerIds.includes(person.id));
  const filteredSellers = sellers.filter(person => (person.display_name || "Seller").toLowerCase().includes(search.toLowerCase()) && (sellerFilter !== "online" || onlineSellerIds.includes(person.id)));
  const activeConversation = conversations.find(item => item.id === activeId);
  const activePeerId = activeConversation ? (activeConversation.participant_one === userId ? activeConversation.participant_two : activeConversation.participant_one) : "";
  const activeSeller = sellers.find(person => person.id === activePeerId);
  const activeMessages = messages.filter(message => message.conversation_id === activeId);


  return <main style={{ width: "100%", maxWidth: "100%", minWidth: 0, minHeight: embedded ? "100%" : "100vh", overflowX: "hidden", boxSizing: "border-box", background: "#f7f9fc", color: "#111827" }}>
    {!embedded && <header style={{ background: "#fff", borderBottom: "1px solid #e5e7eb" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "12px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <Link href="/" style={{ display: "flex", alignItems: "center", gap: 9, color: "#111827", textDecoration: "none", fontWeight: 900 }}><img src="/sole-market-logo.svg" alt="" style={{ width: 42, height: 42, borderRadius: 12, background: "#050505" }} /><span>SOLE MARKET <b style={{ color: "#0866e8" }}>PH</b></span></Link>
        <AccountMenu />
      </div>
      <nav style={{ maxWidth: 1100, margin: "0 auto", padding: "0 18px 12px", display: "flex", gap: 8, overflowX: "auto" }}>
        {[["Marketplace","/"],["Essentials","/apparel"],["Discovery","/stores"],["Community","/community"]].map(([label,href]) => <Link key={href} href={href} style={{ flex: "1 0 auto", textAlign: "center", padding: "11px 13px", border: "1px solid #dce2eb", borderRadius: 12, background: "#fff", color: "#111827", fontWeight: 800, textDecoration: "none", fontSize: 13 }}>{label}</Link>)}
      </nav>
    </header>}
    <div style={{ width: "100%", maxWidth: 1050, minWidth: 0, boxSizing: "border-box", margin: "0 auto", padding: embedded ? "18px 14px 28px" : "22px 14px 40px", overflowX: "hidden" }}>
      <section style={{ position:"relative", overflow:"hidden", textAlign:"center", marginBottom:16, padding:"25px 16px 20px", borderRadius:20, background:"radial-gradient(circle at 85% 10%,rgba(0,119,255,.35),transparent 30%),linear-gradient(125deg,#050b18,#0b1c35 58%,#020611)", color:"#fff" }}><div style={{fontSize:30}}>☏</div><h1 style={{margin:"5px 0",fontSize:"clamp(30px,7vw,44px)",fontWeight:950}}>SOLE <span style={{color:"#1685ff"}}>TALK</span></h1><p style={{margin:0,color:"#dbeafe",fontSize:14}}>Chat, negotiate, and deal safely with verified sellers.</p><div style={{display:"flex",justifyContent:"center",flexWrap:"wrap",gap:6,marginTop:15}}>{["🛡 Verified Sellers","🟢 Online Now","⚡ Fast Response","🔒 Secure Chat"].map(label=><span key={label} style={{padding:"7px 10px",borderRadius:999,background:"rgba(255,255,255,.1)",fontSize:10,fontWeight:800}}>{label}</span>)}</div></section>
      {error && <p role="alert" style={{ padding: 12, borderRadius: 10, background: "#fff1f2", color: "#be123c", fontSize: 13 }}>{error}</p>}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 14 }}>
        <section style={{ width: "100%", minWidth: 0, boxSizing: "border-box", overflow: "hidden", background: "#fff", border: "1px solid #dce3ed", borderRadius: 18, padding: 14 }}>
          <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search verified seller..." aria-label="Search verified sellers" style={{ width: "100%", boxSizing: "border-box", padding: "14px 15px", border: "1px solid #d5dce7", borderRadius: 13, fontSize: 15, outlineColor: "#0866e8" }} />
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:7,margin:"12px 0"}}>{([{id:"all",label:"All",count:sellers.length},{id:"verified",label:"✓ Verified",count:sellers.length},{id:"online",label:"🟢 Online",count:onlineSellers.length}] as const).map(item=><button key={item.id} type="button" onClick={()=>setSellerFilter(item.id)} style={{minWidth:0,padding:"9px 5px",border:"1px solid "+(sellerFilter===item.id?"#0866e8":"#dce3ed"),borderRadius:999,background:sellerFilter===item.id?"#0866e8":"#fff",color:sellerFilter===item.id?"#fff":"#334155",fontSize:11,fontWeight:850}}>{item.label} ({item.count})</button>)}</div>
          {!loading && <section style={{width:"100%",minWidth:0,boxSizing:"border-box",overflow:"hidden",margin:"0 0 15px",padding:"14px",border:"1px solid #dce3ed",borderRadius:18,background:"#fff"}}><div style={{display:"flex",minWidth:0,justifyContent:"space-between",alignItems:"center",gap:8,marginBottom:10}}><div><strong style={{fontSize:18}}>🟢 Online Sellers</strong><small style={{display:"block",marginTop:3,color:"#64748b"}}>{onlineSellers.length} online now</small></div><button type="button" onClick={()=>setSellerFilter("online")} style={{flex:"0 0 auto",border:0,background:"transparent",color:"#0866e8",fontWeight:850,whiteSpace:"nowrap"}}>View All ›</button></div>{onlineSellers.length?<div style={{display:"flex",gap:12,overflowX:"auto",paddingBottom:4}}>{onlineSellers.map(seller=><button key={seller.id} type="button" onClick={()=>void openChat(seller.id)} style={{width:82,flex:"0 0 82px",border:0,background:"transparent",padding:0,textAlign:"center"}}><span style={{display:"grid",placeItems:"center",width:60,height:60,margin:"0 auto 6px",borderRadius:"50%",overflow:"hidden",border:"2px solid #16a34a",background:"#eaf2ff",color:"#0866e8",fontSize:21,fontWeight:900}}>{seller.avatar_url?<img src={seller.avatar_url} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}}/>:(seller.display_name||"S").slice(0,1).toUpperCase()}</span><b style={{display:"block",fontSize:11,color:"#1f2937",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{seller.display_name||"Verified Seller"}</b><small style={{color:"#16a34a",fontSize:10,fontWeight:800}}>● Online</small></button>)}</div>:<p style={{margin:0,color:"#64748b",fontSize:12}}>No other sellers are online right now. Online status appears while sellers are actively using Sole Talk.</p>}</section>}
      {loading ? <p style={{ color: "#64748b", textAlign: "center", padding: 20 }}>Loading verified sellers...</p> : filteredSellers.length ? <div style={{ display: "grid", gap: 8 }}>{filteredSellers.map(seller => {
            const chat = conversations.find(item => item.participant_one === seller.id || item.participant_two === seller.id);
            const last = chat ? messages.filter(message => message.conversation_id === chat.id).slice(-1)[0] : null;
            return <button key={seller.id} type="button" onClick={() => void openChat(seller.id)} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: 11, border: "1px solid #e1e6ee", borderRadius: 14, background: "#fff", textAlign: "left", cursor: "pointer" }}>
              <span style={{ width: 48, height: 48, flex: "0 0 48px", borderRadius: "50%", overflow: "hidden", background: "#eaf2ff", display: "grid", placeItems: "center", color: "#0866e8", fontWeight: 900 }}>{seller.avatar_url ? <img src={seller.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (seller.display_name || "S").slice(0,1).toUpperCase()}</span>
              <span style={{ minWidth: 0, flex: 1 }}><strong style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 15 }}>{seller.display_name || "Verified Seller"} <span aria-label="Verified seller" style={{ display: "inline-grid", placeItems: "center", width: 17, height: 17, borderRadius: "50%", background: "#0866e8", color: "#fff", fontSize: 11 }}>✓</span></strong><small style={{ display: "block", marginTop: 4, color: "#64748b", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{last?.body || "Start a conversation"}</small></span>
              <span style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:5,flex:"0 0 auto"}}><small style={{color:onlineSellerIds.includes(seller.id)?"#16a34a":"#94a3b8",fontWeight:850,fontSize:10}}>{onlineSellerIds.includes(seller.id)?"● Online":"○ Offline"}</small><span aria-hidden="true" style={{color:"#0866e8",fontSize:22}}>☏</span></span>
            </button>;
          })}</div> : <p style={{ color: "#64748b", textAlign: "center", padding: 20 }}>No verified sellers found.</p>}
        </section>
        <section style={{ background: "#fff", border: "1px solid #dce3ed", borderRadius: 18, overflow: "hidden", minHeight: 440, display: "flex", flexDirection: "column" }}>
          {activeId && activeSeller ? <>
            <header style={{ display: "flex", alignItems: "center", gap: 10, padding: 13, borderBottom: "1px solid #e7ebf1" }}>
              <span style={{ width: 42, height: 42, borderRadius: "50%", overflow: "hidden", background: "#eaf2ff", display: "grid", placeItems: "center", color: "#0866e8", fontWeight: 900 }}>{activeSeller.avatar_url ? <img src={activeSeller.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (activeSeller.display_name || "S").slice(0,1).toUpperCase()}</span>
              <div style={{ minWidth: 0, flex: 1 }}><strong>{activeSeller.display_name || "Verified Seller"} <span style={{ color: "#0866e8" }}>✓</span></strong><small style={{ display: "block", color: "#64748b", fontSize: 11 }}>Verified Seller</small></div>
              <button type="button" onClick={() => setVideoCallOpen(true)} style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "9px 12px", border: 0, borderRadius: 10, background: "#0866e8", color: "#fff", fontSize: 12, fontWeight: 850, whiteSpace: "nowrap", cursor: "pointer" }}>▣ Video Call</button>
              <button type="button" onClick={() => setActiveId(null)} style={{ border: 0, background: "#f1f5f9", borderRadius: 20, width: 34, height: 34, fontSize: 19 }}>×</button>
            </header>
            <div style={{ flex: 1, padding: 14, display: "flex", flexDirection: "column", gap: 10, overflowY: "auto", background: "#f8fafc" }}>
              {sharedPost && !shareSent && <div style={{ padding: 12, borderRadius: 12, border: "1px solid #bfdbfe", background: "#eff6ff" }}><small style={{ color: "#0866e8", fontWeight: 800 }}>SHARE FROM SOLE MARKET PH</small><strong style={{ display: "block", marginTop: 5 }}>{sharedPost.title}</strong><p style={{ margin: "4px 0", color: "#475569", fontSize: 12 }}>{sharedPost.body}</p><button type="button" onClick={() => void shareDiscussion()} style={{ border: 0, borderRadius: 9, background: "#0866e8", color: "#fff", padding: "9px 12px", fontWeight: 800 }}>Add to message</button></div>}
              {activeMessages.map(message => <div key={message.id} style={{ alignSelf: message.sender_id === userId ? "flex-end" : "flex-start", maxWidth: "85%", padding: "10px 12px", borderRadius: 14, background: message.sender_id === userId ? "#0866e8" : "#e8edf4", color: message.sender_id === userId ? "#fff" : "#111827" }}><p style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 14 }}>{message.body}</p><small style={{ display: "block", marginTop: 5, opacity: .75, textAlign: "right", fontSize: 10 }}>{new Date(message.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</small></div>)}
            </div>
            <form onSubmit={event => { event.preventDefault(); void sendMessage(); }} style={{ display: "flex", gap: 8, padding: 10, borderTop: "1px solid #e7ebf1" }}>
              <input value={draft} onChange={event => setDraft(event.target.value)} placeholder="Type a message..." maxLength={4000} style={{ minWidth: 0, flex: 1, padding: 12, border: "1px solid #d5dce7", borderRadius: 22, fontSize: 14 }} />
              <button type="submit" disabled={!draft.trim() || busy} style={{ width: 46, border: 0, borderRadius: "50%", background: "#0866e8", color: "#fff", fontSize: 20, opacity: !draft.trim() || busy ? .5 : 1 }}>➤</button>
            </form>
          </> : <div style={{ flex: 1, display: "grid", placeItems: "center", padding: 25, textAlign: "center", color: "#64748b" }}><div><div style={{ fontSize: 42, color: "#0866e8" }}>☏</div><strong style={{ display: "block", color: "#111827" }}>Your conversations</strong><p style={{ margin: "6px 0 0", fontSize: 13 }}>Select a verified seller to start chatting.</p></div></div>}
        </section>
      </div>
      {busy && <p role="status" style={{ color: "#64748b", fontSize: 12, textAlign: "center" }}>Connecting...</p>}
    </div>
    {activeId && userId && activePeerId && <WebRTCCallModal conversationId={activeId} userId={userId} peerId={activePeerId} peerName={activeSeller?.display_name || undefined} scope="bulk" open={videoCallOpen} onClose={() => setVideoCallOpen(false)} />}
  </main>;
}
