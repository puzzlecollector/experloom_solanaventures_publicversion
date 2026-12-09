// Storage server: files by SHA-256, metadata JSON, access tokens, faucet.
export type Media = { sha256: string; mime: string; size: number; public?: boolean };

export type ExperienceMeta = {
  kind: "experience";
  title: string;
  subtitle?: string;
  category: string;
  description: string;
  story: { situation: string; action: string; outcome: string; reflection: string };
  includes: string[];
  creatorName?: string;
  location?: string;
  language?: string;
  media?: Media | null;
  preview?: Media | null;
};

export type RequestMeta = {
  kind: "request";
  title: string;
  company: string;
  category: string;
  description: string;
  requirements: string[];
  format: string;
  rights: string;
};

export type SubmissionMeta = { kind: "submission"; note: string; media?: Media | null; preview?: Media | null };

export async function uploadFile(file: File | Blob, isPublic = false, name = "file"): Promise<Media> {
  const fd = new FormData();
  fd.append("public", isPublic ? "1" : "0");
  fd.append("file", file, (file as File).name || name);
  const r = await fetch("/api/upload", { method: "POST", body: fd });
  if (!r.ok) throw new Error("Upload failed");
  return r.json();
}

export async function putMeta(meta: object): Promise<{ id: string; uri: string }> {
  const r = await fetch("/api/meta", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(meta) });
  if (!r.ok) throw new Error("Metadata save failed");
  return r.json();
}

const metaCache = new Map<string, Promise<any>>();
/** Resolve an on-chain uri. Server-hosted meta is fetched same-origin so it works behind any domain. */
export function getMeta<T = any>(uri: string): Promise<T | null> {
  if (!metaCache.has(uri)) {
    const m = /\/api\/meta\/([0-9a-f]{32})$/.exec(uri);
    const url = m ? `/api/meta/${m[1]}` : uri;
    metaCache.set(
      uri,
      fetch(url)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    );
  }
  return metaCache.get(uri)!;
}

export const previewUrl = (m?: Media | null) => (m ? `/api/preview/${m.sha256}` : null);

export async function faucet(wallet: string) {
  const r = await fetch("/api/faucet", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet }) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || "Faucet failed");
  return j;
}

export async function requestAccess(wallet: string, sha: string, signMessage: (m: Uint8Array) => Promise<Uint8Array>) {
  const bs58 = (await import("bs58")).default;
  const message = `Experloom access ${sha} ${Date.now()}`;
  const sig = await signMessage(new TextEncoder().encode(message));
  const r = await fetch("/api/access", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ wallet, sha, message, signature: bs58.encode(sig) }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || "Access denied");
  return j as { url: string; why: string };
}
