import Link from "next/link";
import ShareStoreActions from "./share-store-actions";

export const metadata = {
  title: "Share Your Available Stock | SOLE MARKET PH",
  description: "Share your approved On-Hand shoes with customers through one store link.",
  robots: { index: false, follow: false, noarchive: true }
};

export default function ShareStorePage() {
  return (
    <main style={{minHeight:"100vh",width:"100%",background:"linear-gradient(135deg,#24103f 0%,#101827 60%,#080b13 100%)",color:"#f8fafc",padding:"24px",boxSizing:"border-box",fontFamily:"Arial,sans-serif"}}>
      <header style={{maxWidth:1000,margin:"0 auto 28px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:14}}>
        <Link href="/dashboard" style={{display:"flex",alignItems:"center",gap:10,color:"inherit",textDecoration:"none",fontWeight:900}}>
          <img src="/sole-market-logo.svg" alt="SOLE MARKET PH" width="42" height="42" style={{objectFit:"contain"}}/>
          <span>SOLE MARKET <b style={{color:"#60a5fa"}}>PH</b><small style={{display:"block",fontSize:11,color:"#c4b5fd",marginTop:3}}>Built for the sneaker community</small></span>
        </Link>
        <Link href="/" style={{display:"inline-flex",alignItems:"center",justifyContent:"center",minHeight:42,padding:"10px 16px",border:"1px solid #a855f7",borderRadius:12,background:"linear-gradient(135deg,#7e22ce,#6b21b6)",color:"#fff",fontWeight:800,textDecoration:"none",whiteSpace:"nowrap"}}>← Back to Marketplace</Link>
      </header>
      <section style={{maxWidth:720,margin:"0 auto",background:"#1b2433",border:"1px solid #66518c",borderRadius:22,padding:"clamp(22px,5vw,42px)",boxShadow:"0 20px 60px rgba(0,0,0,.3)"}}>
        <span style={{fontSize:12,letterSpacing:2,color:"#c4b5fd",fontWeight:900}}>SELLER TOOLS</span>
        <h1 style={{fontSize:"clamp(30px,5vw,44px)",lineHeight:1.1,margin:"12px 0",color:"#fff"}}>Share Your Available Stock</h1>
        <p style={{color:"#d5deea",lineHeight:1.65}}>Let your customers browse your available shoes through one store link. Simply create your link and share it through Messenger.</p>
        <div style={{display:"flex",alignItems:"flex-start",gap:12,margin:"22px 0 18px",padding:"16px 18px",border:"1px solid rgba(96,165,250,.55)",borderLeft:"4px solid #60a5fa",borderRadius:12,background:"rgba(37,99,235,.12)"}}>
          <span aria-hidden="true" style={{fontSize:20,lineHeight:1}}>✦</span>
          <div>
            <strong style={{display:"block",color:"#fff",fontSize:15,marginBottom:5}}>Silver Membership Required</strong>
            <p style={{margin:0,color:"#d5deea",fontSize:14,lineHeight:1.55}}>This feature is available to active Silver members only. Subscribe to Silver to create and manage your store link.</p>
            <Link href="/subscription" style={{display:"inline-flex",alignItems:"center",gap:6,marginTop:10,color:"#93c5fd",fontSize:14,fontWeight:800,textDecoration:"none"}}>View Silver Membership <span aria-hidden="true">→</span></Link>
          </div>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr",gap:12,margin:"20px 0 24px",color:"#e2e8f0",fontSize:14,lineHeight:1.5}}>
          <strong style={{color:"#fff",fontSize:16}}>How it works</strong>
          {["Only approved On-Hand products can be shared.","Create your store link.","Send your link to customers through Messenger.","Customers must log in to view your products.","Your link automatically expires after 30 days.","You can deactivate your link anytime."].map((step,index)=><div key={step} style={{display:"flex",alignItems:"flex-start",gap:10}}><span style={{display:"grid",placeItems:"center",flex:"0 0 24px",width:24,height:24,borderRadius:99,background:"rgba(96,165,250,.16)",color:"#93c5fd",fontWeight:800,fontSize:12}}>{index+1}</span><span>{step}</span></div>)}
        </div>
        <ShareStoreActions />
      </section>
      <p style={{maxWidth:720,margin:"18px auto",color:"#cbd5e1",fontSize:12,lineHeight:1.5}}>Share your store link only with customers you want to reach. You can deactivate it anytime to stop access.</p>
    </main>
  );
}
