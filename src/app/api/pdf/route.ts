import { z } from "zod";
import { snapshotSchema } from "@/lib/engine/types";
import { fingerprint as computeFingerprint } from "@/lib/engine/fingerprint";
import { renderPdf } from "@/pdf/render";

export const runtime = "nodejs";
export const maxDuration = 60;

const bodySchema = z.object({
  snapshot: snapshotSchema,
  lang: z.enum(["en", "ar"]),
  fingerprint: z.string().regex(/^[0-9a-f]{64}$/).optional(),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid snapshot", issues: parsed.error.issues.slice(0, 10) }, { status: 400 });
  const { snapshot, lang } = parsed.data;
  const fp = computeFingerprint(snapshot);
  if (parsed.data.fingerprint && parsed.data.fingerprint !== fp) {
    return Response.json({ error: "Fingerprint does not match the snapshot. The version may have been altered." }, { status: 409 });
  }
  try {
    const { pdf, ms } = await renderPdf(snapshot, lang, fp);
    return new Response(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${snapshot.ref}-v${snapshot.version}-${lang.toUpperCase()}.pdf"`,
        "X-Fingerprint": fp,
        "X-Render-Ms": String(ms),
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("PDF render failed", err);
    return Response.json({ error: "PDF rendering failed", detail: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
