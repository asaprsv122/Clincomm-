import { SignJWT, jwtVerify, type JWTPayload } from 'jose';
import { env } from './env.js';

const secret = new TextEncoder().encode(env.JWT_SECRET);

export interface AuthClaims extends JWTPayload {
  sub: string;              // user id
  institutionId: string;
  role: 'STUDENT' | 'EDUCATOR' | 'ADMIN';
  displayName: string;
  type: 'access' | 'refresh';
  sid?: string;              // auth session id for revocation / refresh rotation
}

export async function signAccessToken(claims: Omit<AuthClaims, 'type' | 'iss'>): Promise<string> {
  return new SignJWT({ ...claims, type: 'access' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(env.JWT_ISSUER)
    .setIssuedAt()
    .setExpirationTime(env.JWT_ACCESS_TTL)
    .sign(secret);
}

export async function signRefreshToken(claims: Omit<AuthClaims, 'type' | 'iss'>): Promise<string> {
  return new SignJWT({ ...claims, type: 'refresh' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(env.JWT_ISSUER)
    .setIssuedAt()
    .setExpirationTime(env.JWT_REFRESH_TTL)
    .sign(secret);
}

export async function verifyToken(token: string): Promise<AuthClaims> {
  const { payload } = await jwtVerify(token, secret, { issuer: env.JWT_ISSUER });
  return payload as AuthClaims;
}
