import { assertCanAccessStudent } from '../lib/accessControl.js';
import type { AuthClaims } from '../lib/jwt.js';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../middleware/auth.js';

export interface CreateReviewInput {
  sessionId: string;
  turnIndex?: number | null;
  body: string;
}

export interface ReviewStatusInput {
  status: 'PENDING' | 'REVIEWED' | 'FLAGGED';
  note?: string | null;
}

async function findAccessibleSession(auth: AuthClaims, sessionId: string) {
  const session = await prisma.session.findFirst({
    where: { id: sessionId, user: { institutionId: auth.institutionId } },
  });
  if (!session) throw new HttpError(404, 'Session not found');
  await assertCanAccessStudent(auth, session.userId);
  return session;
}

export async function createReview(auth: AuthClaims, body: CreateReviewInput) {
  const session = await findAccessibleSession(auth, body.sessionId);
  const review = await prisma.review.create({
    data: {
      sessionId: session.id,
      authorId: auth.sub,
      turnIndex: body.turnIndex ?? null,
      body: body.body,
    },
    include: { author: { select: { id: true, displayName: true, role: true } } },
  });

  if ((session as any).facultyReviewStatus !== 'FLAGGED') {
    await prisma.session.update({
      where: { id: session.id },
      data: {
        facultyReviewStatus: 'REVIEWED',
        facultyReviewedAt: new Date(),
        facultyReviewerId: auth.sub,
      },
    });
  }

  return { review, sessionId: session.id };
}

export async function updateReviewStatus(auth: AuthClaims, sessionId: string, body: ReviewStatusInput) {
  const session = await findAccessibleSession(auth, sessionId);
  const updated = await prisma.session.update({
    where: { id: session.id },
    data: {
      facultyReviewStatus: body.status,
      facultyReviewNote: body.note?.trim() || null,
      facultyReviewedAt: body.status === 'PENDING' ? null : new Date(),
      facultyReviewerId: body.status === 'PENDING' ? null : auth.sub,
    },
    include: {
      reviews: {
        include: { author: { select: { id: true, displayName: true, role: true } } },
        orderBy: { createdAt: 'asc' },
      },
      user: { select: { id: true, displayName: true, studentNumber: true } },
    },
  });

  return { session: updated, sessionId: session.id, status: body.status };
}

export async function deleteReview(auth: AuthClaims, reviewId: string) {
  const review = await prisma.review.findFirst({
    where: {
      id: reviewId,
      session: { user: { institutionId: auth.institutionId } },
    },
    include: { session: { select: { userId: true } } },
  });
  if (!review) throw new HttpError(404);

  if (review.authorId !== auth.sub && auth.role !== 'ADMIN') throw new HttpError(403);
  if (auth.role === 'EDUCATOR') await assertCanAccessStudent(auth, review.session.userId);

  await prisma.review.delete({ where: { id: review.id } });
  return { reviewId: review.id };
}
