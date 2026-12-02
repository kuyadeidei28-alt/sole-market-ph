"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type DailyActivity = {
  day: string;
  page_views: number;
  searches: number;
  product_views: number;
};

type TopSearch = { term: string; count: number };

type AnalyticsData = {
  page_views: number;
  unique_visitors: number;
  searches: number;
  product_views: number;
  daily_activity: DailyActivity[];
  top_searches: TopSearch[];
};

const emptyAnalytics: AnalyticsData = {
  page_views: 0,
  unique_visitors: 0,
  searches: 0,
  product_views: 0,
  daily_activity: [],
  top_searches: []
};

export default function AdminAnalyticsPage() {
  const router = useRouter();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AnalyticsData>(emptyAnalytics);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async () => {
    if (!supabase) {
      setError("Supabase connection is unavailable.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session?.user) {
        router.replace("/login");
        return;
      }

      const { data: adminCheck, error: adminError } = await supabase.rpc("is_sole_market_admin");
      if (adminError || adminCheck !== true) {
        setError("This page is available to SOLE MARKET PH administrators only.");
        setData(emptyAnalytics);
        return;
      }

      const { data: result, error: analyticsError } = await supabase.rpc("admin_get_marketplace_analytics", { p_days: days });
      if (analyticsError) throw analyticsError;
      const row = Array.isArray(result) ? result[0] : result;
      if (row) {
        setData({
          page_views: Number(row.page_views || 0),
          unique_visitors: Number(row.unique_visitors || 0),
          searches: Number(row.searches || 0),
          product_views: Number(row.product_views || 0),
          daily_activity: Array.isArray(row.daily_activity) ? row.daily_activity : [],
          top_searches: Array.isArray(row.top_searches) ? row.top_searches : []
        });
      } else {
        setData(emptyAnalytics);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load marketplace analytics.");
    } finally {
      setLoading(false);
    }
  }, [days, router]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const maxViews = Math.max(1, ...data.daily_activity.map(item => Number(item.page_views || 0)));

  return (
    <main className="analytics-page">
      <div className="analytics-shell">
        <header className="analytics-header">
          <div>
            <span className="analytics-kicker">SOLE MARKET PH · MANAGEMENT CONSOLE</span>
            <h1>Marketplace Analytics</h1>
            <p>Actual visits, searches, and product interactions recorded by the marketplace.</p>
          </div>
          <div className="analytics-actions">
            <Link href="/admin" className="analytics-back">← Admin Dashboard</Link>
            <button type="button" onClick={() => void loadAnalytics()} disabled={loading}>↻ Refresh</button>
          </div>
        </header>

        <section className="analytics-toolbar">
          <div><strong>Reporting period</strong><span>Anonymous session-based activity</span></div>
          <div className="analytics-periods" aria-label="Reporting period">
            {[7, 30, 90].map(value => (
              <button key={value} type="button" className={days === value ? "active" : ""} onClick={() => setDays(value)}>{value} days</button>
            ))}
          </div>
        </section>

        {error && <div className="analytics-error" role="alert">{error}</div>}

        <section className="analytics-stats">
          {[
            { label: "PAGE VIEWS", value: data.page_views, note: "Marketplace page loads", icon: "◫" },
            { label: "UNIQUE VISITORS", value: data.unique_visitors, note: "Anonymous browser sessions", icon: "◎" },
            { label: "SEARCHES", value: data.searches, note: "Searches with 2+ characters", icon: "⌕" },
            { label: "PRODUCT VIEWS", value: data.product_views, note: "Product title interactions", icon: "◇" }
          ].map(item => (
            <article className="analytics-stat" key={item.label}>
              <span className="analytics-stat-icon">{item.icon}</span>
              <span className="analytics-stat-label">{item.label}</span>
              <strong>{item.value.toLocaleString("en-PH")}</strong>
              <small>{item.note}</small>
            </article>
          ))}
        </section>

        <section className="analytics-panel">
          <div className="analytics-panel-heading">
            <div><h2>Daily Marketplace Activity</h2><p>Page views and searches over the selected period</p></div>
            <span>{days} DAYS</span>
          </div>
          {loading ? <p className="analytics-empty">Loading analytics…</p> : data.daily_activity.length === 0 ? <p className="analytics-empty">No activity has been recorded yet. New visits will appear here.</p> : (
            <div className="analytics-chart" style={{ gridTemplateColumns: `repeat(${Math.max(1, data.daily_activity.length)}, minmax(22px, 1fr))` }} role="img" aria-label="Daily page views bar chart">
              {data.daily_activity.map(item => (
                <div className="analytics-bar-column" key={item.day} title={`${item.day}: ${item.page_views} page views, ${item.searches} searches`}>
                  <strong>{item.page_views}</strong>
                  <div className="analytics-bar-track"><span style={{ height: `${Math.max(3, Number(item.page_views) / maxViews * 100)}%` }} /></div>
                  <small>{new Date(item.day + "T00:00:00").toLocaleDateString("en-PH", { month: "short", day: "numeric" })}</small>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="analytics-panel">
          <div className="analytics-panel-heading">
            <div><h2>Top Search Terms</h2><p>Most common marketplace searches</p></div>
          </div>
          {loading ? <p className="analytics-empty">Loading search terms…</p> : data.top_searches.length === 0 ? <p className="analytics-empty">No search activity recorded yet.</p> : (
            <div className="analytics-search-list">
              {data.top_searches.map((item,index) => (
                <div className="analytics-search-row" key={item.term}>
                  <span className="analytics-search-rank">{index + 1}</span>
                  <strong>{item.term}</strong>
                  <span>{Number(item.count).toLocaleString("en-PH")} searches</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <p className="analytics-footnote">Analytics are anonymous and session-based. They do not identify visitors by name, email, IP address, or account ID. Counts start from the date tracking was enabled.</p>
      </div>

      <style jsx>{`
        .analytics-page{min-height:100vh;background:#f3f6fb;padding:28px 18px 60px;color:#152238;font-family:Inter,Arial,sans-serif}
        .analytics-shell{max-width:1180px;margin:0 auto}
        .analytics-header{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;flex-wrap:wrap;margin-bottom:24px}
        .analytics-kicker{font-size:10px;font-weight:900;letter-spacing:1.8px;color:#1267c8}
        h1{margin:8px 0;font-size:32px;letter-spacing:-1px}
        .analytics-header p,.analytics-panel-heading p{margin:0;color:#68778d;font-size:13px}
        .analytics-actions{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
        .analytics-actions a,.analytics-actions button{display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:9px 14px;border:1px solid #d7e1ef;border-radius:10px;background:#fff;color:#175fb6;text-decoration:none;font-size:12px;font-weight:800;cursor:pointer}
        .analytics-actions button{background:#075ce5;border-color:#075ce5;color:#fff}
        .analytics-toolbar{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:16px 18px;background:#fff;border:1px solid #e2e8f0;border-radius:15px;margin-bottom:16px}
        .analytics-toolbar>div:first-child{display:grid;gap:4px}.analytics-toolbar strong{font-size:13px}.analytics-toolbar span{font-size:11px;color:#7b8798}
        .analytics-periods{display:flex;gap:6px}.analytics-periods button{border:1px solid #dce4ef;border-radius:9px;background:#f8fafc;color:#53647c;padding:8px 12px;font-size:12px;font-weight:800}.analytics-periods button.active{background:#eaf3ff;border-color:#8bbcff;color:#075ce5}
        .analytics-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px;margin-bottom:16px}
        .analytics-stat{display:flex;flex-direction:column;align-items:flex-start;gap:8px;min-width:0;padding:19px;background:#fff;border:1px solid #e2e8f0;border-radius:15px;box-shadow:0 4px 15px rgba(20,40,80,.035)}
        .analytics-stat-icon{display:grid;place-items:center;width:35px;height:35px;border-radius:10px;background:#eaf3ff;color:#075ce5;font-size:20px}
        .analytics-stat-label{font-size:10px;font-weight:900;letter-spacing:1px;color:#69788d}.analytics-stat strong{font-size:29px;line-height:1.1;letter-spacing:-.8px}.analytics-stat small{font-size:11px;color:#8a96a7;line-height:1.4}
        .analytics-panel{padding:20px;background:#fff;border:1px solid #e2e8f0;border-radius:16px;margin-bottom:16px;box-shadow:0 4px 15px rgba(20,40,80,.035)}
        .analytics-panel-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:18px}.analytics-panel-heading h2{margin:0 0 5px;font-size:18px;letter-spacing:-.3px}.analytics-panel-heading>span{font-size:10px;font-weight:900;letter-spacing:1px;color:#075ce5;background:#eef5ff;padding:6px 9px;border-radius:7px}
        .analytics-chart{display:grid;grid-template-columns:repeat(30,minmax(16px,1fr));gap:6px;overflow-x:auto;padding:4px 0 8px}
        .analytics-bar-column{display:flex;flex-direction:column;align-items:center;gap:6px;min-width:16px;height:170px}.analytics-bar-column strong{font-size:9px;color:#718096;font-weight:700}.analytics-bar-track{display:flex;align-items:flex-end;justify-content:center;width:100%;height:120px;background:#f1f5f9;border-radius:6px 6px 3px 3px;overflow:hidden}.analytics-bar-track span{display:block;width:70%;min-height:3px;background:linear-gradient(180deg,#43a3ff,#075ce5);border-radius:5px 5px 2px 2px}.analytics-bar-column small{font-size:9px;color:#718096;white-space:nowrap}
        .analytics-search-list{display:grid;gap:0}.analytics-search-row{display:grid;grid-template-columns:28px minmax(0,1fr) auto;align-items:center;gap:10px;padding:12px 0;border-top:1px solid #edf1f6}.analytics-search-rank{display:grid;place-items:center;width:25px;height:25px;border-radius:8px;background:#eff6ff;color:#075ce5;font-size:11px;font-weight:900}.analytics-search-row strong{font-size:13px;overflow-wrap:anywhere}.analytics-search-row>span:last-child{font-size:11px;color:#7a8799;white-space:nowrap}
        .analytics-empty{padding:20px 0;color:#8793a4;font-size:13px;text-align:center}.analytics-error{padding:13px 15px;margin-bottom:16px;background:#fff0f0;color:#a61b2b;border:1px solid #ffd6dc;border-radius:11px;font-size:13px}
        .analytics-footnote{color:#8793a4;font-size:11px;line-height:1.6;margin:14px 2px}
        @media(max-width:760px){.analytics-page{padding:18px 12px 46px}h1{font-size:26px}.analytics-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.analytics-stat{padding:15px}.analytics-stat strong{font-size:25px}.analytics-chart{grid-template-columns:repeat(30,minmax(22px,1fr));gap:5px}.analytics-panel{padding:16px}}
      `}</style>
    </main>
  );
}
