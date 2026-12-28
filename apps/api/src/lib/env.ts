export const REQUIRED_PRODUCTION_ENV_VARS = [
  'DATABASE_URL',
  'JWT_SECRET',
  'VOUCHER_SIGNING_SECRET',
  'UPLOAD_SIGNING_SECRET',
  'CORS_ORIGIN',
] as const;

export function validateProductionEnv(env: Record<string, string | undefined>): string[] {
  if (env.NODE_ENV !== 'production') return [];
  return REQUIRED_PRODUCTION_ENV_VARS.filter((k) => !env[k]?.trim());
}
