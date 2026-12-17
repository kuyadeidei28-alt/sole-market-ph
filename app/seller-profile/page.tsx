"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Profile = {
  display_name: string | null;
  location: string | null;
  bio: string | null;
  messenger_url: string | null;
  avatar_url: string | null;
  contact_phone: string | null;
  contact_hotline: string | null;
  contact_instagram_url: string | null;
  contact_viber_url: string | null;
  created_at?: string | null;
};

export default function SellerProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    async function loadProfile() {
      if (!supabase) { setError("Profile information is unavailable."); setLoading(false); return; }
      const { data: auth, error: authError } = await supabase.auth.getSession();
      if (authError || !auth.session?.user) { router.replace("/login"); return; }
      const { data, error: profileError } = await supabase.from("profiles")
        .select("display_name,location,bio,messenger_url,avatar_url,contact_phone,contact_hotline,contact_instagram_url,contact_viber_url,created_at")
        .eq("id", auth.session.user.id).maybeSingle();
      if (!alive) return;
      if (profileError) setError(profileError.message);
      setProfile((data || null) as Profile | null);
      setLoading(false);
    }
    void loadProfile();
    return () => { alive = false; };
  }, [router]);

  const joined = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString("en-PH", { month: "short", year: "numeric" })
    : "—";

  if (loading) return <main className="profile-loading">Loading seller profile...</main>;

  return (
    <main className="seller-profile-page">
      <style jsx>{`
        .seller-profile-page{min-height:100vh;padding:18px;box-sizing:border-box;background:radial-gradient(ellipse at 90% 0%,rgba(126,34,206,.22),transparent 38%),linear-gradient(145deg,#050d1c,#0b1730 60%,#10102c);color:#f8fafc;font-family:Arial,sans-serif}
        .profile-shell{max-width:900px;margin:0 auto}
        .profile-brand{display:flex;align-items:center;gap:12px;margin-bottom:22px;padding:12px 15px;border-radius:14px;background:#10213b}
        .brand-mark{display:grid;place-items:center;width:40px;height:40px;border-radius:9px;background:#050b18;font-weight:900}
        .brand-name{font-size:17px;font-weight:900;white-space:nowrap}.brand-name span{color:#60a5fa}
        .brand-divider{color:#94a3b8}.brand-section{font-size:15px;color:#e2e8f0}
        .back-link{display:inline-flex;align-items:center;gap:8px;margin:0 0 18px;padding:10px 14px;border:1px solid #a855f7;border-radius:999px;background:rgba(88,28,135,.2);color:#f3e8ff;text-decoration:none;font-size:13px;font-weight:800}
        h1{margin:0 0 16px;font-size:25px}
        .profile-card,.details-card{border:1px solid #8b5cf6;border-radius:20px;background:linear-gradient(120deg,rgba(27,20,54,.98),rgba(15,23,48,.98));box-shadow:0 12px 28px rgba(0,0,0,.2)}
        .profile-card{display:flex;align-items:center;gap:18px;padding:20px;margin-bottom:16px}
        .avatar{display:grid;place-items:center;flex:0 0 88px;width:88px;height:88px;overflow:hidden;border:3px solid #a78bfa;border-radius:50%;background:#312e81;font-size:30px;font-weight:900}
        .avatar img{width:100%;height:100%;object-fit:cover}
        .profile-card h2{margin:0 0 8px;font-size:25px}.profile-card p{margin:4px 0;color:#dbe4f4;font-size:14px}
        .eyebrow{margin-bottom:5px;color:#c4b5fd;font-size:10px;font-weight:900;letter-spacing:1.2px}
        .details-card{padding:17px 18px}.details-card h2{margin:0 0 12px;font-size:18px}
        .detail-row{display:grid;grid-template-columns:minmax(110px, .8fr) 1.4fr;gap:12px;padding:10px 0;border-top:1px solid rgba(148,163,184,.18);font-size:13px;overflow-wrap:anywhere}
        .detail-row span:first-child{color:#aebbd0}.detail-row a{color:#93c5fd;text-decoration:none;overflow-wrap:anywhere}
        .profile-bio{margin:0 0 14px;padding:13px;border:1px solid rgba(148,163,184,.2);border-radius:12px;color:#dbe4f4;font-size:13px;line-height:1.55;white-space:pre-wrap}
        .profile-error{padding:12px;border-radius:10px;background:#451a1a;color:#fecaca}
        @media(max-width:560px){.seller-profile-page{padding:13px}.profile-brand{gap:8px;padding:10px}.brand-name{font-size:14px}.brand-section{font-size:12px}.profile-card{gap:13px;padding:15px}.avatar{flex-basis:72px;width:72px;height:72px}.profile-card h2{font-size:21px}.detail-row{grid-template-columns:1fr;gap:4px;padding:9px 0}}
      `}</style>
      <div className="profile-shell">
        <header className="profile-brand">
          <span className="brand-mark">SM</span><strong className="brand-name">SOLE MARKET <span>PH</span></strong>
          <span className="brand-divider">|</span><span className="brand-section">Seller Dashboard</span>
        </header>
        <Link href="/my-products" className="back-link">← Back to Manage Product</Link>
        <h1>Seller Profile</h1>
        {error && <p className="profile-error">{error}</p>}
        <section className="profile-card">
          <div className="avatar">{profile?.avatar_url ? <img src={profile.avatar_url} alt="Seller profile" /> : (profile?.display_name || "S").slice(0,1).toUpperCase()}</div>
          <div><div className="eyebrow">SELLER PROFILE</div><h2>{profile?.display_name || "SOLE MARKET PH Seller"}</h2><p>⌖ {profile?.location || "Location not provided"}</p><p>▦ Member since {joined}</p></div>
        </section>
        {profile?.bio && <p className="profile-bio">{profile.bio}</p>}
        <section className="details-card">
          <h2>Seller Information</h2>
          <div className="detail-row"><span>Store Name</span><strong>{profile?.display_name || "—"}</strong></div>
          <div className="detail-row"><span>Location</span><strong>{profile?.location || "—"}</strong></div>
          <div className="detail-row"><span>Phone</span><strong>{profile?.contact_phone || "—"}</strong></div>
          <div className="detail-row"><span>Hotline</span><strong>{profile?.contact_hotline || "—"}</strong></div>
          <div className="detail-row"><span>Messenger</span>{profile?.messenger_url ? <a href={profile.messenger_url} target="_blank" rel="noreferrer">Open Messenger</a> : <strong>—</strong>}</div>
          <div className="detail-row"><span>Instagram</span>{profile?.contact_instagram_url ? <a href={profile.contact_instagram_url} target="_blank" rel="noreferrer">Open Instagram</a> : <strong>—</strong>}</div>
          <div className="detail-row"><span>Viber</span>{profile?.contact_viber_url ? <a href={profile.contact_viber_url} target="_blank" rel="noreferrer">Open Viber</a> : <strong>—</strong>}</div>
        </section>
      </div>
    </main>
  );
}
