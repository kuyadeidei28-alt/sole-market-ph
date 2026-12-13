export type FormattedSizeGroup = { system: string; values: string[] };

/**
 * Formats stored shoe sizes for display only. The original database value is
 * never modified, so sellers' exact selected sizes remain intact.
 *
 * Consecutive integer-only runs use a step of 1; groups containing half sizes
 * use a step of 0.5. Runs of three or more values become a compact range.
 */
export function formatSizeGroups(sizeValue: string | null | undefined): FormattedSizeGroup[] {
  if (!sizeValue?.trim()) return [];

  return sizeValue.split("|").map((part) => {
    const [rawSystem, ...rawValues] = part.split(":");
    const system = rawValues.length ? rawSystem.trim() : "Sizes";
    const sourceValues = (rawValues.length ? rawValues.join(":") : part)
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);

    const numericValues = sourceValues
      .filter((value) => /^\d+(?:\.\d+)?$/.test(value))
      .map(Number);
    const hasHalfSizes = numericValues.some((value) => Math.abs(value * 2 - Math.round(value * 2)) < 1e-8 && Math.abs(value - Math.round(value)) > 1e-8);
    const step = hasHalfSizes ? 0.5 : 1;
    const sorted = Array.from(new Set(sourceValues)).sort((a, b) => {
      const aNumeric = /^\d+(?:\.\d+)?$/.test(a);
      const bNumeric = /^\d+(?:\.\d+)?$/.test(b);
      if (aNumeric && bNumeric) return Number(a) - Number(b);
      if (aNumeric) return -1;
      if (bNumeric) return 1;
      return a.localeCompare(b);
    });

    const displayValues: string[] = [];
    let run: number[] = [];
    const flushRun = () => {
      if (run.length >= 3) {
        displayValues.push(`${run[0]}–${run[run.length - 1]}`);
      } else {
        displayValues.push(...run.map(String));
      }
      run = [];
    };

    for (const value of sorted) {
      if (!/^\d+(?:\.\d+)?$/.test(value)) {
        flushRun();
        displayValues.push(value);
        continue;
      }
      const numeric = Number(value);
      if (run.length && Math.abs(numeric - run[run.length - 1] - step) > 1e-8) flushRun();
      run.push(numeric);
    }
    flushRun();

    return { system, values: displayValues };
  }).filter((group) => group.values.length > 0);
}
