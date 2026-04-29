import { createHash } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { z } from 'zod';
import { env } from './env.js';

const secret = new TextEncoder().encode(env.JWT_SECRET);

export const EvaluationSchema = z.object({
  scores: z.object({
    empathy: z.number().min(0).max(10),
    technique: z.number().min(0).max(10),
    safety: z.number().min(0).max(10),
    overall: z.number().min(0).max(10),
  }),
  techniquesUsed: z.array(z.string().max(120)).max(20).default([]),
  strengths: z.string().max(4000),
  growth: z.string().max(4000),
  keyMoments: z.array(z.object({
    turnIndex: z.number().int().min(0).max(500),
    type: z.enum(['strength', 'miss']),
    note: z.string().max(2000),
    suggestion: z.string().max(2000).nullable().optional(),
  })).max(8).default([]),
});

export type Evaluation = z.infer<typeof EvaluationSchema>;

export const TranscriptItemSchema = z.object({
  role: z.enum(['user', 'clinician', 'patient', 'assistant']),
  text: z.string().max(8000),
  arousal: z.number().min(0).max(100).optional(),
  ts: z.union([z.string(), z.number()]).optional(),
});
export const TranscriptSchema = z.array(TranscriptItemSchema).max(200);
export type TranscriptItem = z.infer<typeof TranscriptItemSchema>;

function canonicalTranscript(transcript: TranscriptItem[]): Array<{ role: 'user' | 'patient'; text: string }> {
  return transcript.map((item) => ({
    role: item.role === 'patient' || item.role === 'assistant' ? 'patient' : 'user',
    text: String(item.text || '').trim().replace(/\s+/g, ' ').slice(0, 8000),
  }));
}

export function transcriptHash(transcript: TranscriptItem[]): string {
  return createHash('sha256')
    .update(JSON.stringify(canonicalTranscript(transcript)))
    .digest('hex');
}

const EvaluationTokenPayloadSchema = z.object({
  type: z.literal('evaluation'),
  sub: z.string(),
  institutionId: z.string(),
  scenarioId: z.string(),
  scenarioVersion: z.string().optional(),
  rubricVersion: z.string().optional(),
  evaluationVersion: z.string().optional(),
  transcriptHash: z.string(),
  evaluation: EvaluationSchema,
  model: z.string().optional(),
  provider: z.string().optional(),
  evaluatedAt: z.string(),
});

export type EvaluationTokenPayload = z.infer<typeof EvaluationTokenPayloadSchema>;

export async function signEvaluationToken(payload: Omit<EvaluationTokenPayload, 'type'>): Promise<string> {
  return new SignJWT({ ...payload, type: 'evaluation' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(env.JWT_ISSUER)
    .setIssuedAt()
    .setExpirationTime(env.EVALUATION_TOKEN_TTL)
    .sign(secret);
}

export async function verifyEvaluationToken(token: string): Promise<EvaluationTokenPayload> {
  const { payload } = await jwtVerify(token, secret, { issuer: env.JWT_ISSUER });
  return EvaluationTokenPayloadSchema.parse(payload);
}
