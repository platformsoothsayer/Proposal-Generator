import { z } from "zod";

/** Configuration values the intake may propose. It never proposes prices and never creates customers. */
export const intakeConfigSchema = z.object({
  services: z.array(z.enum(["DIA", "SDW", "SIP"])),
  bandwidthMbps: z.number().int().positive().nullable(),
  currentBandwidthMbps: z.number().int().positive().nullable(),
  premiumSla: z.boolean(),
  ddos: z.boolean(),
  security: z.boolean(),
  backup: z.boolean(),
  siteAreas: z.array(z.string()),
  siteCount: z.number().int().positive().nullable(),
  block: z.string().nullable(),
  termMonths: z.union([z.literal(12), z.literal(24), z.literal(36)]).nullable(),
  channels: z.number().int().positive().nullable(),
  didBlock: z.boolean(),
  portNumbers: z.number().int().nonnegative().nullable(),
  discountPct: z.number().min(0).max(100).nullable(),
  outputLanguage: z.enum(["en", "ar", "both"]).nullable(),
  renewal: z.boolean(),
  upgrade: z.boolean(),
});
export type IntakeConfig = z.infer<typeof intakeConfigSchema>;

export const extractedFieldSchema = z.object({
  key: z.string(),
  label: z.string(),
  value: z.string(),
  confidence: z.number().min(0).max(1),
  phrase: z.string(),
});
export type ExtractedField = z.infer<typeof extractedFieldSchema>;

/** What a language model must return. Validated before use. Invalid output falls back to the rules engine. */
export const llmExtractionSchema = z.object({
  customerName: z.string().nullable(),
  config: intakeConfigSchema,
  fields: z.array(extractedFieldSchema),
});
export type LlmExtraction = z.infer<typeof llmExtractionSchema>;

export interface AccountMatch {
  accountId: string;
  legalName: string;
  score: number;
  phrase: string;
}

export interface Extraction {
  engine: "rules" | "llm";
  engineNote: string;
  language: "en" | "ar";
  account: AccountMatch | null;
  config: IntakeConfig;
  fields: ExtractedField[];
}

export function emptyConfig(): IntakeConfig {
  return {
    services: [],
    bandwidthMbps: null,
    currentBandwidthMbps: null,
    premiumSla: false,
    ddos: false,
    security: false,
    backup: false,
    siteAreas: [],
    siteCount: null,
    block: null,
    termMonths: null,
    channels: null,
    didBlock: false,
    portNumbers: null,
    discountPct: null,
    outputLanguage: null,
    renewal: false,
    upgrade: false,
  };
}
