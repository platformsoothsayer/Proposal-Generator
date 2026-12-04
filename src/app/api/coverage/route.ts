import { getCrmAdapter } from "@/lib/crm";

export async function GET(req: Request) {
  const block = new URL(req.url).searchParams.get("block") ?? "";
  if (!/^\d{1,4}$/.test(block)) return Response.json({ error: "block must be a number of up to 4 digits" }, { status: 400 });
  return Response.json(await getCrmAdapter().getSiteCoverage(block));
}
