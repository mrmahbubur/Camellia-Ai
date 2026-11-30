import { z } from 'zod';

export interface ServerConfig {
  port: number;
  nodeEnv: 'development' | 'production' | 'test';
  isProd: boolean;
  geminiApiKey: string;
  openRouterApiKey: string;
  anthropicApiKey: string;
  adminEmail: string;
  adminClaimPasscode: string;
  corsOrigins: string[];
}

export function normalizeSafeOrigin(rawOrigin: string): string | null {
  const trimmed = rawOrigin.trim();
  if (!trimmed || trimmed === '*') return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    if ((parsed.pathname && parsed.pathname !== '/') || parsed.search || parsed.hash) {
      return null;
    }
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

const portSchema = z
  .string()
  .optional()
  .transform((val) => {
    const parsed = val ? Number.parseInt(val.trim(), 10) : 3000;
    return Number.isInteger(parsed) && parsed > 0 && parsed <= 65535 ? parsed : 3000;
  });

const nodeEnvSchema = z
  .string()
  .optional()
  .transform((val): 'development' | 'production' | 'test' => {
    const trimmed = (val || '').trim().toLowerCase();
    if (trimmed === 'production') return 'production';
    if (trimmed === 'test') return 'test';
    return 'development';
  });

const optionalSecretSchema = z
  .string()
  .optional()
  .transform((val) => (val || '').trim());

const adminEmailSchema = z
  .string()
  .optional()
  .transform((val) => {
    const trimmed = (val || '').trim().toLowerCase();
    return z.string().email().safeParse(trimmed).success ? trimmed : '';
  });

const corsOriginsSchema = z
  .string()
  .optional()
  .transform((val) => {
    const unique = new Set<string>();
    for (const part of (val || '').split(',')) {
      const normalized = normalizeSafeOrigin(part);
      if (normalized) unique.add(normalized);
    }
    return Array.from(unique);
  });

const serverEnvSchema = z.object({
  PORT: portSchema,
  NODE_ENV: nodeEnvSchema,
  GEMINI_API_KEY: optionalSecretSchema,
  OPENROUTER_API_KEY: optionalSecretSchema,
  ANTHROPIC_API_KEY: optionalSecretSchema,
  ADMIN_EMAIL: adminEmailSchema,
  ADMIN_CLAIM_PASSCODE: optionalSecretSchema,
  CORS_ORIGIN: corsOriginsSchema,
});

export function getServerConfig(): ServerConfig {
  const env = serverEnvSchema.parse(process.env);
  return {
    port: env.PORT,
    nodeEnv: env.NODE_ENV,
    isProd: env.NODE_ENV === 'production',
    geminiApiKey: env.GEMINI_API_KEY,
    openRouterApiKey: env.OPENROUTER_API_KEY,
    anthropicApiKey: env.ANTHROPIC_API_KEY,
    adminEmail: env.ADMIN_EMAIL,
    adminClaimPasscode: env.ADMIN_CLAIM_PASSCODE,
    corsOrigins: env.CORS_ORIGIN,
  };
}

export function auditSecurityEvent(
  event: string,
  details: Record<string, string | number | boolean | undefined> = {}
): void {
  const safeMeta = Object.fromEntries(
    Object.entries(details).filter(([, value]) => value !== undefined)
  );
  console.info(
    `[SECURITY AUDIT] ${new Date().toISOString()} event=${event}`,
    JSON.stringify(safeMeta)
  );
}
