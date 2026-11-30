"use client";

import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type EditRequest = {
  id: string; seller_id: string; verification_id: string; reason: string;
  status: string; admin_note: string | null; created_at: string;
};

type RequestRow = {
  id: string; seller_id: string; seller_type: string; legal_name: string;
  phone: string; email: string; address: string; facebook_url: string | null;
  business_name: string | null; registration_type: string | null;
  id_document_path: string; business_document_path: string | null;
  status: string; rejection_reason: string | null; created_at: string;
  automatic_check_status: string; automatic_check_notes: string | null;
};

type EditDraft = {
  legal_name: string; phone: string; email: string; address: string;
  facebook_url: string; business_name: string; registration_type: string;
};

const inputStyle: CSSProperties = {
  width: "100%", boxSizing: "border-box", border: "1px solid #cbd5e1",
  borderRadius: 9, padding: "11px 12px", background: "#fff", color: "#111827"
};

async function sha256(file: File): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, "0")).join("");
}

export default function AdminVerifications() {
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [editRequests, setEditRequests] = useState<EditRequest[]>([]);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("Loading seller verifications...");
  const [busy, setBusy] = useState("");
  const [editing, setEditing] = useState<RequestRow | null>(null);
  const [draft, setDraft] = useState<EditDraft | null>(null);
  const [idReplacement, setIdReplacement] = useState<File | null>(null);
  const [businessReplacement, setBusinessReplacement] = useState<File | null>(null);

  async function load() {
    if (!supabase) { setMessage("Supabase unavailable."); return; }
    const { data, error } = await supabase.rpc("admin_list_seller_verifications");
    if (error) { setMessage("Unable to load seller verifications: " + error.message); return; }
    const list = (data || []) as RequestRow[];
    setRows(list);

    const { data: edits, error: editError } = await supabase
      .from("seller_verification_edit_requests")
      .select("id,seller_id,verification_id,reason,status,admin_note,created_at")
      .order("created_at", { ascending: false });
    if (editError) setMessage("Could not load edit requests: " + editError.message);
    else setEditRequests((edits || []) as EditRequest[]);

    const urls: Record<string, string> = {};
    await Promise.all(list.flatMap(v =>
      [v.id_document_path, v.business_document_path].filter(Boolean).map(async path => {
        const { data: signed } = await supabase!.storage
          .from("seller-verification-docs")
          .createSignedUrl(path as string, 300);
        if (signed?.signedUrl) urls[path as string] = signed.signedUrl;
      })
    ));
    setLinks(urls);
    if (!editError) setMessage("");
  }

  useEffect(() => { void load(); }, []);

  function beginEdit(v: RequestRow) {
    setEditing(v);
    setDraft({
      legal_name: v.legal_name || "", phone: v.phone || "", email: v.email || "",
      address: v.address || "", facebook_url: v.facebook_url || "",
      business_name: v.business_name || "", registration_type: v.registration_type || "DTI"
    });
    setIdReplacement(null);
    setBusinessReplacement(null);
  }

  async function reviewEditRequest(r: EditRequest, approve: boolean) {
    if (!supabase) return;
    const note = window.prompt(
      approve ? "Optional admin note before applying the requested correction:" : "Reason for rejecting this edit request:"
    );
    if (note === null) return;
    if (!approve && !note.trim()) { setMessage("Please enter a reason for rejection."); return; }
    setBusy(r.id);
    const { error } = await supabase.from("seller_verification_edit_requests").update({
      status: approve ? "approved" : "rejected",
      admin_note: note.trim() || null,
      reviewed_at: new Date().toISOString()
    }).eq("id", r.id);
    setBusy("");
    if (error) { setMessage("Unable to update request: " + error.message); return; }
    setMessage(approve
      ? "Edit request approved. Select Edit Record on the seller below to apply the correction."
      : "Edit request rejected.");
    await load();
    setMessage(approve ? "Edit request approved. Use Edit Record below to apply the correction." : "Edit request rejected.");
  }

  async function review(v: RequestRow, approve: boolean) {
    if (!supabase) return;
    const reason = approve ? null : window.prompt("Reason for rejection:");
    if (!approve && (reason === null || !reason.trim())) return;
    setBusy(v.id);
    const { error } = await supabase.rpc("admin_review_seller_verification", {
      p_verification_id: v.id, p_approve: approve, p_reason: reason
    });
    setBusy("");
    if (error) { setMessage(error.message); return; }
    setMessage(approve ? "Seller verified successfully." : "Verification rejected.");
    await load();
    setMessage(approve ? "Seller verified successfully." : "Verification rejected.");
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !editing || !draft) return;
    const current = editing;
    const currentDraft = draft;
    if (currentDraft.legal_name.trim().length < 5 || currentDraft.phone.trim().length < 7 || currentDraft.address.trim().length < 8) {
      setMessage("Please enter a complete legal name, phone number, and address.");
      return;
    }
    if (draft.facebook_url.trim() && !/^https?:\/\//i.test(draft.facebook_url.trim())) {
      setMessage("Facebook or Messenger link must begin with https://");
      return;
    }
    if (current.seller_type === "business" && (!currentDraft.business_name.trim() || !currentDraft.registration_type)) {
      setMessage("Business name and registration type are required.");
      return;
    }

    const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    for (const file of [idReplacement, businessReplacement].filter(Boolean) as File[]) {
      if (!allowed.includes(file.type) || file.size === 0 || file.size > 5 * 1024 * 1024) {
        setMessage("Replacement documents must be JPG, PNG, WEBP, or PDF and no larger than 5 MB.");
        return;
      }
    }

    setBusy("save-edit");
    setMessage("");
    const uploaded: string[] = [];
    try {
      let idPath = editing.id_document_path;
      let businessPath = editing.business_document_path;
      let idHash: string | undefined;
      let businessHash: string | undefined;

      const uploadReplacement = async (file: File, label: string) => {
        const extension = file.name.split(".").pop()?.toLowerCase() || "file";
        const path = current.seller_id + "/" + crypto.randomUUID() + "-admin-" + label + "." + extension;
        const { error } = await supabase!.storage.from("seller-verification-docs").upload(path, file, {
          upsert: false, contentType: file.type
        });
        if (error) throw error;
        uploaded.push(path);
        return path;
      };

      if (idReplacement) {
        idPath = await uploadReplacement(idReplacement, "id");
        idHash = await sha256(idReplacement);
      }
      if (businessReplacement) {
        businessPath = await uploadReplacement(businessReplacement, "business");
        businessHash = await sha256(businessReplacement);
      }

      const update: Record<string, unknown> = {
        legal_name: currentDraft.legal_name.trim(),
        phone: currentDraft.phone.trim(),
        email: currentDraft.email.trim(),
        address: currentDraft.address.trim(),
        facebook_url: currentDraft.facebook_url.trim() || null,
        business_name: current.seller_type === "business" ? currentDraft.business_name.trim() : null,
        registration_type: current.seller_type === "business" ? currentDraft.registration_type : null,
        id_document_path: idPath,
        business_document_path: businessPath,
        status: "pending",
        rejection_reason: null,
        automatic_check_status: "needs_review",
        automatic_check_notes: "An administrator updated this verification record. A new manual review is required.",
        reviewed_at: null,
        reviewed_by: null,
        updated_at: new Date().toISOString()
      };
      if (idHash) update.id_document_hash = idHash;
      if (businessHash !== undefined) update.business_document_hash = businessHash;

      const { error } = await supabase.from("seller_verifications").update(update).eq("id", current.id);
      if (error) throw error;

      await supabase.from("seller_verification_edit_requests").update({
        status: "completed",
        admin_note: "Administrator applied the requested correction.",
        reviewed_at: new Date().toISOString()
      }).eq("verification_id", current.id).eq("status", "approved");

      const oldFiles: string[] = [];
      if (idReplacement) oldFiles.push(current.id_document_path);
      if (businessReplacement && current.business_document_path) oldFiles.push(current.business_document_path);
      if (oldFiles.length) {
        await supabase.storage.from("seller-verification-docs").remove(oldFiles);
      }

      setEditing(null);
      setDraft(null);
      setIdReplacement(null);
      setBusinessReplacement(null);
      setMessage("Verification record updated. Its status was reset to Pending for a fresh review.");
      await load();
    } catch (error) {
      if (uploaded.length) await supabase.storage.from("seller-verification-docs").remove(uploaded);
      setMessage(error instanceof Error ? error.message : "Unable to save verification changes.");
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <header className="top">
        <Link className="brand" href="/admin">SOLE MARKET PH</Link>
        <nav><Link href="/admin">Admin Dashboard</Link></nav>
      </header>
      <main>
        <section className="panel" style={{ marginBottom: 20 }}>
          <h2>Seller Verification Edit Requests</h2>
          <p className="muted">Approve a correction request, then use Edit Record below to apply the change. The seller cannot alter a submitted record.</p>
          {editRequests.filter(r => r.status === "pending").length === 0
            ? <p>No pending edit requests.</p>
            : editRequests.filter(r => r.status === "pending").map(r => (
              <article key={r.id} className="card" style={{ marginBottom: 12 }}>
                <p><strong>Seller ID:</strong> {r.seller_id}</p>
                <p><strong>Submitted:</strong> {new Date(r.created_at).toLocaleString()}</p>
                <p><strong>Reason:</strong> {r.reason}</p>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button disabled={busy === r.id} onClick={() => reviewEditRequest(r, true)}>Approve Edit Request</button>
                  <button disabled={busy === r.id} onClick={() => reviewEditRequest(r, false)}>Reject Request</button>
                </div>
              </article>
            ))}
          {editRequests.filter(r => r.status !== "pending").map(r => (
            <p key={r.id} className="muted">{r.status.toUpperCase()} · {r.seller_id} · {r.reason}</p>
          ))}
        </section>

        <section className="panel">
          <h1>Seller Verification Requests</h1>
          <p className="muted">Private document links expire after five minutes. Editing a record resets it to Pending.</p>
          {message && <p className="notice" role="status">{message}</p>}
          {rows.length === 0 && !message && <p>No verification requests yet.</p>}
          {rows.map(v => (
            <article key={v.id} className="card" style={{ marginBottom: 16 }}>
              <h2>{v.legal_name} · {v.seller_type === "personal" ? "Personal Seller" : "Business/Page Seller"}</h2>
              <p>Email: {v.email}</p>
              <p>Mobile: {v.phone}</p>
              <p>Address: {v.address}</p>
              <p>Facebook: {v.facebook_url || "—"}</p>
              {v.seller_type === "business" && <p>Business: {v.business_name} · {v.registration_type}</p>}
              <p><a href={links[v.id_document_path]} target="_blank" rel="noreferrer">View Government ID</a></p>
              {v.business_document_path && <p><a href={links[v.business_document_path]} target="_blank" rel="noreferrer">View Business Registration</a></p>}
              <p>Status: <strong>{v.status}</strong></p>
              <p>Automatic checks: <strong>{(v.automatic_check_status || "needs_review").toUpperCase()}</strong></p>
              <p>{v.automatic_check_notes || "No automatic check notes."}</p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" onClick={() => beginEdit(v)}>Edit Record</button>
                {v.status === "pending" && <>
                  <button type="button" disabled={busy === v.id} onClick={() => review(v, true)}>Approve</button>
                  <button type="button" disabled={busy === v.id} onClick={() => review(v, false)}>Reject</button>
                </>}
              </div>
              {editing?.id === v.id && draft && (
                <form onSubmit={saveEdit} style={{ marginTop: 18, padding: 16, border: "1px solid #cbd5e1", borderRadius: 12, display: "grid", gap: 12 }}>
                  <h3 style={{ margin: 0 }}>Edit Seller Verification</h3>
                  <label>Legal name<input style={inputStyle} required minLength={5} value={draft.legal_name} onChange={e => setDraft({ ...draft, legal_name: e.target.value })} /></label>
                  <label>Phone<input style={inputStyle} required value={draft.phone} onChange={e => setDraft({ ...draft, phone: e.target.value })} /></label>
                  <label>Account email<input style={inputStyle} type="email" required value={draft.email} onChange={e => setDraft({ ...draft, email: e.target.value })} /></label>
                  <label>Address<textarea style={inputStyle} required minLength={8} rows={3} value={draft.address} onChange={e => setDraft({ ...draft, address: e.target.value })} /></label>
                  <label>Facebook / Messenger link<input style={inputStyle} value={draft.facebook_url} onChange={e => setDraft({ ...draft, facebook_url: e.target.value })} /></label>
                  {v.seller_type === "business" && <>
                    <label>Business name<input style={inputStyle} required value={draft.business_name} onChange={e => setDraft({ ...draft, business_name: e.target.value })} /></label>
                    <label>Registration type<select style={inputStyle} value={draft.registration_type} onChange={e => setDraft({ ...draft, registration_type: e.target.value })}><option>DTI</option><option>SEC</option><option>CDA</option><option>OTHER</option></select></label>
                  </>}
                  <label>Replace Government ID (optional)<input style={inputStyle} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setIdReplacement(e.target.files?.[0] || null)} /></label>
                  {v.seller_type === "business" && <label>Replace Business Registration (optional)<input style={inputStyle} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setBusinessReplacement(e.target.files?.[0] || null)} /></label>}
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button type="submit" disabled={busy === "save-edit"}>{busy === "save-edit" ? "Saving..." : "Save Changes & Reset to Pending"}</button>
                    <button type="button" disabled={busy === "save-edit"} onClick={() => { setEditing(null); setDraft(null); }}>Cancel</button>
                  </div>
                </form>
              )}
            </article>
          ))}
        </section>
      </main>
    </>
  );
}
