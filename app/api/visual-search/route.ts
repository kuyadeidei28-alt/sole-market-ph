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

    const imageBase64 = Buffer.from(await image.arrayBuffer()).toString("base64");
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;
    const requestBody = JSON.stringify({
      contents: [{
        parts: [
          {
            inline_data: {
              mime_type: image.type,
              data: imageBase64
            }
          },
          {
            text: "Identify the sneaker in this photo for a shoe marketplace search. Return only valid JSON with exactly these fields: brand (string, empty if uncertain), model (string, empty if uncertain), keywords (array of 3 to 6 short distinctive visual or product search terms). Do not guess an exact model or brand if it is not clearly identifiable. Do not include colors or generic words like shoe, sneaker, footwear unless needed to distinguish the item."
          }
        ]
      }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 160,
        responseMimeType: "application/json"
      }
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
      if (geminiResponse.status === 429) {
        return Response.json({ error: "Free AI search limit reached for now. Please try again later." }, { status: 429 });
      }
      if (geminiResponse.status === 503 || geminiResponse.status === 504) {
        return Response.json({ error: "Gemini is busy right now. Please wait a few seconds and try again." }, { status: 503 });
      }
      if (geminiResponse.status === 400 || geminiResponse.status === 403) {
        return Response.json({ error: "Gemini could not process this photo. Please try another image." }, { status: 502 });
      }
      return Response.json({ error: "AI visual search is temporarily unavailable. Please try again." }, { status: 502 });
    }

    const payload = await geminiResponse.json();
    const text = payload?.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text || "")
      .join("")
      .trim();
    if (!text) {
      return Response.json({ error: "No shoe details were returned. Try a clearer photo." }, { status: 502 });
    }

    let identified: ShoeIdentification;
    try {
      identified = JSON.parse(text) as ShoeIdentification;
    } catch {
      console.error("Gemini returned invalid visual-search JSON.");
      return Response.json({ error: "Could not read the shoe details. Please try again." }, { status: 502 });
    }

    return Response.json({
      brand: typeof identified.brand === "string" ? identified.brand.slice(0, 60) : "",
      model: typeof identified.model === "string" ? identified.model.slice(0, 100) : "",
      keywords: Array.isArray(identified.keywords)
        ? identified.keywords.filter((value): value is string => typeof value === "string").slice(0, 6).map(value => value.slice(0, 40))
        : []
    });
  } catch (error) {
    console.error("Visual shoe search error:", error instanceof Error ? error.message : "Unknown error");
    return Response.json({ error: "Visual search failed. Please check your connection and try again." }, { status: 500 });
  }
}
