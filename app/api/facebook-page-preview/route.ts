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
  const tags = html.match(/<meta\\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const property = tag.match(/(?:property|name)\\s*=\\s*["']([^"']+)["']/i)?.[1];
    if (property?.toLowerCase() !== key.toLowerCase()) continue;
    const content = tag.match(/content\\s*=\\s*["']([^"']*)["']/i)?.[1];
    if (content) return decodeEntities(content).trim();
  }
  return "";
}

function cleanTitle(value: string) {
  return decodeEntities(value)
    .replace(/\\s*[|·-]\\s*Facebook.*$/i, "")
    .replace(/\\s*\\(.*Facebook.*\\).*$/i, "")
    .replace(/\\s+/g, " ")
    .trim();
}

async function fetchPreview(raw: string) {
  const original = new URL(raw);
  const hosts = ["www.facebook.com", "m.facebook.com", "mbasic.facebook.com"];
  for (const host of hosts) {
    try {
      const candidate = new URL(original.pathname + original.search, `https://${host}`);
      const response = await fetch(candidate.toString(), {
        redirect: "follow",
        headers: {
          "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
          "accept": "text/html,application/xhtml+xml",
          "accept-language": "en-US,en;q=0.9",
        },
        signal: AbortSignal.timeout(12000),
        cache: "no-store",
      });
      if (!response.ok) continue;
      const html = (await response.text()).slice(0, 1_500_000);
      const title = cleanTitle(readMeta(html, "og:title") || readMeta(html, "twitter:title"));
      const image = readMeta(html, "og:image") || readMeta(html, "twitter:image");
      const canonical = readMeta(html, "og:url") || response.url;
      const loginPage = /log in to facebook|facebook - log in|facebook login/i.test(title);
      if (!title || loginPage) continue;
      return {
        ok: true,
        name: title,
        image: image.startsWith("https://") ? image : "",
        canonical: canonical.startsWith("https://www.facebook.com/") ? canonical : response.url,
      };
    } catch {
      // Try Facebook's alternate public hosts before reporting unavailable metadata.
    }
  }
  return { ok: false, reason: "metadata_unavailable" };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const urls = Array.isArray(body?.urls) ? body.urls.slice(0, 20) : [];
    const results = await Promise.all(urls.map(async (raw: unknown) => {
      if (typeof raw !== "string") return null;
      let url: URL;
      try { url = new URL(raw); } catch { return { url: raw, ok: false }; }
      if (url.hostname !== "facebook.com" && !url.hostname.endsWith(".facebook.com")) {
        return { url: raw, ok: false };
      }
      try {
        return { url: raw, ...(await fetchPreview(raw)) };
      } catch {
        return { url: raw, ok: false, reason: "fetch_failed" };
      }
    }));
    return NextResponse.json({ results });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
