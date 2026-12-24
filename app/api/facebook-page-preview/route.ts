import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function decodeEntities(value: string) {
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&#([0-9]+);?/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&amp;/gi, "&").replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'").replace(/&#39;/gi, "'")
    .replace(/&rsquo;/gi, "’").replace(/&lsquo;/gi, "‘")
    .replace(/&rdquo;/gi, "”").replace(/&ldquo;/gi, "“")
    .replace(/&nbsp;/gi, " ");
}

function readMeta(html: string, key: string) {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']*)["'][^>]*>`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${escaped}["'][^>]*>`, "i"),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return decodeEntities(match[1]).trim();
  }
  return "";
}

function cleanTitle(value: string) {
  return value.replace(/\s*[|·-]\s*Facebook.*$/i, "").replace(/\s*\(.*Facebook.*\).*$/i, "").trim();
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const urls = Array.isArray(body?.urls) ? body.urls.slice(0, 20) : [];
    const results = await Promise.all(urls.map(async (raw: unknown) => {
      if (typeof raw !== "string") return null;
      let url: URL;
      try { url = new URL(raw); } catch { return { url: raw, ok: false }; }
      if (url.hostname !== "facebook.com" && !url.hostname.endsWith(".facebook.com")) return { url: raw, ok: false };
      try {
        const response = await fetch(url.toString(), {
          redirect: "follow",
          headers: {
            "user-agent": "Mozilla/5.0 (compatible; SoleMarketPH/1.0; +https://sole-market-ph.vercel.app)",
            "accept": "text/html,application/xhtml+xml",
            "accept-language": "en-US,en;q=0.9",
          },
          signal: AbortSignal.timeout(15000),
          cache: "no-store",
        });
        if (!response.ok) return { url: raw, ok: false, reason: "facebook_blocked" };
        const html = (await response.text()).slice(0, 1_500_000);
        const title = cleanTitle(readMeta(html, "og:title") || readMeta(html, "twitter:title"));
        const image = readMeta(html, "og:image") || readMeta(html, "twitter:image");
        const canonical = readMeta(html, "og:url") || response.url;
        const isFacebookLogin = /log in to facebook|facebook - log in|facebook login/i.test(title);
        if (!title || isFacebookLogin) return { url: raw, ok: false, reason: "metadata_unavailable" };
        return {
          url: raw,
          ok: true,
          name: title,
          image: image.startsWith("https://") ? image : "",
          canonical: canonical.startsWith("https://www.facebook.com/") ? canonical : response.url,
        };
      } catch {
        return { url: raw, ok: false, reason: "fetch_failed" };
      }
    }));
    return NextResponse.json({ results });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
