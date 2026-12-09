// Deterministic generative cover for assets without a preview image.
import type { Media } from "../lib/api";
import { previewUrl } from "../lib/api";

function seed(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507)), (h >>> 0) / 4294967296);
}

export function Art({ id, preview, label }: { id: string; preview?: Media | null; label?: string }) {
  const url = previewUrl(preview);
  if (url && preview?.mime.startsWith("image/")) return <img className="art" src={url} alt={label || ""} loading="lazy" />;
  if (url && preview?.mime.startsWith("video/"))
    return <video className="art" src={url} muted loop playsInline autoPlay preload="metadata" />;
  const r = seed(id);
  const lines = Array.from({ length: 26 }, (_, i) => {
    const y = 8 + i * 3.4;
    const amp = 2 + r() * 9;
    const ph = r() * 6.28;
    const d = Array.from({ length: 21 }, (_, k) => {
      const x = k * 5;
      return `${k ? "L" : "M"}${x},${(y + Math.sin(k * 0.55 + ph) * amp * Math.sin((i / 26) * 3.14)).toFixed(2)}`;
    }).join(" ");
    return <path key={i} d={d} stroke={i % 7 === 3 ? "#c6ff45" : "rgba(237,241,230,.28)"} strokeWidth={i % 7 === 3 ? 0.7 : 0.35} fill="none" />;
  });
  return (
    <svg className="art" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={label}>
      <rect width="100" height="100" fill="#0f1410" />
      {lines}
    </svg>
  );
}
