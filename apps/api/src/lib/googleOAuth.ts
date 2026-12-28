import crypto from 'node:crypto';

export const GOOGLE_STATE_COOKIE_NAME = 'vg_google_state';
const GOOGLE_AUTH_BASE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';
const GOOGLE_HTTP_TIMEOUT_MS = 10_000;

export interface GoogleProfile {
  googleId: string;
  email: string;
  name: string;
  emailVerified: boolean;
  picture?: string | null;
}

export type GoogleOAuthExchangeFn = (params: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
}) => Promise<GoogleProfile>;

export function getGoogleOAuthCredentials(): { clientId: string; clientSecret: string } | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export function isGoogleAuthEnabled(): boolean {
  return getGoogleOAuthCredentials() !== null;
}

export function createPkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  return { codeVerifier, codeChallenge };
}

export function sanitizeRedirectPath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || !trimmed.startsWith('/')) return null;
  if (trimmed.startsWith('//') || trimmed.includes('\\')) return null;
  if (/[\r\n\0]/.test(trimmed)) return null;
  try {
    const testUrl = new URL(trimmed, 'https://vintago.invalid');
    if (testUrl.origin !== 'https://vintago.invalid') return null;
    return `${testUrl.pathname}${testUrl.search}${testUrl.hash}`;
  } catch {
    return null;
  }
}

export function parseCookieHeader(header: string | undefined): Record<string, string> {
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

export function buildGoogleStateCookie(state: string, isProd: boolean): string {
  const parts = [
    `${GOOGLE_STATE_COOKIE_NAME}=${encodeURIComponent(state)}`,
    'Path=/api',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=600',
  ];
  if (isProd) parts.push('Secure');
  return parts.join('; ');
}

export function clearGoogleStateCookie(isProd: boolean): string {
  const parts = [
    `${GOOGLE_STATE_COOKIE_NAME}=`,
    'Path=/api',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isProd) parts.push('Secure');
  return parts.join('; ');
}

export function buildGoogleAuthorizeUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
}): string {
  const url = new URL(GOOGLE_AUTH_BASE_URL);
  url.searchParams.set('client_id', params.clientId);
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', params.state);
  url.searchParams.set('code_challenge', params.codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  url.searchParams.set('prompt', 'select_account');
  return url.toString();
}

export function resolveWebPublicOrigin(): string {
  const explicit = process.env.WEB_PUBLIC_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  const firstCors = process.env.CORS_ORIGIN?.split(',')
    .map((s) => s.trim())
    .find((s) => s.startsWith('http://') || s.startsWith('https://'));
  if (firstCors) return firstCors.replace(/\/+$/, '');
  return 'http://localhost:3000';
}

export function resolveGoogleCallbackUri(requestOrigin?: string): string {
  const explicit = process.env.GOOGLE_CALLBACK_URL?.trim();
  if (explicit) return explicit;
  const apiPublic = process.env.API_PUBLIC_URL?.trim();
  if (apiPublic) return `${apiPublic.replace(/\/+$/, '')}/api/auth/google/callback`;
  if (requestOrigin) return `${requestOrigin.replace(/\/+$/, '')}/api/auth/google/callback`;
  return 'http://localhost:4000/api/auth/google/callback';
}

export async function exchangeGoogleCodeForProfile(params: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
}): Promise<GoogleProfile> {
  const creds = getGoogleOAuthCredentials();
  if (!creds) throw new Error('Google OAuth is not configured');

  const tokenBody = new URLSearchParams({
    grant_type: 'authorization_code',
    code: params.code,
    code_verifier: params.codeVerifier,
    redirect_uri: params.redirectUri,
    client_id: creds.clientId,
    client_secret: creds.clientSecret,
  });

  const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: tokenBody.toString(),
    signal: AbortSignal.timeout(GOOGLE_HTTP_TIMEOUT_MS),
  });
  if (!tokenRes.ok) {
    throw new Error(`Google token exchange failed (${tokenRes.status})`);
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    throw new Error('Google token exchange missing access_token');
  }

  const profileRes = await fetch(GOOGLE_USERINFO_URL, {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
    signal: AbortSignal.timeout(GOOGLE_HTTP_TIMEOUT_MS),
  });
  if (!profileRes.ok) {
    throw new Error(`Google userinfo fetch failed (${profileRes.status})`);
  }

  const info = (await profileRes.json()) as {
    sub?: string;
    email?: string;
    name?: string;
    email_verified?: boolean;
    picture?: string;
  };

  const googleId = typeof info.sub === 'string' ? info.sub.trim() : '';
  const email = typeof info.email === 'string' ? info.email.trim().toLowerCase() : '';
  const fallbackName = email.split('@')[0] || 'VintaGo Traveler';
  const rawName = typeof info.name === 'string' ? info.name.trim() : '';
  const name = (rawName.length >= 2 ? rawName : fallbackName).slice(0, 100);

  if (!googleId || !email) {
    throw new Error('Google profile missing required sub or email');
  }

  return {
    googleId,
    email,
    name,
    emailVerified: info.email_verified === true,
    picture: typeof info.picture === 'string' ? info.picture : null,
  };
}
