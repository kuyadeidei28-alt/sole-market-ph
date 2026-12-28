"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Metrics = {
  members: number | null;
  productsPending: number | null;
  verificationsPending: number | null;
  paymentsPending: number | null;
  suppliersPending: number | null;
  featuredPagesPending: number | null;
  generatedAt: string;
};
type ChatMessage = { role: "user" | "assistant"; content: string };

const initialMessage: ChatMessage = {
  role: "assistant",
  content: "Kumusta, Boss! Ako si SOLE AI. Kaya kong tumulong mag-analyze ng marketplace numbers, magbuo ng reports, at magmungkahi ng next steps. Read-only muna ang access ko—ikaw pa rin ang mag-aapprove at magpapatupad ng anumang pagbabago.",
};

function displayMetric(value: number | null | undefined) {
  return value === null || value === undefined ? "—" : value.toLocaleString("en-PH");
}

export default function SoleAiAdminPage() {
  const router = useRouter();
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([initialMessage]);
  const [question, setQuestion] = useState("");
  const [loadingMetrics, setLoadingMetrics] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const transcriptRef = useRef<HTMLDivElement>(null);

  const loadMetrics = useCallback(async () => {
    if (!supabase) { setError("Supabase connection is unavailable."); setLoadingMetrics(false); return; }
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !sessionData.session?.user) { router.replace("/login"); return; }
    const { data: isAdmin, error: adminError } = await supabase.rpc("is_sole_market_admin_identity");
    if (adminError || isAdmin !== true) { router.replace("/dashboard"); return; }
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel !== "aal2") { router.replace("/admin/security"); return; }

    const { data, error: responseError } = await supabase.functions.invoke("__not_used__");
    void data;
    void responseError;
    const { data: currentSession } = await supabase.auth.getSession();
    const token = currentSession.session?.access_token;
    if (!token) { router.replace("/login"); return; }
    const response = await fetch("/api/admin/ai", {
      headers: { Authorization: "Bearer " + token },
      cache: "no-store",
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof payload.error === "string" ? payload.error : "Unable to load admin metrics.");
    setMetrics(payload.metrics as Metrics);
    setError("");
  }, [router]);

  useEffect(() => {
    let active = true;
    void loadMetrics().catch((reason) => {
      if (active) setError(reason instanceof Error ? reason.message : "Unable to load admin metrics.");
    }).finally(() => { if (active) setLoadingMetrics(false); });
    return () => { active = false; };
  }, [loadMetrics]);

  useEffect(() => {
    if (transcriptRef.current) transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
  }, [messages, sending]);

  async function sendMessage(event?: FormEvent) {
    event?.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || sending) return;
    setQuestion("");
    setError("");
    const nextMessages = [...messages, { role: "user" as const, content: trimmed }];
    setMessages(nextMessages);
    setSending(true);
    try {
      const { data: sessionData } = await supabase!.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) { router.replace("/login"); return; }
      const response = await fetch("/api/admin/ai", {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed, history: nextMessages.slice(-10, -1) }),
        cache: "no-store",
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof payload.error === "string" ? payload.error : "AI request failed.");
      setMetrics(payload.metrics as Metrics);
      setMessages((current) => [...current, { role: "assistant", content: payload.answer as string }]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to send your message.");
    } finally {
      setSending(false);
    }
  }

  const cards = [
    { label: "TOTAL MEMBERS", value: metrics?.members, icon: "◎", note: "Registered profiles" },
    { label: "PENDING PRODUCTS", value: metrics?.productsPending, icon: "▣", note: "Awaiting listing review" },
    { label: "SELLER VERIFICATIONS", value: metrics?.verificationsPending, icon: "✓", note: "Awaiting review" },
    { label: "PENDING PAYMENTS", value: metrics?.paymentsPending, icon: "₱", note: "Subscription payments" },
    { label: "SUPPLIER APPLICATIONS", value: metrics?.suppliersPending, icon: "▤", note: "Awaiting review" },
    { label: "PAGE AUTHORIZATIONS", value: metrics?.featuredPagesPending, icon: "◉", note: "Awaiting owner consent" },
  ];

  return (
    <div className="sole-ai-page">
      <header className="sole-ai-header">
        <div>
          <div className="sole-ai-kicker">SOLE MARKET PH · AI ADMIN EMPLOYEE</div>
          <h1>SOLE AI Assistant</h1>
          <p>Your read-only business intelligence assistant for marketplace operations.</p>
        </div>
        <div className="sole-ai-header-actions">
          <span className="sole-ai-access"><i /> READ-ONLY ACCESS</span>
          <Link href="/admin">← Admin Dashboard</Link>
        </div>
      </header>

      <section className="sole-ai-intro">
        <div className="sole-ai-orb"><span>AI</span></div>
        <div>
          <span className="sole-ai-intro-label">YOUR ADMIN INTELLIGENCE ASSISTANT</span>
          <h2>Good decisions start with clear information.</h2>
          <p>Ask about marketplace activity, pending queues, business trends, and operational priorities. Sensitive actions remain under your control.</p>
        </div>
      </section>

      <section className="sole-ai-metrics-section">
        <div className="sole-ai-section-heading">
          <div><h2>Live admin snapshot</h2><p>Counts read from your existing Supabase tables. No records are changed.</p></div>
          <button type="button" onClick={() => { setLoadingMetrics(true); void loadMetrics().catch((reason) => setError(reason instanceof Error ? reason.message : "Refresh failed.")).finally(() => setLoadingMetrics(false)); }} disabled={loadingMetrics}>↻ Refresh</button>
        </div>
        <div className="sole-ai-metric-grid">
          {cards.map((card) => (
            <article className="sole-ai-metric-card" key={card.label}>
              <span className="sole-ai-metric-icon">{card.icon}</span>
              <span className="sole-ai-metric-label">{card.label}</span>
              <strong>{loadingMetrics ? "…" : displayMetric(card.value)}</strong>
              <small>{card.note}</small>
            </article>
          ))}
        </div>
        <p className="sole-ai-updated">{metrics?.generatedAt ? "Last updated " + new Date(metrics.generatedAt).toLocaleString("en-PH") : "Waiting for secure metrics"} · Unavailable counts appear as —</p>
      </section>

      <section className="sole-ai-chat-card">
        <div className="sole-ai-chat-heading">
          <div className="sole-ai-avatar">SM</div>
          <div><h2>Chat with SOLE AI</h2><p><i /> Private admin session · No actions enabled</p></div>
          <span className="sole-ai-chat-mode">ANALYZE</span>
        </div>
        <div className="sole-ai-transcript" ref={transcriptRef} aria-live="polite">
          {messages.map((message, index) => (
            <div className={"sole-ai-message " + (message.role === "user" ? "user" : "assistant")} key={index}>
              {message.role === "assistant" && <span className="sole-ai-message-mark">SM</span>}
              <div className="sole-ai-message-content">{message.content}</div>
            </div>
          ))}
          {sending && <div className="sole-ai-message assistant"><span className="sole-ai-message-mark">SM</span><div className="sole-ai-message-content sole-ai-typing">SOLE AI is thinking…</div></div>}
        </div>
        {error && <div className="sole-ai-error" role="alert">{error}</div>}
        <form className="sole-ai-composer" onSubmit={sendMessage}>
          <textarea value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask SOLE AI about your marketplace…" rows={2} maxLength={2000} disabled={sending} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendMessage(); } }} />
          <button type="submit" disabled={sending || !question.trim()} aria-label="Send message">{sending ? "…" : "➤"}</button>
        </form>
        <div className="sole-ai-disclaimer">AI responses may be inaccurate. Verify important figures in the admin dashboard. This first release is read-only.</div>
      </section>

      <section className="sole-ai-prompts">
        <h2>Try asking</h2>
        <div>
          {[
            "Give me a quick overview of SOLE MARKET PH today.",
            "Which admin queues need attention first?",
            "Create a short daily operations report from the available numbers.",
          ].map((prompt) => <button type="button" key={prompt} onClick={() => setQuestion(prompt)}>{prompt} <span>↗</span></button>)}
        </div>
      </section>

      <style jsx>{`
        .sole-ai-page{max-width:1180px;margin:0 auto;color:#172033;font-family:Arial,Helvetica,sans-serif}
        .sole-ai-header{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:22px}
        .sole-ai-kicker{color:#075ce5;font-size:10px;font-weight:900;letter-spacing:1.7px}
        .sole-ai-header h1{margin:8px 0 6px;font-size:30px;letter-spacing:-1px}
        .sole-ai-header p{margin:0;color:#718096;font-size:13px}
        .sole-ai-header-actions{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
        .sole-ai-header-actions a{font-size:12px;font-weight:800;color:#075ce5;text-decoration:none}
        .sole-ai-access{display:inline-flex;align-items:center;gap:7px;padding:8px 11px;border:1px solid #bcebd4;border-radius:30px;background:#effbf5;color:#16865a;font-size:9px;font-weight:900;letter-spacing:.7px}
        .sole-ai-access i,.sole-ai-chat-heading p i{width:7px;height:7px;border-radius:50%;background:#20b978;display:inline-block}
        .sole-ai-intro{display:flex;align-items:center;gap:22px;padding:24px 26px;border-radius:18px;background:linear-gradient(120deg,#101b2e,#162e50 68%,#075ce5);color:#fff;margin-bottom:20px;overflow:hidden}
        .sole-ai-orb{width:76px;height:76px;flex:0 0 76px;display:grid;place-items:center;border-radius:24px;background:linear-gradient(145deg,#1682ff,#0752c9);box-shadow:0 10px 35px #0068df66;border:1px solid #70b4ff66}
        .sole-ai-orb span{font-size:25px;font-weight:950;letter-spacing:-1px}
        .sole-ai-intro-label{font-size:9px;font-weight:900;letter-spacing:1.5px;color:#8dc4ff}
        .sole-ai-intro h2{margin:6px 0;font-size:21px;letter-spacing:-.4px;color:#fff}
        .sole-ai-intro p{max-width:720px;margin:0;color:#c8d7eb;font-size:12px;line-height:1.6}
        .sole-ai-metrics-section{margin-bottom:20px}
        .sole-ai-section-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}
        .sole-ai-section-heading h2,.sole-ai-prompts h2{margin:0 0 4px;font-size:17px;letter-spacing:-.3px}
        .sole-ai-section-heading p{margin:0;color:#7b8798;font-size:11px}
        .sole-ai-section-heading button{background:#fff;border:1px solid #dbe4ef;color:#175fb6;padding:9px 12px;border-radius:9px;font-size:11px;font-weight:800}
        .sole-ai-metric-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:11px}
        .sole-ai-metric-card{display:grid;grid-template-columns:34px 1fr;column-gap:10px;align-items:center;min-width:0;padding:15px;background:#fff;border:1px solid #e2e8f0;border-radius:13px;box-shadow:0 4px 15px #14285008}
        .sole-ai-metric-icon{grid-row:span 3;width:34px;height:34px;display:grid;place-items:center;border-radius:10px;background:#edf5ff;color:#075ce5;font-size:17px;font-weight:900}
        .sole-ai-metric-label{font-size:9px;font-weight:900;letter-spacing:.6px;color:#718096}
        .sole-ai-metric-card strong{font-size:24px;line-height:1.15;letter-spacing:-.5px}
        .sole-ai-metric-card small{font-size:10px;color:#8a96a7}
        .sole-ai-updated{margin:8px 2px 0;text-align:right;color:#8a96a7;font-size:10px}
        .sole-ai-chat-card{overflow:hidden;background:#fff;border:1px solid #e1e8f1;border-radius:17px;box-shadow:0 8px 30px #14233b0a}
        .sole-ai-chat-heading{display:flex;align-items:center;gap:12px;padding:16px 18px;border-bottom:1px solid #edf1f6}
        .sole-ai-avatar,.sole-ai-message-mark{display:grid;place-items:center;flex:0 0 38px;width:38px;height:38px;border-radius:12px;background:#101b2e;color:#60a5fa;font-size:13px;font-weight:950}
        .sole-ai-chat-heading h2{margin:0 0 4px;font-size:14px}.sole-ai-chat-heading p{display:flex;align-items:center;gap:6px;margin:0;color:#7b8798;font-size:10px}
        .sole-ai-chat-mode{margin-left:auto;padding:6px 9px;border-radius:7px;background:#eef5ff;color:#075ce5;font-size:9px;font-weight:900;letter-spacing:.8px}
        .sole-ai-transcript{display:flex;flex-direction:column;gap:14px;max-height:440px;min-height:240px;overflow-y:auto;padding:20px;background:#f8fafd}
        .sole-ai-message{display:flex;align-items:flex-start;gap:9px;max-width:88%}.sole-ai-message.user{align-self:flex-end;justify-content:flex-end}
        .sole-ai-message-content{white-space:pre-wrap;overflow-wrap:anywhere;padding:12px 14px;border-radius:13px;background:#fff;border:1px solid #e5eaf2;color:#263449;font-size:12px;line-height:1.65}
        .sole-ai-message.user .sole-ai-message-content{background:#075ce5;border-color:#075ce5;color:#fff;border-bottom-right-radius:4px}
        .sole-ai-message.assistant .sole-ai-message-content{border-bottom-left-radius:4px}
        .sole-ai-message-mark{width:28px;height:28px;flex-basis:28px;border-radius:9px;font-size:9px}
        .sole-ai-typing{color:#6c7b90;font-style:italic}
        .sole-ai-error{margin:12px 18px 0;padding:10px 12px;border-radius:9px;background:#fff4f2;border:1px solid #ffd7d1;color:#a33b2c;font-size:11px;line-height:1.5}
        .sole-ai-composer{display:flex;align-items:flex-end;gap:10px;padding:14px 16px;border-top:1px solid #edf1f6}
        .sole-ai-composer textarea{flex:1;resize:vertical;min-height:48px;max-height:140px;border:1px solid #dce4ef;border-radius:11px;padding:12px;background:#fff;color:#172033;font-size:12px;line-height:1.5;outline:none}
        .sole-ai-composer textarea:focus{border-color:#6aa5ff;box-shadow:0 0 0 3px #dbeafe}
        .sole-ai-composer button{width:46px;height:46px;flex:0 0 46px;border-radius:11px;background:#075ce5;color:#fff;font-size:19px;font-weight:900}
        .sole-ai-composer button:disabled{opacity:.5;cursor:not-allowed}
        .sole-ai-disclaimer{padding:0 18px 15px;color:#8a96a7;font-size:10px;line-height:1.5}
        .sole-ai-prompts{margin-top:19px}.sole-ai-prompts>div{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;margin-top:10px}
        .sole-ai-prompts button{display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;padding:12px;border:1px solid #e1e8f1;border-radius:11px;background:#fff;color:#53647c;font-size:10px;font-weight:700;line-height:1.45}
        .sole-ai-prompts button span{color:#075ce5;font-size:15px}
        @media(max-width:760px){.sole-ai-header h1{font-size:25px}.sole-ai-intro{align-items:flex-start;padding:19px;gap:14px}.sole-ai-orb{width:54px;height:54px;flex-basis:54px;border-radius:17px}.sole-ai-orb span{font-size:20px}.sole-ai-intro h2{font-size:17px}.sole-ai-metric-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sole-ai-metric-card{padding:12px;grid-template-columns:30px 1fr;column-gap:8px}.sole-ai-metric-icon{width:30px;height:30px}.sole-ai-metric-card strong{font-size:21px}.sole-ai-prompts>div{grid-template-columns:1fr}.sole-ai-transcript{min-height:220px;padding:14px}.sole-ai-message{max-width:96%}}
        @media(max-width:390px){.sole-ai-metric-label{font-size:8px}.sole-ai-intro{gap:10px}.sole-ai-intro p{font-size:11px}}
      `}</style>
    </div>
  );
}
