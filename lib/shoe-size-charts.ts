export type ShoeSizeDisplay = "US" | "UK" | "EU";
export type ShoeSizeGender = "Men" | "Women";

type SizeRow = { men: string; women: string; uk: string; eu: string };
type BrandChart = { source: string; rows: SizeRow[] };

const nikeRows: SizeRow[] = [
  ["3.5","5","3","35.5"],["4","5.5","3.5","36"],["4.5","6","4","36.5"],["5","6.5","4.5","37.5"],
  ["5.5","7","5","38"],["6","7.5","5.5","38.5"],["6.5","8","6","39"],["7","8.5","6","40"],
  ["7.5","9","6.5","40.5"],["8","9.5","7","41"],["8.5","10","7.5","42"],["9","10.5","8","42.5"],
  ["9.5","11","8.5","43"],["10","11.5","9","44"],["10.5","12","9.5","44.5"],["11","12.5","10","45"],
  ["11.5","13","10.5","45.5"],["12","13.5","11","46"],["12.5","14","11.5","47"],["13","14.5","12","47.5"],
  ["13.5","15","12.5","48"],["14","15.5","13","48.5"],["14.5","16","13.5","49"],["15","16.5","14","49.5"],
  ["15.5","17","14.5","50"],["16","17.5","15","50.5"],["16.5","18","15.5","51"],["17","18.5","16","51.5"],
  ["17.5","19","16.5","52"],["18","19.5","17","52.5"],["18.5","20","17.5","53"],["19","20.5","18","53.5"],
  ["19.5","21","18.5","54"],["20","21.5","19","54.5"],["20.5","22","19.5","55"],["21","22.5","20","55.5"]
].map(([men,women,uk,eu])=>({men,women,uk,eu}));

const adidasRows: SizeRow[] = [
  ["4","5","3.5","36"],["4.5","5.5","4","36 2/3"],["5","6","4.5","37 1/3"],["5.5","6.5","5","38"],
  ["6","7","5.5","38 2/3"],["6.5","7.5","6","39 1/3"],["7","8","6.5","40"],["7.5","8.5","7","40 2/3"],
  ["8","9","7.5","41 1/3"],["8.5","9.5","8","42"],["9","10","8.5","42 2/3"],["9.5","10.5","9","43 1/3"],
  ["10","11","9.5","44"],["10.5","11.5","10","44 2/3"],["11","12","10.5","45 1/3"],["11.5","12.5","11","46"],
  ["12","13","11.5","46 2/3"],["12.5","13.5","12","47 1/3"],["13","14","12.5","48"],["13.5","14.5","13","48 2/3"],
  ["14","15","13.5","49 1/3"],["14.5","15.5","14","50"],["15","--","14.5","50 2/3"],["16","--","15","51 1/3"],
  ["17","--","16","52 2/3"],["18","--","17","53 1/3"],["19","--","18","54 2/3"],["20","--","19","55 2/3"]
].map(([men,women,uk,eu])=>({men,women,uk,eu}));


const salomonRows: SizeRow[] = [
  ["4","5","3.5","36"],["4.5","5.5","4","36 2/3"],["5","6","4.5","37 1/3"],["5.5","6.5","5","38"],
  ["6","7","5.5","38 2/3"],["6.5","7.5","6","39 1/3"],["7","8","6.5","40"],["7.5","8.5","7","40 2/3"],
  ["8","9","7.5","41 1/3"],["8.5","9.5","8","42"],["9","10","8.5","42 2/3"],["9.5","10.5","9","43 1/3"],
  ["10","11","9.5","44"],["10.5","11.5","10","44 2/3"],["11","12","10.5","45 1/3"],["11.5","12.5","11","46"],
  ["12","13","11.5","46 2/3"],["12.5","13.5","12","47 1/3"],["13","14","12.5","48"],["13.5","14.5","13","48 2/3"],
  ["14","15","13.5","49 1/3"],["14.5","15.5","14","50"],["15","16","14.5","50 2/3"]
].map(([men,women,uk,eu])=>({men,women,uk,eu}));

export const shoeSizeCharts: Record<string, BrandChart> = {
  Nike: { source: "https://www.nike.com/ph/size-fit/unisex-footwear-mens-based", rows: nikeRows },
  Jordan: { source: "https://www.nike.com/ph/size-fit/unisex-footwear-mens-based", rows: nikeRows },
  adidas: { source: "https://www.adidas.com/us/help/size_charts/shoes/", rows: adidasRows },
  Salomon: { source: "https://www.salomon.com/en-us/sizingchart?category=unisex-footwear&gender=men", rows: salomonRows }
};

export function formatBrandDisplaySize(value: string | null): string | null {
  if (!value) return null;
  const match = value.match(/^(\\d+)\\s+(1|2)\\/3$/);
  if (!match) return value;
  const whole = Number(match[1]);
  const fraction = match[2] === "1" ? 1 / 3 : 2 / 3;
  return (whole + fraction).toFixed(2);
}

export function getBrandSizeSource(brand: string): string | null {
  return shoeSizeCharts[brand]?.source ?? null;
}

export function convertBrandSize(brand: string, gender: ShoeSizeGender, original: string, display: ShoeSizeDisplay): string | null {
  if (display === "US") return original;
  const chart = shoeSizeCharts[brand];
  if (!chart) return null;
  const row = chart.rows.find(item => item[gender.toLowerCase() as "men" | "women"] === original);
  if (!row) return null;
  const value = display === "UK" ? row.uk : row.eu;
  return value === "--" ? null : value;
}
