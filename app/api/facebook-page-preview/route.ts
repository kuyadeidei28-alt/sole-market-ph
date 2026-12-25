import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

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

function metaValue(html: string, key: string) {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const property = tag.match(/(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1];
    if (property?.toLowerCase() !== key.toLowerCase()) continue;
    const content = tag.match(/content\s*=\s*["']([^"']*)["']/i)?.[1];
    if (content) return decodeEntities(content).trim();
  }
  return "";
}

function cleanTitle(value: string) {
  return decodeEntities(value)
    .replace(/\s*[|·-]\s*Facebook.*$/i, "")
    .replace(/\s*\(.*Facebook.*\).*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractContactDetails(html: string, description: string) {
  // Public Page HTML often embeds About details in JSON-LD or serialized page data,
  // not only in Open Graph descriptions. Inspect the rendered text and structured data.
  const scripts = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => decodeEntities(match[1] || ""));
  const visibleText = decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
  );
  const source = [description, ...scripts, visibleText].join(" ").replace(/\s+/g, " ");
  const phoneMatch = source.match(/(?:\+?63|0)\s?9\d{2}[\s().-]?\d{3}[\s.-]?\d{4}\b|(?:\+?63|0)\s?\d{2,3}[\s().-]?\d{3}[\s.-]?\d{4}\b/);
  // The source has already had HTML entities decoded, so match a literal ampersand.
  const categoryMatch = source.match(/(footwear store|shoe store|sneaker store|clothing store|shopping\s*&\s*retail|apparel store)/i);
  const addressMatch = source.match(/(?:streetAddress|addressLocality|addressRegion|postalCode|addressCountry)["']?\s*[:=]\s*["']([^"']{2,100})/i);
  const locationMatch = source.match(/(?:located in|based in|address|location)\s*[:：-]?\s*([^|•.]{5,120}(?:Philippines|PH|Metro Manila|Bulacan|Cavite|Laguna|Rizal|Pampanga|Cebu|Davao)?)/i);
  const location = addressMatch?.[1]?.trim() || locationMatch?.[1]?.trim().replace(/[;, ]+$/, "") || "";
  return {
    phone: phoneMatch?.[0]?.replace(/[\s().-]+/g, " ").trim() || "",
    category: categoryMatch ? categoryMatch[1].replace(/\b\w/g, (letter) => letter.toUpperCase()).replace(/&amp;/g, "&") : "",
    location,
  };
}

function usableImage(value: string) {
  return /^https:\/\//i.test(value) && !/pixel|static\.xx\.fbcdn|safe_image\.php/i.test(value);
}

async function inspectPage(raw: string) {
  const original = new URL(raw);
  const hosts = ["www.facebook.com", "m.facebook.com", "mbasic.facebook.com"];
  for (const host of hosts) {
    const target = new URL(original.toString());
    target.hostname = host;
    try {
      const response = await fetch(target.toString(), {
        redirect: "follow",
        headers: {
          "user-agent": host === "mbasic.facebook.com"
            ? "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36"
            : "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1",
          "accept": "text/html,application/xhtml+xml",
          "accept-language": "en-US,en;q=0.9",
        },
        signal: AbortSignal.timeout(9000),
        cache: "no-store",
      });
      if (!response.ok) continue;
      const html = (await response.text()).slice(0, 1_500_000);
      const title = cleanTitle(
        metaValue(html, "og:title") ||
        metaValue(html, "twitter:title") ||
        html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g, "") || ""
      );
      const image = metaValue(html, "og:image") || metaValue(html, "twitter:image") ||
        metaValue(html, "og:image:url");
      const canonical = metaValue(html, "og:url") || response.url;
      const loginPage = /log in to facebook|facebook - log in|facebook login|\blog in\b/i.test(title);
      const meaningfulTitle = title && !loginPage && !/^facebook$/i.test(title);
      const details = extractContactDetails(
        html,
        metaValue(html, "og:description") ||
        metaValue(html, "description") ||
        metaValue(html, "twitter:description")
      );
      // Keep useful public About details even when Facebook omits the OG title or image.
      if (meaningfulTitle || usableImage(image) || details.category || details.location || details.phone) {
        return {
          url: raw,
          ok: true,
          name: meaningfulTitle ? title : "",
          image: usableImage(image) ? image : "",
          canonical: canonical.startsWith("https://www.facebook.com/") ? canonical : response.url,
          ...details,
        };
      }
    } catch {
      // Try the next public Facebook host.
    }
  }
  return { url: raw, ok: false, reason: "public_metadata_unavailable" };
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
      return inspectPage(raw);
    }));
    return NextResponse.json({ results });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
