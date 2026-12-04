import { z } from "zod";
import { extractWithLlm, intakeEngineName } from "@/lib/intake/llm";
import { extractWithRules } from "@/lib/intake/parser";

export const maxDuration = 60;

const bodySchema = z.object({ text: z.string().min(10).max(8000) });

export async function GET() {
  return Response.json({ engine: intakeEngineName() });
}

export async function POST(req: Request) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Provide the email text (10 to 8,000 characters)." }, { status: 400 });
  const extraction = intakeEngineName() === "llm" ? await extractWithLlm(parsed.data.text) : extractWithRules(parsed.data.text);
  return Response.json(extraction);
}
