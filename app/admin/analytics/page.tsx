"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const demo = {
  visitors: [120, 185, 160, 240, 210, 285, 340],
  searches: [72, 95, 88, 130, 118, 160, 193],
};

export default function AdminAnalyticsPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [period, setPeriod] = useState("7 days");

  useEffect(() => {
    let active = true;
    async function verify() {
      if (!supabase) { router.replace("/login"); return; }
      const { data } = await supabase.auth.getSession();
      if (!data.session?.user) { router.replace("/login"); return; }
      const { data: admin } = await supabase.rpc("is_sole_market_admin");
      if (!active) return;
      setAllowed(admin === true);
      setChecking(false);
    }
    verify();
    return () => { active = false; };
  }, [router]);

  if (checking) return <main style={s.page}>Checking admin access...</main>;
  if (!allowed) return <main style={s.page}><div style={s.wrap}><h1>Access Denied</h1><Link href="/admin">Back to Admin</Link></div></main>;

  const factor = period === "7 days" ? 1 : period === "30 days" ? 3.8 : 9.8;
  const visitors = Math.round(1284 * factor).toLocaleString("en-PH");
  const views = Math.round(3650 * factor).toLocaleString("en-PH");
  const searches = Math.round(856 * factor).toLocaleString("en-PH");
  const contacts = Math.round(215 * factor).toLocaleString("en-PH");
  const bars = period === "7 days" ? demo.visitors : demo.visitors.map((v, i) => Math.round(v * (period === "30 days" ? 3.8 : 9.8) * (0.82 + (i % 3) * 0.1)));

  return (
    <main style={s.page}>
      <div style={s.wrap}>
        <header style={s.header}>
          <div><Link href="/admin" style={s.back}>← Back to Admin Dashboard</Link><p style={s.brand}>SOLE MARKET PH</p><h1 style={s.heading}>Website Analytics</h1><p style={s.sub}>Monitor marketplace traffic and shoe-search activity.</p></div>
          <span style={s.demo}>SAMPLE PREVIEW</span>
        </header>
        <div style={s.notice}>These are sample figures for the design preview only. Real visitor and search tracking has not been connected yet.</div>
        <div style={s.filters}>{["7 days", "30 days", "all"].map(v => <button key={v} onClick={() => setPeriod(v)} style={{...s.filter, ...(period === v ? s.selected : {})}}>{v === "all" ? "All time" : v}</button>)}</div>
        <section style={s.grid}>
          <Metric label="Unique Visitors" value={visitors} note="People who visited" />
          <Metric label="Page Views" value={views} note="Pages opened" />
          <Metric label="Product Searches" value={searches} note="Search actions" />
          <Metric label="Seller Contacts" value={contacts} note="Messenger clicks" />
        </section>
        <section style={s.card}>
          <div style={s.cardHead}><div><h2>Daily Website Visitors</h2><p>Visitor activity overview</p></div><span style={s.tag}>Visitors</span></div>
          <div style={s.chart}>
            {bars.map((v, i) => <div key={i} style={s.barCol}><strong>{v}</strong><div style={{...s.bar, height: (v / Math.max(...bars)) * 155 + 12}} /><small>{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][i]}</small></div>)}
          </div>
        </section>
        <div style={s.twoCol}>
          <section style={s.card}><h2>Most Searched Shoes</h2><p style={s.sub}>Popular search keywords</p>{[["Nike",320],["Adidas",245],["New Balance",180],["Asics",145],["On Cloud",98]].map(([name,n]) => <Rank key={name} name={name as string} count={n as number} max={320}/>)}</section>
          <section style={s.card}><h2>Popular Sizes</h2><p style={s.sub}>Sizes shoppers are looking for</p>{[["Size 9",185],["Size 8",160],["Size 10",132],["Size 7",96],["Size 11",72]].map(([name,n]) => <Rank key={name} name={name as string} count={n as number} max={185}/>)}</section>
        </div>
        <p style={s.foot}>SOLE MARKET PH · Admin Analytics · Sample data only</p>
      </div>
    </main>
  );
}

function Metric({label,value,note}:{label:string;value:string;note:string}) {
  return <div style={s.metric}><p>{label}</p><strong>{value}</strong><small>{note}</small></div>;
}
function Rank({name,count,max}:{name:string;count:number;max:number}) {
  return <div style={s.rank}><div style={s.rankTop}><span>{name}</span><b>{count}</b></div><div style={s.track}><div style={{...s.fill,width:(count/max*100)+"%"}}/></div></div>;
}

const s: Record<string, React.CSSProperties> = {
  page:{minHeight:"100vh",background:"#f4f7fb",padding:"28px 16px",color:"#152238",fontFamily:"Inter,Arial,sans-serif"},
  wrap:{maxWidth:1100,margin:"0 auto"},
  header:{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:16,flexWrap:"wrap",marginBottom:22},
  back:{color:"#1769d2",fontWeight:700,textDecoration:"none",fontSize:14},
  brand:{fontSize:12,letterSpacing:2,fontWeight:800,color:"#64748b",margin:"22px 0 6px"},
  heading:{fontSize:32,fontWeight:850,margin:0},
  sub:{color:"#718096",marginTop:6,fontSize:14},
  demo:{background:"#dbeafe",color:"#1d4ed8",padding:"8px 12px",borderRadius:20,fontWeight:800,fontSize:11,letterSpacing:".5px"},
  notice:{background:"#fff7df",border:"1px solid #f3dfaa",color:"#815b12",padding:13,borderRadius:10,fontSize:13,lineHeight:1.5,marginBottom:18},
  filters:{display:"flex",gap:8,marginBottom:16,flexWrap:"wrap"},
  filter:{background:"#fff",border:"1px solid #dbe3ee",borderRadius:9,padding:"9px 16px",color:"#475569",fontWeight:700,cursor:"pointer",textTransform:"capitalize"},
  selected:{background:"#1769d2",borderColor:"#1769d2",color:"#fff"},
  grid:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:13},
  metric:{background:"#fff",padding:19,borderRadius:14,boxShadow:"0 3px 12px #12213a0a",display:"flex",flexDirection:"column",gap:7},
  metricP:{},
  card:{background:"#fff",padding:21,borderRadius:14,boxShadow:"0 3px 12px #12213a0a",marginTop:16,minWidth:0},
  cardHead:{display:"flex",justifyContent:"space-between",alignItems:"center"},
  tag:{background:"#eff6ff",color:"#1769d2",padding:"6px 10px",borderRadius:20,fontSize:12,fontWeight:700},
  chart:{height:235,display:"flex",alignItems:"flex-end",justifyContent:"space-around",gap:12,padding:"18px 4px 0",borderBottom:"1px solid #e8edf4"},
  barCol:{height:"100%",display:"flex",flexDirection:"column",justifyContent:"flex-end",alignItems:"center",gap:7,flex:1,minWidth:0},
  bar:{width:"min(34px,75%)",background:"linear-gradient(180deg,#4b9bff,#1769d2)",borderRadius:"7px 7px 2px 2px",minHeight:8},
  twoCol:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))",gap:0},
  rank:{marginTop:19},
  rankTop:{display:"flex",justifyContent:"space-between",fontSize:14,marginBottom:8},
  track:{height:8,background:"#edf1f6",borderRadius:20,overflow:"hidden"},
  fill:{height:"100%",background:"#2479e8",borderRadius:20},
  foot:{textAlign:"center",color:"#94a3b8",fontSize:12,marginTop:28},
};
