export type PHCityMunicipality = {
  name: string;
  province: string;
  region: string;
};

function readName(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (value && typeof value === "object" && "name" in value) {
    return String((value as { name?: unknown }).name || "").trim();
  }
  return "";
}

export function normalizeLocationName(value: string): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\\u0300-\\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/^(city of|municipality of the|municipality of|city|municipality)\\s+/i, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\\s+/g, " ");
}

export async function fetchPHCityMunicipalities(): Promise<PHCityMunicipality[]> {
  const response = await fetch("https://psgc.cloud/api/v2/cities-municipalities");
  if (!response.ok) throw new Error("Unable to load the official Philippine city and municipality list.");
  const payload: unknown = await response.json();
  const rows = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object" && "data" in payload && Array.isArray((payload as { data?: unknown }).data)
      ? (payload as { data: unknown[] }).data
      : [];

  const locations = rows.map((value: unknown) => {
    const item = value && typeof value === "object" ? value as Record<string, unknown> : {};
    const name = readName(item.name);
    const region = readName(item.region);
    const rawProvince = readName(item.province);
    const isMetroManila = /national capital region|\\bncr\\b/i.test(region) || /national capital region|\\bncr\\b/i.test(rawProvince);
    const province = isMetroManila ? "Metro Manila" : rawProvince;
    return { name, province, region: isMetroManila ? "National Capital Region" : region };
  }).filter((item: PHCityMunicipality) => item.name && item.province);

  if (!locations.length) throw new Error("The official Philippine location list returned no usable entries.");
  return locations;
}
