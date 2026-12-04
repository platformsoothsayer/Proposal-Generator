import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { matchAccount } from "./match";
import { detectLanguage, extractWithRules } from "./parser";
import { llmExtractionSchema, type Extraction, type LlmExtraction } from "./schema";

const SYSTEM = `You extract proposal configuration values from a customer email sent to Kalaam Telecom Bahrain.
Services in the catalogue: DIA (Managed Dedicated Internet Access), SDW (Managed SD-WAN), SIP (SIP Trunk).
Only report values the email states or clearly implies. Never invent prices or customers.
For each extracted value, add a field with key, label, value, a confidence between 0 and 1, and the exact source phrase copied from the email.
termMonths is 12, 24 or 36. discountPct is the requested discount in percent. outputLanguage is "ar" when the customer asks for Arabic.`;

/** Optional language model engine behind an adapter. Output must validate against the same schema, otherwise the rules engine is used. */
export async function extractWithLlm(text: string): Promise<Extraction> {
  const engine = (process.env.INTAKE_ENGINE ?? "rules").toLowerCase();
  const fallback = (why: string): Extraction => ({ ...extractWithRules(text), engineNote: `Extracted by rules engine (${why})` });
  try {
    let parsed: LlmExtraction | null = null;
    if (engine === "anthropic" && process.env.ANTHROPIC_API_KEY) {
      const client = new Anthropic();
      const response = await client.messages.parse({
        model: process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
        max_tokens: 4000,
        system: SYSTEM,
        output_config: { effort: "low", format: zodOutputFormat(llmExtractionSchema) },
        messages: [{ role: "user", content: text }],
      });
      if (response.stop_reason === "refusal") return fallback("model declined");
      parsed = response.parsed_output ?? null;
    } else if (engine === "azure" && process.env.AZURE_OPENAI_ENDPOINT && process.env.AZURE_OPENAI_API_KEY && process.env.AZURE_OPENAI_DEPLOYMENT) {
      const url = `${process.env.AZURE_OPENAI_ENDPOINT.replace(/\/$/, "")}/openai/deployments/${process.env.AZURE_OPENAI_DEPLOYMENT}/chat/completions?api-version=2024-10-21`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "api-key": process.env.AZURE_OPENAI_API_KEY },
        body: JSON.stringify({
          messages: [
            { role: "system", content: `${SYSTEM}\nReturn only JSON with keys customerName, config, fields. config keys: services, bandwidthMbps, currentBandwidthMbps, premiumSla, ddos, security, backup, siteAreas, siteCount, block, termMonths, channels, didBlock, portNumbers, discountPct, outputLanguage, renewal, upgrade.` },
            { role: "user", content: text },
          ],
          response_format: { type: "json_object" },
          temperature: 0,
        }),
      });
      if (!res.ok) return fallback(`model call failed with ${res.status}`);
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const raw = data.choices?.[0]?.message?.content ?? "";
      const check = llmExtractionSchema.safeParse(JSON.parse(raw));
      parsed = check.success ? check.data : null;
    } else {
      return extractWithRules(text);
    }
    if (!parsed) return fallback("model output failed validation");
    // The CRM match is always done by the deterministic matcher against the CRM: the model never creates customers.
    const account = matchAccount(parsed.customerName ? `${parsed.customerName} ${text}` : text);
    const fields = account ? [{ key: "account", label: "CRM account", value: account.legalName, confidence: account.score, phrase: account.phrase }, ...parsed.fields] : parsed.fields;
    return { engine: "llm", engineNote: "Extracted by language model", language: detectLanguage(text), account, config: parsed.config, fields };
  } catch (e) {
    return fallback(e instanceof Error ? e.message.slice(0, 80) : "model error");
  }
}

export function intakeEngineName(): "rules" | "llm" {
  const engine = (process.env.INTAKE_ENGINE ?? "rules").toLowerCase();
  if (engine === "anthropic" && process.env.ANTHROPIC_API_KEY) return "llm";
  if (engine === "azure" && process.env.AZURE_OPENAI_ENDPOINT && process.env.AZURE_OPENAI_API_KEY && process.env.AZURE_OPENAI_DEPLOYMENT) return "llm";
  return "rules";
}
