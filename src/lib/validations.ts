import { z } from "zod";

// Shared Schemas
export const ethAddressSchema = z
  .string()
  .regex(/^0x[a-fA-F0-9]{40}$/, "Invalid Ethereum address format");

// Trigger Audit Request
export const triggerAuditSchema = z.object({
  contractCode: z.string()
    .min(1, "Contract code is required")
    .max(51200, "Contract exceeds 50KB limit")
    .refine((val) => {
      // Basic check to ensure it's valid UTF-8 string (implicit in JS, but we can do extra checks if needed)
      return Buffer.byteLength(val, 'utf8') <= 51200;
    }, "Contract exceeds 50KB limit"),
  contractName: z.string().optional(),
  network: z.enum(["mainnet", "goerli", "sepolia"]).optional(),
});

// Etherscan Import Request
export const etherscanImportSchema = z.object({
  address: ethAddressSchema,
  network: z.enum(["mainnet", "goerli", "sepolia"]).default("mainnet"),
});

// Audit Finding Response Schema (for Orchestrator / Agents)
export const findingSchema = z.object({
  ruleId: z.string(),
  severity: z.enum(["critical", "high", "medium", "low", "info"]),
  title: z.string().max(80),
  description: z.string(),
  lineStart: z.number().nullable(),
  lineEnd: z.number().nullable(),
  vulnerableCode: z.string().nullable(),
  fixSuggestion: z.string(),
  references: z.array(z.string()),
});

// Agent Result Schema
export const agentResultSchema = z.object({
  findings: z.array(findingSchema),
  summary: z.string(),
});

// Orchestrator Result Schema
export const orchestratorResultSchema = z.object({
  score: z.number().min(0).max(100),
  deploymentRecommendation: z.string(),
  blockers: z.array(z.string()),
  mustFix: z.array(z.string()),
  shouldFix: z.array(z.string()),
  consider: z.array(z.string()),
  executiveSummary: z.string(),
  totalFindings: z.object({
    critical: z.number(),
    high: z.number(),
    medium: z.number(),
    low: z.number(),
    info: z.number(),
  }),
});
