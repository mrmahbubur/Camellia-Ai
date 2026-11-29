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

function parsePort(raw?: string): number {
  const parsed = raw ? parseInt(raw, 10) : 3000;
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 65535 ? parsed : 3000;
}

function parseCorsOrigins(raw?: string): string[] {
  return (raw || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function getServerConfig(): ServerConfig {
  const nodeEnv = (process.env.NODE_ENV || 'development').trim();
  return {
    port: parsePort(process.env.PORT),
    nodeEnv,
    isProd: nodeEnv === 'production',
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    openRouterApiKey: (process.env.OPENROUTER_API_KEY || '').trim(),
    anthropicApiKey: (process.env.ANTHROPIC_API_KEY || '').trim(),
    adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
    adminClaimPasscode: (process.env.ADMIN_CLAIM_PASSCODE || '').trim(),
    corsOrigins: parseCorsOrigins(process.env.CORS_ORIGIN),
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
