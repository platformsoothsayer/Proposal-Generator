"use client";
import { useEffect, useRef, useState } from "react";
import "@/pdf/print.css";
import { ProposalDocument } from "@/pdf/ProposalDocument";
import type { Lang, Snapshot } from "@/lib/engine/types";

/** Scaled live preview of the A4 pages, rendered by the same component used for the PDF. */
export function DocumentPreview({ snapshot, lang, fingerprint, height = 720 }: { snapshot: Snapshot; lang: Lang; fingerprint: string; height?: number }) {
  const outer = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  useEffect(() => {
    const el = outer.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(1, (el.clientWidth - 16) / 794)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={outer} className="overflow-y-auto overflow-x-hidden rounded-[6px] border border-line bg-surface-3 p-2" style={{ height }} data-testid="document-preview" aria-label="Document preview">
      <div style={{ width: 794, transform: `scale(${scale})`, transformOrigin: "top left", marginBottom: `-${(1 - scale) * 100}%` }}>
        <ProposalDocument snapshot={snapshot} lang={lang} fingerprint={fingerprint} mode="screen" />
      </div>
    </div>
  );
}
