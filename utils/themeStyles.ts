/** Dark color roles for the existing operational surfaces. Solid action colors and
 * media backdrops stay intact; light surfaces, labels and outlines get dark roles. */
export const DARK_COLORS = {
  background: "#0C1422",
  surface: "#152238",
  raised: "#1C2D43",
  ink: "#E8EDF5",
  muted: "#AAB9CD",
  border: "#637A95",
  gold: "#E0B035",
  blue: "#7CC4FF",
  error: "#FFA7A7",
  success: "#8BDBAF",
};

const MUTED_LABELS = new Set([
  "#536476", "#514a3b", "#6a5f3b", "#5a5446", "#5b6472", "#64748b",
  "#6b7280", "#7a7464", "#8a7355", "#8b7355", "#827a68", "#746f64",
  "#756b55", "#685f4a", "#9a8a63", "#b7a87f", "#8a7433",
]);

type ColorRole = "foreground" | "background" | "border";

export function darkColor(value: string, role: ColorRole = "foreground"): string {
  const named: Record<string, string> = { white: "#ffffff", black: "#000000", green: "#008000", red: "#ff0000", blue: "#0000ff", gray: "#808080" };
  let hex = named[value.toLowerCase()] || value;
  if (/^#[\da-f]{3}$/i.test(hex)) hex = "#" + hex.slice(1).split("").map((c) => c + c).join("");
  if (!/^#[\da-f]{6}([\da-f]{2})?$/i.test(hex)) return value;
  if (role === "foreground" && MUTED_LABELS.has(hex.toLowerCase())) return DARK_COLORS.muted;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const chroma = max - min;
  const hue = chroma === 0 ? 0 : ((max === r ? (g - b) / chroma : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4) * 60 + 360) % 360;
  const neutral = chroma < 0.13;
  const warm = hue >= 25 && hue < 75;
  const red = hue < 25 || hue >= 335;
  const green = hue >= 75 && hue < 175;
  const purple = hue >= 250 && hue < 335;
  const alpha = hex.slice(7);
  let result: string;
  if (role === "background") {
    if (lightness < 0.65 && !alpha) return value; // Solid actions and camera/video surfaces.
    if (alpha) return value;
    if (lightness > 0.97 && neutral) result = DARK_COLORS.surface;
    else if (neutral || (warm && lightness > 0.93)) result = lightness > 0.94 ? DARK_COLORS.background : DARK_COLORS.raised;
    else result = warm ? "#332B19" : red ? "#3B222D" : green ? "#18372F" : purple ? "#2A2945" : "#192F49";
  } else if (role === "border") {
    result = neutral || lightness > 0.65 ? DARK_COLORS.border : warm ? "#A78A46" : red ? "#B96572" : green ? "#4D9C78" : "#5486B3";
  } else {
    if (lightness > 0.82) return value; // White labels on solid buttons and media overlays.
    result = neutral || lightness < 0.18 ? (lightness < 0.32 ? DARK_COLORS.ink : DARK_COLORS.muted) : warm ? DARK_COLORS.gold : red ? DARK_COLORS.error : green ? DARK_COLORS.success : purple ? "#C1B4FF" : DARK_COLORS.blue;
  }
  return result + alpha;
}

/** Keeps layout, arrays, transforms and callbacks intact while resolving color roles. */
export function resolveThemeStyle<T>(style: T, dark: boolean): T {
  if (!dark || !style) return style;
  if (Array.isArray(style)) return style.map((item) => resolveThemeStyle(item, dark)) as T;
  if (typeof style === "function") return ((...args: unknown[]) => resolveThemeStyle((style as Function)(...args), dark)) as T;
  if (typeof style !== "object") return style;
  const result = { ...style } as Record<string, unknown>;
  const solidBackground = typeof result.backgroundColor === "string" &&
    darkColor(result.backgroundColor, "background") === result.backgroundColor &&
    /^#[\da-f]{3,6}$/i.test(result.backgroundColor);
  for (const [key, value] of Object.entries(result)) {
    if (typeof value !== "string") continue;
    if (key === "backgroundColor") result[key] = darkColor(value, "background");
    else if (/^border.*Color$/.test(key)) result[key] = darkColor(value, "border");
    else if ((key === "color" && !solidBackground) || key === "textDecorationColor" || key === "tintColor") result[key] = darkColor(value);
  }
  return result as T;
}
