export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);

type ShoeIdentification = {
  brand: string;
  model: string;
  keywords: string[];
};

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return Response.json({ error: "Visual search is not configured yet. Please try again later." }, { status: 503 });
    }

    const formData = await request.formData();
    const image = formData.get("image");
    if (!(image instanceof File)) {
      return Response.json({ error: "Please select a shoe photo first." }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(image.type)) {
      return Response.json({ error: "Unsupported image format. Use JPG, PNG, WEBP, or HEIC." }, { status: 415 });
    }
    if (image.size <= 0 || image.size > MAX_IMAGE_BYTES) {
      return Response.json({ error: "Image must be 4 MB or smaller." }, { status: 413 });
    }

    const formData = await request.formData();
    const image = formData.get("image");
    if (!(image instanceof File)) {
      return Response.json({ error: "Please select a shoe photo first." }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(image.type)) {
      return Response.json({ error: "Unsupported image format. Use JPG, PNG, WEBP, or HEIC." }, { status: 415 });
    }
    if (image.size <= 0 || image.size > MAX_IMAGE_BYTES) {
      return Response.json({ error: "Image must be 4 MB or smaller." }, { status: 413 });
    }

    const rawCandidates = formData.get("candidates");
    let candidates: Array<{ id: string; imageUrl: string }> = [];
    try {
      const parsed = JSON.parse(typeof rawCandidates === "string" ? rawCandidates : "[]");
      if (Array.isArray(parsed)) {
        candidates = parsed.slice(0, 12).filter((item): item is { id: string; imageUrl: string } =>
          item && typeof item.id === "string" && typeof item.imageUrl === "string" &&
          item.id.length <= 100 && item.imageUrl.length <= 2048
        );
      }
    } catch {
      return Response.json({ error: "Could not read marketplace products for visual matching." }, { status: 400 });
    }
    if (!candidates.length) {
      return Response.json({ error: "There are no product photos available to compare yet." }, { status: 404 });
    }

    const inputImage = Buffer.from(await image.arrayBuffer()).toString("base64");
    const candidateParts = await Promise.all(candidates.map(async (candidate, index) => {
      try {
        const url = new URL(candidate.imageUrl);
        if (url.protocol !== "https:" || url.hostname !== "wkyvumtdlikosgytyydv.supabase.co") return null;
        const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (!response.ok) return null;
        const contentType = response.headers.get("content-type") || "";
        if (!["image/jpeg", "image/png", "image/webp"].includes(contentType.split(";")[0])) return null;
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (!bytes.length || bytes.length > 2 * 1024 * 1024) return null;
        return {
          index,
          id: candidate.id,
          part: { inline_data: { mime_type: contentType.split(";")[0], data: Buffer.from(bytes).toString("base64") } }
        };
      } catch {
        return null;
      }
    }));
    const usable = candidateParts.filter((item): item is NonNullable<typeof item> => item !== null);
    if (!usable.length) {
      return Response.json({ error: "Marketplace product photos could not be loaded for comparison." }, { status: 502 });
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;
    const requestBody = JSON.stringify({
      contents: [{
        parts: [
          { text: "REFERENCE SHOE PHOTO. Identify the exact sneaker model and compare it visually with the candidate product photos that follow." },
          { inline_data: { mime_type: image.type, data: inputImage } },
          { text: "CANDIDATE PRODUCT PHOTOS. Each photo is labelled by its candidate index in the text before it. Compare shoe silhouette, panel layout, sole, swoosh/logo placement, toe shape, and other visible construction. Do not use product titles or spelling to decide. Return ONLY JSON: { \"brand\": string, \"model\": string, \"ranked\": [{\"index\": number, \"similarity\": number}] }. Include only visually similar shoes, best first. Similarity is 0-100. Do not rank unrelated shoes." },
          ...usable.flatMap(item => [{ text: `Candidate index ${item.index}` }, item.part])
        ]
      }],
      generationConfig: { temperature: 0.1, maxOutputTokens: 260, responseMimeType: "application/json" }
    });

    let geminiResponse: Response | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        geminiResponse = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(11500),
          body: requestBody
        });
      } catch (error) {
        if (attempt === 0 && error instanceof Error && error.name === "TimeoutError") {
          await new Promise(resolve => setTimeout(resolve, 700));
          continue;
        }
        throw error;
      }
      if (geminiResponse.ok || ![429, 500, 502, 503, 504].includes(geminiResponse.status) || attempt === 1) break;
      await new Promise(resolve => setTimeout(resolve, 900));
    }
    if (!geminiResponse) {
      return Response.json({ error: "Gemini did not respond. Please try again shortly." }, { status: 503 });
    }

    if (!geminiResponse.ok) {
      const providerError = await geminiResponse.json().catch(() => null);
      const message = providerError?.error?.message;
      console.error("Gemini visual search request failed:", geminiResponse.status, message || "Unknown provider error");
      if (geminiResponse.status === 429) return Response.json({ error: "Free AI search limit reached for now. Please try again later." }, { status: 429 });
      if (geminiResponse.status === 503 || geminiResponse.status === 504) return Response.json({ error: "Gemini is busy right now. Please wait a few seconds and try again." }, { status: 503 });
      if (geminiResponse.status === 400 || geminiResponse.status === 403) return Response.json({ error: "Gemini could not process this photo. Please try another image." }, { status: 502 });
      return Response.json({ error: "AI visual search is temporarily unavailable. Please try again." }, { status: 502 });
    }

    const payload = await geminiResponse.json();
    const responseText = payload?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("").trim();
    if (!responseText) return Response.json({ error: "No shoe details were returned. Try a clearer photo." }, { status: 502 });

    let identified: { brand?: string; model?: string; ranked?: Array<{ index: number; similarity: number }> };
    try {
      identified = JSON.parse(responseText);
    } catch {
      console.error("Gemini returned invalid visual-search JSON.");
      return Response.json({ error: "Could not read the visual matches. Please try again." }, { status: 502 });
    }

    const ranked = Array.isArray(identified.ranked)
      ? identified.ranked
          .filter(item => Number.isInteger(item.index) && item.index >= 0 && item.index < candidates.length && Number(item.similarity) >= 45)
          .sort((a, b) => Number(b.similarity) - Number(a.similarity))
          .slice(0, 12)
          .map(item => ({ id: candidates[item.index].id, similarity: Math.max(0, Math.min(100, Number(item.similarity))) }))
      : [];

    return Response.json({
      brand: typeof identified.brand === "string" ? identified.brand.slice(0, 60) : "",
      model: typeof identified.model === "string" ? identified.model.slice(0, 100) : "",
      ranked
    });
  } catch (error) {
    console.error("Visual shoe search error:", error instanceof Error ? error.message : "Unknown error");
    return Response.json({ error: "Visual search failed. Please check your connection and try again." }, { status: 500 });
  }
}
