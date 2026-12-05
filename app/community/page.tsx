import Link from "next/link";

const FACEBOOK_GROUP_URL = "https://www.facebook.com/share/g/19rvbpYqBp/";

const communities = [
  {
    name: "VOMERO & P6000 SALE PH",
    members: "14K members",
    image: "/communities/vomero-p6000.webp",
    url: "https://www.facebook.com/share/g/19qfkKAcqe/",
    note: "Sneaker buy & sell community",
  },
  {
    name: "SOLE SLAM COMMUNITY V2",
    members: "24K members",
    image: "/communities/sole-slam.webp",
    url: "https://www.facebook.com/share/g/192bSzZ6No/",
    note: "Sneaker community",
  },
];



export default function CommunityPage() {
  return (
    <>
    <header className="site-header community-site-header">
      <div className="header-inner">
        <Link className="brand" href="/" aria-label="Sole Market PH home">
          <img className="brand-mark-image" src="/sole-market-logo.svg" alt="Sole Market PH logo" />
          <span>SOLE MARKET <b>PH</b></span>
        </Link>
        <nav className="main-nav" aria-label="Main navigation">
          <Link href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 5 5h14l2 5.5M4 10.5V20h16v-9.5M3 10.5c0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0"/></svg><span>Marketplace</span></Link>
          <Link href="/apparel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4 12 2l4 2 4 2-2 5-2-1v10H8V10l-2 1-2-5 4-2Z"/></svg><span>Essentials</span></Link>
          <Link className="nav-active" href="/community" aria-current="page"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 20c.4-4 2.7-6 6.5-6s6.1 2 6.5 6M15 14.5c3.5-.2 5.5 1.5 6 4.5"/></svg><span>Community</span></Link>
          <Link href="/partners"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM19 8v6M22 11h-6"/></svg><span>Partners</span></Link>
          <Link className="main-nav-company-link" href="/company-legal">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/></svg>
            <span>Company &amp; Legal</span>
          </Link>
        </nav>
        <div className="header-actions">
          <Link className="btn" href="/seller">+ Post a Product</Link>
          <Link className="profile-link" href="/dashboard">My Profile</Link>
        </div>
      </div>
    </header>

    <main className="community-page-main" style={{ maxWidth: 980, margin: "0 auto", padding: "32px 20px 64px", boxSizing: "border-box" }}>
      <section style={{
        background: "#080808",
        color: "#fff",
        borderRadius: 20,
        padding: "clamp(28px, 6vw, 64px) 24px",
        textAlign: "center",
        marginBottom: 28
      }}>
        <p style={{ letterSpacing: 5, fontWeight: 800, fontSize: 13 }}>SOLE MARKET PH PRESENTS</p>
        <h1 style={{ fontSize: "clamp(34px, 7vw, 58px)", fontWeight: 900, margin: "12px 0" }}>SOLE HYPE</h1>
        <p style={{ fontSize: "clamp(18px, 4vw, 26px)", letterSpacing: 8, fontWeight: 800 }}>COMMUNITY</p>
        <p style={{ maxWidth: 620, margin: "22px auto 0", color: "#d1d5db", lineHeight: 1.7 }}>
          The community for sneaker buyers, sellers, collectors, and shoe enthusiasts.
          Connect with the existing public Facebook group.
        </p>
        <a href={FACEBOOK_GROUP_URL} target="_blank" rel="noopener noreferrer"
          style={{ display: "inline-block", marginTop: 26, background: "#1877F2", color: "#fff", padding: "13px 22px", borderRadius: 10, fontWeight: 800, textDecoration: "none" }}>
          Join SOLE HYPE COMMUNITY on Facebook
        </a>
      </section>

      <section aria-labelledby="community-list-title" style={{ marginBottom: 28 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 12, marginBottom: 14 }}>
          <div>
            <p style={{ color: "#32134f", fontSize: 12, fontWeight: 900, letterSpacing: 2, margin: 0 }}>DISCOVER MORE GROUPS</p>
            <h2 id="community-list-title" style={{ fontSize: 24, fontWeight: 850, color: "#111827", margin: "5px 0 0" }}>Sneaker Communities</h2>
          </div>
          <span style={{ color: "#32134f", fontSize: 12, fontWeight: 800, whiteSpace: "nowrap" }}>Swipe to explore →</span>
        </div>
        <div style={{
          display: "flex",
          gap: 16,
          overflowX: "auto",
          padding: "2px 2px 14px",
          scrollSnapType: "x mandatory",
          WebkitOverflowScrolling: "touch"
        }}>
          {communities.map((community) => (
            <article key={community.name} style={{
              flex: "0 0 min(84vw, 420px)",
              minWidth: 0,
              background: "#fff",
              border: "1px solid #e2e8f0",
              borderRadius: 18,
              overflow: "hidden",
              scrollSnapAlign: "start",
              boxShadow: "0 4px 18px rgba(15, 23, 42, 0.06)"
            }}>
              <img
                src={community.image}
                alt={community.name + " Facebook group cover"}
                style={{ display: "block", width: "100%", height: 180, objectFit: "cover", background: "#080808" }}
              />
              <div style={{ padding: 18 }}>
                <h3 style={{ color: "#111827", fontSize: 19, lineHeight: 1.25, fontWeight: 850, margin: "0 0 9px" }}>
                  {community.name}
                </h3>
                <p style={{ color: "#64748b", fontSize: 14, margin: "0 0 5px" }}>
                  <strong style={{ color: "#111827" }}>{community.members}</strong>
                  <span> · Facebook group</span>
                </p>
                <p style={{ color: "#64748b", fontSize: 13, margin: "0 0 16px" }}>{community.note}</p>
                <a href={community.url} target="_blank" rel="noopener noreferrer" style={{
                  display: "block",
                  textAlign: "center",
                  background: "#1877F2",
                  color: "#fff",
                  padding: "12px 16px",
                  borderRadius: 10,
                  fontWeight: 800,
                  textDecoration: "none"
                }}>
                  Join Community on Facebook
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-label="SOLE HYPE Discussions coming soon" className="community-coming-soon-card" style={{
        background: "#FFFFFF",
        color: "#182235",
        border: "1px solid #E2E8F0",
        borderRadius: 18,
        padding: "clamp(18px, 4vw, 28px)",
        minWidth: 0,
        boxShadow: "0 8px 24px rgba(15,23,42,.07)"
      }}>
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          marginBottom: 22
        }}>
          <span aria-hidden="true" style={{
            width: 58,
            height: 58,
            flex: "0 0 58px",
            display: "grid",
            placeItems: "center",
            borderRadius: 15,
            background: "#FEE2E2",
            color: "#B91C1C",
            fontSize: 30
          }}>☏</span>
          <span aria-hidden="true" style={{ width: 3, alignSelf: "stretch", borderRadius: 3, background: "#CBD5E1" }} />
          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0, color: "#111827", fontSize: "clamp(20px, 5vw, 27px)", fontWeight: 900, lineHeight: 1.15 }}>SOLE HYPE</h2>
            <p style={{ margin: "3px 0 0", color: "#111827", fontSize: "clamp(19px, 4.6vw, 25px)", fontWeight: 850, lineHeight: 1.2 }}>Discussions</p>
            <p style={{ margin: "6px 0 0", color: "#667085", fontSize: "clamp(12px, 3vw, 14px)", lineHeight: 1.45 }}>Real talk. Sneaker culture. Reseller community.</p>
          </div>
        </div>

        <div role="status" aria-label="Discussions coming soon" style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 9,
          width: "100%",
          boxSizing: "border-box",
          padding: "20px 14px",
          borderRadius: 15,
          background: "linear-gradient(110deg,#DC2626 0%,#B91C1C 100%)",
          color: "#FFFFFF",
          textAlign: "center",
          boxShadow: "0 5px 14px rgba(185,28,28,.16)"
        }}>
          <span aria-hidden="true" style={{ fontSize: 25, lineHeight: 1 }}>💬</span>
          <strong style={{ color: "#FFFFFF", fontSize: "clamp(17px, 4.5vw, 23px)", fontWeight: 900, letterSpacing: ".4px", lineHeight: 1.2 }}>DISCUSSIONS</strong>
          <span style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "6px 17px",
            borderRadius: 999,
            background: "#FFFFFF",
            color: "#B91C1C",
            fontSize: 12,
            fontWeight: 900,
            letterSpacing: ".7px"
          }}>COMING SOON</span>
        </div>
      </section>

      <div style={{ marginTop: 18 }}>
        <Link href="/" style={{ display: "inline-block", color: "#075ce5", fontWeight: 700, textDecoration: "none" }}>
          ← Back to Marketplace
        </Link>
      </div>


      <style>{`
        body:has(.community-page-main) {
          background: #ffffff !important;
          background-image: none !important;
        }
        .community-site-header { position: sticky !important; top: 0 !important; z-index: 1000 !important; }
        .community-page-main {
          background: #ffffff !important;
          color: #182235;
          min-height: calc(100vh - 76px);
        }

        @media (max-width: 640px) {
          .community-page-main { padding: 18px 10px 40px !important; }
          .community-welcome-section { padding: 18px 14px 22px !important; border: 1px solid #e2e8f0 !important; border-radius: 16px !important; background: #fff !important; }
          .community-welcome-section > h2, .community-welcome-section > p { margin-left: 12px !important; margin-right: 12px !important; }
          .community-welcome-section > h2 { font-size: 22px !important; }
          .community-welcome-section > p { line-height: 1.55 !important; }
          .community-welcome-section > a { margin-left: 12px !important; }
        }
        .community-discussion-categories {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 9px;
        }
        @media (max-width: 420px) {
          .community-discussion-categories { gap: 6px; }
          .community-discussion-categories > div {
            min-height: 120px !important;
            padding: 10px 4px !important;
            border-radius: 14px !important;
          }
          .community-discussion-categories > div > span:first-child { font-size: 27px !important; }
        }
      `}</style>
    </main>
    </>
  );
}
