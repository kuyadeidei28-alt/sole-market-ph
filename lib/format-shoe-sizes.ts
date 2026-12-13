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
    let runStep: number | null = null;
    const flushRun = () => {
      if (run.length >= 3) {
        displayValues.push(`${run[0]}–${run[run.length - 1]}`);
      } else {
        displayValues.push(...run.map(String));
      }
      run = [];
      runStep = null;
    };

    for (const value of sorted) {
      if (!/^\d+(?:\.\d+)?$/.test(value)) {
        flushRun();
        displayValues.push(value);
        continue;
      }
      const numeric = Number(value);
      if (run.length) {
        const previous = run[run.length - 1];
        const difference = numeric - previous;
        const validStep = Math.abs(difference - 0.5) < 1e-8 ||
          (Math.abs(difference - 1) < 1e-8 && Number.isInteger(previous) && Number.isInteger(numeric));
        if (!validStep || (runStep !== null && Math.abs(difference - runStep) > 1e-8)) flushRun();
        else if (runStep === null) runStep = difference;
      }
      run.push(numeric);
    }
    flushRun();

    return { system, values: displayValues };
  }).filter((group) => group.values.length > 0);
}
