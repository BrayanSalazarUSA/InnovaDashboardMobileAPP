const DEFAULT_BUCKET_URL = "https://innova-bucket.s3.amazonaws.com";

export function resolveProfileImageUrl(image) {
  if (typeof image !== "string" || !image.trim()) return undefined;
  const path = image.trim();
  if (/^https?:\/\//i.test(path)) return path;
  if (/^[a-z][a-z\d+.-]*:/i.test(path)) return undefined;

  const bucket = process.env.EXPO_PUBLIC_BUCKET?.trim() || DEFAULT_BUCKET_URL;
  return `${bucket.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

export function profileInitials(name) {
  const parts = typeof name === "string" ? name.trim().split(/\s+/).filter(Boolean) : [];
  if (!parts.length) return "?";
  const first = Array.from(parts[0])[0];
  const last = parts.length > 1 ? Array.from(parts[parts.length - 1])[0] : "";
  return `${first}${last}`.toLocaleUpperCase("es");
}
