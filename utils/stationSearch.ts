function normalizeStation(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Numeric searches match the PC number, so 1 does not also show 12 or 21. */
export function matchesStation(query: string, ...names: (string | undefined)[]) {
  const search = normalizeStation(query);
  if (!search) return true;
  return names.some((name) => {
    const normalized = normalizeStation(name || "");
    if (/^\d+$/.test(search)) {
      return (normalized.match(/\d+/g) || []).some((number) => Number(number) === Number(search));
    }
    return normalized.includes(search);
  });
}

export function compareStations(a: string, b: string) {
  return a.localeCompare(b, "es", { numeric: true, sensitivity: "base" });
}

/** Ordena los monitores por numero aunque sus codigos tengan variantes. */
export function compareStationChips(a: string, b: string) {
  const monitorNumber = (name: string) => {
    const match = normalizeStation(name).match(/^innmonit(?:oring|or|o|r)?(\d+)$/);
    return match ? Number(match[1]) : null;
  };
  const first = monitorNumber(a);
  const second = monitorNumber(b);
  if (first !== null && second !== null) {
    return first - second || compareStations(a, b);
  }
  if (first !== null) return -1;
  if (second !== null) return 1;
  return compareStations(a, b);
}
