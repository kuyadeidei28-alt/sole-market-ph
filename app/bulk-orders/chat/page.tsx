"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type Seller = { id: string; display_name: string | null; avatar_url: string | null };
type Conversation = { id: string; participant_one: string; participant_two: string; updated_at: string };
type Message = { id: string; conversation_id: string; sender_id: string; recipient_id: string; body: string; created_at: string; read_at: string | null };

export default function BulkOrdersChatPage() {
  const [userId,setUserId]=useState<string|null>(null);
  const [conversations,setConversations]=useState<Conversation[]>([]);
  const [sellers,setSellers]=useState<Seller[]>([]);
  const [profiles,setProfiles]=useState<Record<string,Seller>>({});
  const [messages,setMessages]=useState<Message[]>([]);
  const [activeId,setActiveId]=useState<string|null>(null);
  const [search,setSearch]=useState("");
  const [draft,setDraft]=useState("");
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [sending,setSending]=useState(false);

  const load = useCallback(async () => {
    if (!supabase) { setError("Chat is unavailable right now."); setLoading(false); return; }
    const {data:auth}=await supabase.auth.getUser();
    const user=auth.user;
    if(!user){window.location.href="/login?next=/bulk-orders/chat";return;}
    setUserId(user.id);
    const {data:application}=await supabase.from("bulk_supplier_applications").select("applicant_id").eq("status","approved");
    const approvedIds=(application||[]).map((x:{applicant_id:string})=>x.applicant_id);
    const {data:verified}=await supabase.from("seller_verifications").select("seller_id").eq("status","verified").in("seller_id",approvedIds.length?approvedIds:[user.id]);
    const allowed=new Set((verified||[]).map((x:{seller_id:string})=>x.seller_id));
    const eligible=approvedIds.filter(id=>allowed.has(id));
    const {data:people}=await supabase.from("profiles").select("id,display_name,avatar_url").in("id",eligible.length?eligible:[user.id]);
    const peopleRows=(people||[]) as Seller[];
    setSellers(peopleRows.filter(p=>p.id!==user.id));
    setProfiles(Object.fromEntries(peopleRows.map(p=>[p.id,p])));
    const {data:chats,error:chatError}=await supabase.from("bulk_chat_conversations").select("*").or("participant_one.eq."+user.id+",participant_two.eq."+user.id).order("updated_at",{ascending:false});
    if(chatError){setError(chatError.message);setLoading(false);return;}
    setConversations((chats||[]) as Conversation[]);
    setLoading(false);
  },[]);

  const loadMessages = useCallback(async (conversationId:string) => {
    if(!supabase||!userId)return;
    const {data,error:messageError}=await supabase.from("bulk_chat_messages").select("*").eq("conversation_id",conversationId).order("created_at",{ascending:true});
    if(messageError){setError(messageError.message);return;}
    const rows=(data||[]) as Message[];
    setMessages(rows);
    const unread=rows.filter(m=>m.recipient_id===userId&&!m.read_at).map(m=>m.id);
    if(unread.length) await supabase.from("bulk_chat_messages").update({read_at:new Date().toISOString()}).in("id",unread);
  },[userId]);

  useEffect(()=>{void load();},[load]);
  useEffect(()=>{
    if(!supabase||!userId)return;
    const channel=supabase.channel("bulk-chat-inbox-"+userId)
      .on("postgres_changes",{event:"*",schema:"public",table:"bulk_chat_messages",filter:"recipient_id=eq."+userId},()=>{void load();if(activeId)void loadMessages(activeId);})
      .subscribe();
    return ()=>{void supabase.removeChannel(channel);};
  },[userId,activeId,load,loadMessages]);
  useEffect(()=>{if(activeId)void loadMessages(activeId);},[activeId,loadMessages]);

  const activeConversation=conversations.find(c=>c.id===activeId)||null;
  const otherId=activeConversation?(activeConversation.participant_one===userId?activeConversation.participant_two:activeConversation.participant_one):null;
  const activeSeller=otherId?profiles[otherId]:null;
  const filteredSellers=sellers.filter(s=>(s.display_name||"Seller").toLowerCase().includes(search.trim().toLowerCase()));
  const unreadCount=messages.filter(m=>m.recipient_id===userId&&!m.read_at).length;

  async function openSeller(seller:Seller){
    if(!supabase||!userId)return;
    const sorted=[userId,seller.id].sort();
    const {data:existing}=await supabase.from("bulk_chat_conversations").select("*").eq("participant_one",sorted[0]).eq("participant_two",sorted[1]).maybeSingle();
    let conversation=existing as Conversation|null;
    if(!conversation){
      const {data:created,error:createError}=await supabase.from("bulk_chat_conversations").insert({participant_one:sorted[0],participant_two:sorted[1]}).select("*").single();
      if(createError){setError(createError.message);return;}
      conversation=created as Conversation;
    }
    setConversations(current=>[conversation!,...current.filter(c=>c.id!==conversation!.id)]);
    setActiveId(conversation.id);
    setSearch("");
  }

  async function sendMessage(){
    const body=draft.trim();
    if(!supabase||!userId||!activeConversation||!otherId||!body||sending)return;
    setSending(true);setError("");
    const {data,error:sendError}=await supabase.from("bulk_chat_messages").insert({conversation_id:activeConversation.id,sender_id:userId,recipient_id:otherId,body}).select("*").single();
    if(sendError)setError(sendError.message);
    else {setMessages(current=>[...current,data as Message]);setDraft("");await supabase.from("bulk_chat_conversations").update({updated_at:new Date().toISOString()}).eq("id",activeConversation.id);}
    setSending(false);
  }

  const unreadByConversation=useMemo(()=>messages.reduce((count,m)=>count+(m.recipient_id===userId&&!m.read_at?1:0),0),[messages,userId]);

  return <main className="bulk-chat-page">
    <header className="bulk-chat-header"><Link href="/bulk-orders">← Bulk Orders</Link><strong>Chat Box <span>SELLER NETWORK</span></strong><span className="bulk-chat-lock">🔒 Sellers only</span></header>
    <section className="bulk-chat-shell">
      <aside className="bulk-chat-sidebar">
        <div className="bulk-chat-title"><div><small>WHOLESALE COMMUNITY</small><h1>Seller Chat</h1></div><span className="bulk-chat-count">{unreadCount}</span></div>
        <input className="bulk-chat-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search sellers or conversations…" />
        {search.trim()&&<div className="bulk-chat-results"><b>Verified suppliers</b>{filteredSellers.map(s=><button key={s.id} onClick={()=>void openSeller(s)}><span className="bulk-chat-avatar">{s.avatar_url?<img src={s.avatar_url} alt=""/>:(s.display_name||"S").slice(0,1).toUpperCase()}</span><span>{s.display_name||"Seller"}<small>Verified supplier</small></span></button>)}</div>}
        <div className="bulk-chat-list">{conversations.map(c=>{const id=c.participant_one===userId?c.participant_two:c.participant_one;const seller=profiles[id];const last=messages.filter(m=>m.conversation_id===c.id).slice(-1)[0];return <button key={c.id} className={activeId===c.id?"active":""} onClick={()=>setActiveId(c.id)}><span className="bulk-chat-avatar">{seller?.avatar_url?<img src={seller.avatar_url} alt=""/>:(seller?.display_name||"S").slice(0,1).toUpperCase()}</span><span className="bulk-chat-preview"><b>{seller?.display_name||"Seller"}</b><small>{last?.body||"Start a conversation"}</small></span></button>})}{!conversations.length&&!search&&<p className="bulk-chat-empty">No conversations yet. Search a verified supplier above to start chatting.</p>}</div>
      </aside>
      <section className="bulk-chat-thread">
        {activeConversation?<><div className="bulk-chat-thread-head"><span className="bulk-chat-avatar">{activeSeller?.avatar_url?<img src={activeSeller.avatar_url} alt=""/>:(activeSeller?.display_name||"S").slice(0,1).toUpperCase()}</span><div><b>{activeSeller?.display_name||"Seller"}</b><small>Verified supplier</small></div></div><div className="bulk-chat-messages">{messages.filter(m=>m.conversation_id===activeConversation.id).map(m=><div key={m.id} className={"bulk-chat-bubble "+(m.sender_id===userId?"mine":"")}>{m.body}<small>{new Date(m.created_at).toLocaleString()}</small></div>)}</div><form className="bulk-chat-composer" onSubmit={e=>{e.preventDefault();void sendMessage();}}><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Type a message…" maxLength={4000}/><button disabled={!draft.trim()||sending}>{sending?"…":"Send"}</button></form></>:<div className="bulk-chat-welcome"><div>✉</div><h2>Your seller conversations</h2><p>Search for an approved, verified supplier to start a private conversation.</p></div>}
      </section>
    </section>
    {loading&&<div className="bulk-chat-loading">Loading seller chat…</div>}
    {error&&<div className="bulk-chat-error" role="alert">{error}<button onClick={()=>setError("")}>×</button></div>}
  </main>;
}
