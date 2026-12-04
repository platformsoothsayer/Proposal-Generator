"use client";
import type { Lang, Snapshot } from "./engine/types";

const cache = new Map<string, string>();
const inflight = new Map<string, Promise<{ url: string; ms: number }>>();

/** Renders a version's PDF on the server from its immutable snapshot. PDFs are not stored; they are regenerated on demand. */
export function renderPdf(snapshot: Snapshot, fingerprint: string, lang: Lang, force = false): Promise<{ url: string; ms: number }> {
  const key = `${fingerprint}:${lang}`;
  if (!force && cache.has(key)) return Promise.resolve({ url: cache.get(key)!, ms: 0 });
  if (!force && inflight.has(key)) return inflight.get(key)!;
  const started = performance.now();
  const job = fetch("/api/pdf", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ snapshot, lang, fingerprint }) })
    .then(async (res) => {
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(err.detail ?? err.error ?? `PDF request failed (${res.status})`);
      }
      const serverFp = res.headers.get("X-Fingerprint");
      if (serverFp && serverFp !== fingerprint) throw new Error("Server fingerprint does not match the version.");
      const blob = await res.blob();
      const old = cache.get(key);
      if (old) URL.revokeObjectURL(old);
      const url = URL.createObjectURL(blob);
      cache.set(key, url);
      return { url, ms: Math.round(performance.now() - started) };
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, job);
  return job;
}

export function cachedPdf(fingerprint: string, lang: Lang): string | null {
  return cache.get(`${fingerprint}:${lang}`) ?? null;
}

export function pdfFileName(ref: string, version: string, lang: Lang) {
  return `${ref}-v${version}-${lang.toUpperCase()}.pdf`;
}
