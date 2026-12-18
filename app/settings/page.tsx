"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { fetchPHCityMunicipalities, normalizeLocationName, type PHCityMunicipality } from "@/lib/philippine-locations";

export default function SellerSettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [location, setLocation] = useState("");
  const [locationOptions, setLocationOptions] = useState<PHCityMunicipality[]>([]);
  const [selectedProvince, setSelectedProvince] = useState("");
  const [selectedCity, setSelectedCity] = useState("");
  const [locationLoadError, setLocationLoadError] = useState("");
  const [bio, setBio] = useState("");
  const [messengerUrl, setMessengerUrl] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactHotline, setContactHotline] = useState("");
  const [contactInstagram, setContactInstagram] = useState("");
  const [contactViber, setContactViber] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [videoCallOpen, setVideoCallOpen] = useState(false);
  const [vouchVerificationOpen, setVouchVerificationOpen] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarMessage, setAvatarMessage] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deletionMessage, setDeletionMessage] = useState("");
  const [deletionBusy, setDeletionBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void fetchPHCityMunicipalities()
      .then(rows => { if (alive) setLocationOptions(rows); })
      .catch(error => {
        if (alive) setLocationLoadError(error instanceof Error ? error.message : "Unable to load official location choices.");
      });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!locationOptions.length || !location.trim() || selectedProvince || selectedCity) return;
    const parts = location.split(",").map(part => part.trim()).filter(Boolean);
    const oldCity = parts.length > 1 ? parts[parts.length - 2] : parts[0];
    const oldProvince = parts.length > 1 ? parts[parts.length - 1] : "";
    const match = locationOptions.find(item =>
      normalizeLocationName(item.name) === normalizeLocationName(oldCity) &&
      (!oldProvince || normalizeLocationName(item.province) === normalizeLocationName(oldProvince))
    );
    if (match) {
      setSelectedProvince(match.province);
      setSelectedCity(match.name);
    }
  }, [locationOptions, location, selectedProvince, selectedCity]);

  const locationProvinceOptions = Array.from(new Set(locationOptions.map(item => item.province))).sort((a, b) => a.localeCompare(b));
  const locationCityOptions = locationOptions
    .filter(item => item.province === selectedProvince)
    .map(item => item.name)
    .sort((a, b) => a.localeCompare(b));

  useEffect(() => {
    let alive = true;
    async function load() {
      if (!supabase) { setError("Supabase connection unavailable."); setLoading(false); return; }
      const { data: auth, error: authError } = await supabase.auth.getSession();
      if (authError || !auth.session?.user) { router.replace("/login"); return; }
      const { data, error: profileError } = await supabase
        .from("profiles")
        .select("display_name,location,bio,messenger_url,avatar_url,video_call_open,vouch_verification_open,contact_phone,contact_email,contact_hotline,contact_instagram_url,contact_viber_url")
        .eq("id", auth.session?.user.id)
        .maybeSingle();
      if (!alive) return;
      if (profileError) setError(profileError.message);
      if (data) {
        setDisplayName(data.display_name || "");
        setLocation(data.location || "");
        setBio(data.bio || "");
        setMessengerUrl(data.messenger_url || "");
        setContactPhone(data.contact_phone || "");
        setContactEmail(data.contact_email || "");
        setContactHotline(data.contact_hotline || "");
        setContactInstagram(data.contact_instagram_url || "");
        setContactViber(data.contact_viber_url || "");
        setAvatarUrl(data.avatar_url || "");
        setVideoCallOpen(data.video_call_open === true);
        setVouchVerificationOpen(data.vouch_verification_open === true);
      }
      setLoading(false);
    }
    void load();
    return () => { alive = false; };
  }, [router]);

  async function uploadAvatar(file: File) {
    if (!supabase) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WEBP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Profile photo must be 5 MB or smaller.");
      return;
    }
    setAvatarBusy(true); setError(""); setAvatarMessage("");
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) { router.replace("/login"); return; }
      const bitmap = await createImageBitmap(file);
      const side = Math.min(bitmap.width, bitmap.height);
      const sx = Math.floor((bitmap.width - side) / 2);
      const sy = Math.floor((bitmap.height - side) / 2);
      const canvas = document.createElement("canvas");
      canvas.width = 512; canvas.height = 512;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Could not process this image.");
      context.drawImage(bitmap, sx, sy, side, side, 0, 0, 512, 512);
      bitmap.close();
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("Could not process this image.")), "image/webp", 0.88));
      const path = `${auth.user.id}/avatar.webp`;
      const { error: uploadError } = await supabase.storage.from("seller-avatars").upload(path, blob, { contentType: "image/webp", upsert: true, cacheControl: "3600" });
      if (uploadError) throw uploadError;
      const { data: publicData } = supabase.storage.from("seller-avatars").getPublicUrl(path);
      const nextUrl = publicData.publicUrl;
      const { error: profileError } = await supabase.from("profiles").update({ avatar_url: nextUrl }).eq("id", auth.user.id);
      if (profileError) throw profileError;
      setAvatarUrl(nextUrl);
      setAvatarMessage("Profile photo updated successfully.");
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Unable to upload profile photo. Please try again.");
    } finally {
      setAvatarBusy(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const { data: auth } = await supabase.auth.getSession();
    if (!auth.session?.user) { router.replace("/login"); return; }
    if (!messengerUrl.trim()) { setError("Please enter your primary Messenger link."); return; }
    if (messengerUrl.trim()) {
      try {
        const url = new URL(messengerUrl.trim());
        if (!["http:", "https:"].includes(url.protocol)) throw new Error();
      } catch {
        setError("Enter a valid Messenger URL beginning with https://");
        return;
      }
    }
    const optionalContactUrls = [contactInstagram, contactViber].map(value => value.trim()).filter(Boolean);
    for (const value of optionalContactUrls) {
      try { const url = new URL(value); if (!["http:", "https:"].includes(url.protocol)) throw new Error(); }
      catch { setError("Instagram and Viber links must be valid https:// URLs."); return; }
    }
    const validPhone = (value: string) => !value.trim() || /^\+?[0-9][0-9\s().-]{6,24}$/.test(value.trim());
    if (!contactPhone.trim()) { setError("Please enter your primary contact number."); return; }
    if (!validPhone(contactPhone) || !validPhone(contactHotline)) { setError("Enter a valid cellphone number or hotline number."); return; }
    if (contactEmail.trim() && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(contactEmail.trim())) { setError("Enter a valid email address or leave it blank."); return; }
    if ((selectedProvince && !selectedCity) || (!selectedProvince && selectedCity)) {
      setError("Please select both Province and City / Municipality, or leave the location unchanged.");
      return;
    }
    const canonicalLocation = selectedProvince && selectedCity
      ? `${selectedCity}, ${selectedProvince}`
      : location.trim();
    setSaving(true); setError(""); setMessage("");
    const { error: saveError } = await supabase.from("profiles").upsert({
      id: auth.session?.user.id,
      display_name: displayName.trim() || null,
      location: canonicalLocation || null,
      bio: bio.trim() || null,
      messenger_url: messengerUrl.trim() || null,
      contact_phone: contactPhone.trim() || null,
      contact_email: contactEmail.trim() || null,
      contact_hotline: contactHotline.trim() || null,
      contact_instagram_url: contactInstagram.trim() || null,
            contact_viber_url: contactViber.trim() || null,

            avatar_url: avatarUrl || null,
      video_call_open: videoCallOpen,
      vouch_verification_open: vouchVerificationOpen
    }, { onConflict: "id" });
    if (saveError) setError(saveError.message);
    else { setLocation(canonicalLocation); setMessage("Seller profile saved successfully. Your marketplace location is now standardized."); }
    setSaving(false);
  }

  async function requestAccountDeletion() {
    if (!supabase || deletionBusy) return;
    const confirmed = window.confirm("Submit an account deletion request? Our team will review it and delete your account and eligible associated data. Some records may be retained where legally required.");
    if (!confirmed) return;
    setDeletionBusy(true); setDeletionMessage(""); setError("");
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { router.replace("/login"); setDeletionBusy(false); return; }
    const { error: requestError } = await supabase.from("account_deletion_requests").insert({ user_id: auth.user.id, user_email: auth.user.email || null, reason: "User requested account deletion from Account Settings", status: "pending" });
    if (requestError) setError(requestError.code === "23505" ? "You already have an open account deletion request." : "Unable to submit the request. Please contact Support.");
    else setDeletionMessage("Your account deletion request has been submitted. Our team will review it and process deletion of your account and eligible associated data. You may continue using your account until the request is completed.");
    setDeletionBusy(false);
  }

  if (loading) return <main className="panel">Loading seller profile...</main>;

  return <>
    <header className="top">
      <Link className="brand" href="/">SOLE MARKET PH</Link>
      <nav><Link className="dashboard-back-link" href="/dashboard">← Back to Dashboard</Link></nav>
    </header>
    <main className="seller-settings-page">
      <style jsx>{`
        .seller-location-fields{display:grid;grid-template-columns:1fr 1fr;gap:10px}
        .seller-location-fields select{width:100%;min-width:0;min-height:46px;padding:10px 12px;border:1px solid #cbd5e1;border-radius:10px;background:#fff;color:#172033;font:inherit}
        .seller-location-fields select:disabled{background:#f1f5f9;color:#94a3b8}
        @media(max-width:560px){.seller-location-fields{grid-template-columns:1fr}}
        .seller-transaction-preferences{margin:22px 0;padding:18px;border:1px solid #dbe3ef;border-radius:15px;background:#f8fafc}
        .seller-transaction-preferences h2{margin:0 0 6px;font-size:18px;color:#172033}
        .seller-transaction-preferences>p{font-size:13px;line-height:1.5}
        .seller-preference-option{display:flex;align-items:center;gap:12px;margin-top:12px;padding:12px;border:1px solid #dbe3ef;border-radius:12px;background:#fff;cursor:pointer}
        .seller-preference-option input{width:18px;height:18px;accent-color:#6d28d9;flex:0 0 18px}
        .seller-preference-option span{display:flex;flex:1;flex-direction:column;gap:3px;min-width:0}
        .seller-preference-option strong{font-size:14px;color:#172033}
        .seller-preference-option small{font-size:12px;color:#64748b;line-height:1.4}
        .seller-preference-option b{font-size:11px;padding:5px 9px;border-radius:999px}
        .preference-yes{background:#dcfce7;color:#166534}.preference-no{background:#e2e8f0;color:#475569}
        .preference-disclaimer{margin:12px 0 0!important;font-size:11px!important}
        @media(max-width:560px){.seller-preference-option{gap:9px;padding:10px}.seller-preference-option strong{font-size:13px}.seller-preference-option small{font-size:11px}.seller-transaction-preferences{padding:13px}}
        .profile-photo-editor{display:flex;align-items:center;gap:18px;padding:18px;margin:20px 0 24px;border:1px solid #dbe3ef;border-radius:16px;background:#f8fafc}
        .profile-photo-preview{width:104px;height:104px;min-width:104px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#312e81;border:3px solid #a78bfa;color:#fff;font-size:36px;font-weight:800}
        .profile-photo-preview img{width:100%;height:100%;object-fit:cover;display:block}
        .profile-photo-controls{min-width:0}.profile-photo-controls strong{font-size:16px}.profile-photo-controls p{margin:6px 0 10px}
        #seller-avatar-upload{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}
        .photo-upload-button{display:inline-flex;align-items:center;justify-content:center;padding:10px 15px;border-radius:9px;background:#075ce5;color:#fff;font-weight:700;cursor:pointer}
        @media(max-width:560px){.profile-photo-editor{align-items:flex-start;padding:14px;gap:14px}.profile-photo-preview{width:82px;height:82px;min-width:82px;font-size:30px}.profile-photo-controls p{font-size:12px;line-height:1.5}}
        .seller-profile-marketplace-note{display:flex;align-items:center;gap:12px;margin:16px 0 18px;padding:14px 16px;border:1px solid #cfe0ff;border-radius:14px;background:#eef5ff;color:#24324a}
        .seller-profile-marketplace-note p{margin:0;font-size:14px;line-height:1.5}
        .seller-profile-marketplace-note strong{color:#075ce5;font-weight:850}
        .seller-profile-note-icon{display:grid;place-items:center;flex:0 0 34px;width:34px;height:34px;border-radius:50%;background:#fff;color:#075ce5;font-size:22px;font-weight:800}
        .profile-photo-editor{align-items:center;min-height:120px;margin:16px 0 22px;padding:16px 18px;background:#fff}
        .profile-photo-preview{width:100px;height:100px;min-width:100px}
        .profile-photo-controls{display:flex;align-items:center;flex:1;min-width:0}
        .photo-upload-button{min-height:46px;padding:0 22px;border-radius:11px;font-size:15px}
        .seller-contact-accordion{margin:20px 0;padding:0;border:1px solid #cbdcf5;border-radius:16px;background:#fff;overflow:hidden}
        .seller-contact-accordion>summary{display:flex;align-items:center;gap:12px;min-height:62px;padding:13px 16px;background:#eef5ff;color:#172033;cursor:pointer;list-style:none}
        .seller-contact-accordion>summary::-webkit-details-marker{display:none}
        .seller-contact-summary-icon{display:grid;place-items:center;flex:0 0 34px;width:34px;height:34px;border-radius:10px;background:#fff;color:#075ce5;font-size:21px}
        .seller-contact-summary-title{display:flex;flex:1;align-items:center;gap:7px;min-width:0;font-size:16px;font-weight:850}
        .seller-contact-summary-title small{padding:3px 8px;border-radius:99px;background:#fff;color:#64748b;font-size:10px;font-weight:750}
        .seller-contact-summary-action{display:flex;align-items:center;gap:9px;color:#075ce5;font-size:13px;font-weight:850;white-space:nowrap}
        .seller-contact-chevron{display:inline-block;font-size:23px;line-height:1;transition:transform .18s ease}
        .seller-contact-accordion[open] .seller-contact-chevron{transform:rotate(180deg)}
        .seller-contact-accordion-body{padding:15px 17px 17px}
        .seller-contact-accordion-body>p:first-child{margin:0 0 14px;font-size:13px;line-height:1.5}
        .seller-contact-accordion-body .field{margin:13px 0}
        .seller-contact-accordion-body .field:last-of-type{margin-bottom:8px}
        .seller-primary-contact{margin:18px 0 16px;border:1px solid #b9d1ff;border-radius:17px;background:#fff;overflow:hidden}
        .seller-primary-contact-heading{display:flex;align-items:center;gap:11px;padding:13px 15px;background:#eef5ff;color:#14213d}
        .seller-primary-contact-heading>strong{flex:1;min-width:0;font-size:16px;font-weight:850;line-height:1.3}
        .seller-primary-contact-icon{display:grid;place-items:center;flex:0 0 36px;width:36px;height:36px;border-radius:11px;background:#fff;color:#075ce5;font-size:23px}
        .seller-primary-contact-required{padding:5px 9px;border-radius:99px;background:#075ce5;color:#fff;font-size:10px;font-weight:850;white-space:nowrap}
        .seller-primary-contact>p{margin:0;padding:13px 15px 4px;font-size:13px;line-height:1.5}
        .seller-primary-contact-fields{padding:4px 15px 14px}
        .seller-primary-contact-row{display:grid;grid-template-columns:minmax(118px,.8fr) minmax(0,1.5fr);align-items:center;gap:12px;padding:10px 0}
        .seller-primary-contact-row+ .seller-primary-contact-row{border-top:1px solid #edf1f7}
        .seller-primary-contact-row label{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:800;color:#1e293b;flex-wrap:wrap}\n        .seller-primary-contact-field-status{padding:3px 7px;border-radius:99px;background:#fee2e2;color:#b91c1c;font-size:10px;font-weight:850;white-space:nowrap}\n        .seller-primary-contact-field-optional{padding:3px 7px;border-radius:99px;background:#eef2f7;color:#64748b;font-size:10px;font-weight:850;white-space:nowrap}
        .seller-primary-contact-brand,.seller-primary-contact-phone{display:grid;place-items:center;flex:0 0 27px;width:27px;height:27px;border-radius:50%;background:#eaf2ff;color:#075ce5;font-size:15px}
        .seller-primary-contact-row input{width:100%;min-width:0;height:46px;padding:0 12px;border:1px solid #d1dbea;border-radius:10px;background:#fff;color:#172033;font-size:13px;box-sizing:border-box}
        .seller-primary-contact-row input:focus{outline:2px solid #9fc2ff;border-color:#3987ff}
        .seller-transaction-accordion{margin:16px 0 20px;border:1px solid #cbdcf5;border-radius:16px;background:#fff;overflow:hidden}
        .seller-transaction-accordion>summary{display:flex;align-items:center;gap:12px;min-height:62px;padding:13px 16px;background:#eef5ff;color:#172033;cursor:pointer;list-style:none}
        .seller-transaction-accordion>summary::-webkit-details-marker{display:none}
        .seller-transaction-summary-icon{display:grid;place-items:center;flex:0 0 36px;width:36px;height:36px;border-radius:11px;background:#fff;color:#075ce5;font-size:23px}
        .seller-transaction-summary-title{flex:1;min-width:0;font-size:15px;font-weight:850}
        .seller-transaction-summary-chevron{color:#075ce5;font-size:25px;line-height:1;transition:transform .18s ease}
        .seller-transaction-accordion[open] .seller-transaction-summary-chevron{transform:rotate(180deg)}
        .seller-transaction-accordion-body{padding:14px 16px 16px}
        .seller-transaction-accordion-body>p:first-child{margin:0 0 14px;font-size:13px;line-height:1.5}
        @media(max-width:560px){
          .seller-primary-contact-heading{gap:8px;padding:11px 12px}
          .seller-primary-contact-heading>strong{font-size:14px}
          .seller-primary-contact-required{font-size:9px;padding:4px 7px}
          .seller-primary-contact-fields{padding:4px 12px 11px}
          .seller-primary-contact-row{grid-template-columns:1fr;gap:7px;padding:9px 0}
          .seller-primary-contact-row label{font-size:12px}
          .seller-primary-contact-row input{height:44px;font-size:13px}
          .seller-transaction-accordion>summary{min-height:56px;padding:11px 12px;gap:9px}
          .seller-transaction-summary-title{font-size:13px}
          .seller-transaction-accordion-body{padding:12px}
        }
        @media(max-width:560px){
          .seller-profile-marketplace-note{gap:9px;padding:11px 12px}
          .seller-profile-marketplace-note p{font-size:12px}
          .profile-photo-editor{align-items:center;padding:13px;gap:14px}
          .profile-photo-preview{width:82px;height:82px;min-width:82px}
          .photo-upload-button{min-height:42px;padding:0 15px;font-size:13px}
          .seller-contact-accordion>summary{gap:8px;min-height:56px;padding:11px 12px}
          .seller-contact-summary-title{font-size:14px;gap:5px}
          .seller-contact-summary-action{font-size:12px;gap:5px}
          .seller-contact-accordion-body{padding:12px}
        }
      `}</style>
      <section className="panel seller-settings-card">
        <h1>Seller Profile Settings</h1>
        <div className="seller-profile-marketplace-note"><span className="seller-profile-note-icon" aria-hidden="true">ⓘ</span><p>All information you add here will be displayed on your <strong>product card</strong> in the <strong>Marketplace</strong>.</p></div>
        {error && <p className="notice" role="alert">{error}</p>}
        {message && <p className="notice" role="status">{message}</p>}
        <section className="profile-photo-editor" aria-label="Store photo">
          <div className="profile-photo-preview">{avatarUrl ? <img src={avatarUrl} alt="Your store photo" /> : <span>{displayName.trim().slice(0,1).toUpperCase() || "S"}</span>}</div>
          <div className="profile-photo-controls">
            <label className="photo-upload-button" htmlFor="seller-avatar-upload">{avatarBusy ? "Uploading..." : "Upload Photo"}</label>
            <input id="seller-avatar-upload" type="file" accept="image/jpeg,image/png,image/webp" disabled={avatarBusy} onChange={e => { const file=e.target.files?.[0]; if(file) void uploadAvatar(file); e.currentTarget.value=""; }} />
            {avatarMessage && <p className="notice" role="status">{avatarMessage}</p>}
          </div>
        </section>
        <form onSubmit={save}>
          <div className="field"><label htmlFor="display-name">Store Name</label><input id="display-name" maxLength={80} value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="Your store name" /></div>
          <div className="field">
            <label htmlFor="seller-province">Store Location</label>
            <p className="muted" style={{margin:"4px 0 10px",fontSize:13}}>Choose the official province and city/municipality. Buyers will use these same location names when searching.</p>
            {locationLoadError ? (
              <>
                <p className="notice" role="alert">{locationLoadError}</p>
                <input id="location" maxLength={120} value={location} onChange={e=>setLocation(e.target.value)} placeholder="City / Municipality, Province" />
              </>
            ) : (
              <div className="seller-location-fields">
                <select id="seller-province" value={selectedProvince} onChange={e=>{setSelectedProvince(e.target.value);setSelectedCity("");}} disabled={!locationOptions.length}>
                  <option value="">Select Province</option>
                  {locationProvinceOptions.map(name=><option key={name} value={name}>{name}</option>)}
                </select>
                <select id="seller-city" value={selectedCity} onChange={e=>setSelectedCity(e.target.value)} disabled={!selectedProvince || !locationOptions.length}>
                  <option value="">Select City / Municipality</option>
                  {locationCityOptions.map(name=><option key={name} value={name}>{name}</option>)}
                </select>
              </div>
            )}
            {location && !selectedProvince && !locationLoadError && <p className="muted" style={{fontSize:12,marginTop:8}}>Your current location is saved as “{location}”. Select the official province and city/municipality above to standardize it for buyer search.</p>}
            <p className="muted" style={{fontSize:12,marginTop:8}}>Saved format: City / Municipality, Province</p>
          </div>
          <section className="seller-primary-contact" aria-labelledby="seller-primary-contact-heading">
            <div className="seller-primary-contact-heading">
              <span className="seller-primary-contact-icon" aria-hidden="true">☏</span>
              <strong id="seller-primary-contact-heading">Messenger &amp; Contact (Primary)</strong>
              <span className="seller-primary-contact-required">Required</span>
            </div>
            <p className="muted">These are your main contact options and will appear first on your product card in the Marketplace.</p>
            <div className="seller-primary-contact-fields">
              <div className="seller-primary-contact-row">
                <label htmlFor="messenger"><span className="seller-primary-contact-brand" aria-hidden="true">●</span> Messenger Link <span className="seller-primary-contact-field-status">Required</span></label>
                <input id="messenger" type="url" maxLength={500} required value={messengerUrl} onChange={e=>setMessengerUrl(e.target.value)} placeholder="https://m.me/yourpage" />
              </div>
              <div className="seller-primary-contact-row">
                <label htmlFor="contact-phone"><span className="seller-primary-contact-phone" aria-hidden="true">☎</span> Contact Number <span className="seller-primary-contact-field-status">Required</span></label>
                <input id="contact-phone" type="tel" maxLength={30} required value={contactPhone} onChange={e=>setContactPhone(e.target.value)} placeholder="+63 9XX XXX XXXX" />
              </div>
              <div className="seller-primary-contact-row">
                <label htmlFor="contact-email"><span className="seller-primary-contact-phone" aria-hidden="true">✉</span> Email Address <span className="seller-primary-contact-field-optional">Optional</span></label>
                <input id="contact-email" type="email" maxLength={254} value={contactEmail} onChange={e=>setContactEmail(e.target.value)} placeholder="e.g. yourname@email.com" />
              </div>
            </div>
          </section>
          <details className="seller-contact-accordion">
            <summary>
              <span className="seller-contact-summary-icon" aria-hidden="true">☎</span>
              <span className="seller-contact-summary-title">Other Contact Options <small>Optional</small></span>
              <span className="seller-contact-summary-action">Add More <span className="seller-contact-chevron" aria-hidden="true">⌄</span></span>
            </summary>
            <div className="seller-contact-accordion-body">
              <p className="muted">Add the contact methods you want buyers to see. Saved details will appear on your product card in the Marketplace.</p>
            
            <div className="field"><label htmlFor="contact-hotline">Business Hotline</label><input id="contact-hotline" type="tel" maxLength={30} value={contactHotline} onChange={e=>setContactHotline(e.target.value)} placeholder="(02) XXXX XXXX" /></div>
            <div className="field"><label htmlFor="contact-instagram">Instagram Profile Link</label><input id="contact-instagram" type="url" maxLength={500} value={contactInstagram} onChange={e=>setContactInstagram(e.target.value)} placeholder="https://instagram.com/yourusername" /></div>
            <div className="field"><label htmlFor="contact-viber">Viber Link</label><input id="contact-viber" type="url" maxLength={500} value={contactViber} onChange={e=>setContactViber(e.target.value)} placeholder="https://..." /></div>
              <p className="muted preference-disclaimer">Only the details you save here are shared publicly with buyers. Leave a field blank to hide that contact option.</p>
            </div>
          </details>
          <details className="seller-transaction-accordion">
            <summary>
              <span className="seller-transaction-summary-icon" aria-hidden="true">♧</span>
              <span className="seller-transaction-summary-title">Seller Transaction Preferences</span>
              <span className="seller-transaction-summary-chevron" aria-hidden="true">⌄</span>
            </summary>
            <div className="seller-transaction-accordion-body">
              <p className="muted">Let buyers know whether you are open to a quick video call or vouch verification before a deal. These choices appear publicly on your marketplace listings and seller collection.</p>
            <label className="seller-preference-option">
              <input type="checkbox" checked={videoCallOpen} onChange={e=>setVideoCallOpen(e.target.checked)} />
              <span><strong>Open for Video Call</strong><small>Buyers may ask for a video call before proceeding.</small></span>
              <b className={videoCallOpen ? "preference-yes" : "preference-no"}>{videoCallOpen ? "YES" : "NO"}</b>
            </label>
            <label className="seller-preference-option">
              <input type="checkbox" checked={vouchVerificationOpen} onChange={e=>setVouchVerificationOpen(e.target.checked)} />
              <span><strong>Open for Vouch Verification</strong><small>Buyers may request your available vouch references.</small></span>
              <b className={vouchVerificationOpen ? "preference-yes" : "preference-no"}>{vouchVerificationOpen ? "YES" : "NO"}</b>
            </label>
              <p className="muted preference-disclaimer">These are seller-declared preferences, not a SOLE MARKET PH verification or authenticity guarantee.</p>
            </div>
          </details>
          <button type="submit" disabled={saving}>{saving ? "Saving..." : "Save Profile"}</button>
        </form>
        <section style={{ marginTop: 28, paddingTop: 22, borderTop: "1px solid #e7ebf2" }} aria-labelledby="delete-account-heading">
          <h2 id="delete-account-heading">Account Deletion</h2>
          <p className="muted">You can request deletion of your SOLE MARKET PH account and associated personal information here. Requests are reviewed by management. Information required for legal, accounting, security or dispute-resolution purposes may be retained.</p>
          {deletionMessage && <p className="notice" role="status">{deletionMessage}</p>}
          <button type="button" disabled={deletionBusy} onClick={requestAccountDeletion} style={{ background: "#b42318", borderColor: "#b42318" }}>{deletionBusy ? "Submitting..." : "Request Account Deletion"}</button>
          <p className="muted" style={{ marginTop: 10 }}>For questions about this request, visit <Link href="/support">Support</Link> or review our <Link href="/privacy">Privacy Policy</Link>.</p>
        </section>
      </section>
    </main>
  </>;
}
