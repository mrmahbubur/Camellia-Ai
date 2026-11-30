import { z } from 'zod';

export interface ServerConfig {
  port: number;
  nodeEnv: string;
  isProd: boolean;
  geminiApiKey: string;
  openRouterApiKey: string;
  anthropicApiKey: string;
  adminEmail: string;
  adminClaimPasscode: string;
  corsOrigins: string[];
}

const envSchema = z.object({
  PORT: z.string().optional(),
  NODE_ENV: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  OPENROUTER_API_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  ADMIN_EMAIL: z.string().optional(),
  ADMIN_CLAIM_PASSCODE: z.string().optional(),
  CORS_ORIGIN: z.string().optional(),
});

function parsePort(raw?: string): number {
  const parsed = raw ? parseInt(raw, 10) : 3000;
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 65535 ? parsed : 3000;
}

function parseCorsOrigins(raw?: string): string[] {
  return (raw || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => {
      if (!origin) return false;
      try {
        const parsed = new URL(origin);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    });
}

export function getServerConfig(): ServerConfig {
  const parsed = envSchema.safeParse(process.env);
  const env = parsed.success ? parsed.data : process.env;
  const nodeEnv = (env.NODE_ENV || 'development').trim();
  const rawAdminEmail = (env.ADMIN_EMAIL || '').trim().toLowerCase();
  const validAdminEmail = z.string().email().safeParse(rawAdminEmail).success ? rawAdminEmail : '';

  return {
    port: parsePort(env.PORT),
    nodeEnv,
    isProd: nodeEnv === 'production',
    geminiApiKey: (env.GEMINI_API_KEY || '').trim(),
    openRouterApiKey: (env.OPENROUTER_API_KEY || '').trim(),
    anthropicApiKey: (env.ANTHROPIC_API_KEY || '').trim(),
    adminEmail: validAdminEmail,
    adminClaimPasscode: (env.ADMIN_CLAIM_PASSCODE || '').trim(),
    corsOrigins: parseCorsOrigins(env.CORS_ORIGIN),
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
