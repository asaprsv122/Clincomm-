import type { AuthClaims } from './jwt.js';
import { prisma } from './prisma.js';
import { HttpError } from '../middleware/auth.js';

export function studentVisibilityWhere(auth: AuthClaims): Record<string, unknown> {
  if (auth.role === 'ADMIN') {
    return { institutionId: auth.institutionId, role: 'STUDENT' };
  }

  if (auth.role === 'EDUCATOR') {
    return {
      institutionId: auth.institutionId,
      role: 'STUDENT',
      memberships: {
        some: {
          cohort: {
            institutionId: auth.institutionId,
            educatorId: auth.sub,
          },
        },
      },
    };
  }

  return { id: auth.sub, institutionId: auth.institutionId, role: 'STUDENT' };
}

export async function assertCanAccessStudent(auth: AuthClaims, studentId: string): Promise<void> {
  if (auth.role === 'ADMIN' || studentId === auth.sub) return;

  if (auth.role !== 'EDUCATOR') {
    throw new HttpError(403, 'Forbidden');
  }

  const member = await prisma.cohortMember.findFirst({
    where: {
      userId: studentId,
      user: {
        institutionId: auth.institutionId,
        role: 'STUDENT',
      },
      cohort: {
        institutionId: auth.institutionId,
        educatorId: auth.sub,
      },
    },
    select: { id: true },
  });

  if (!member) {
    throw new HttpError(403, 'Educators may only access students in their cohorts');
  }
}

export function assertCanAccessCohort(auth: AuthClaims, cohort: { educatorId: string }): void {
  if (auth.role === 'EDUCATOR' && cohort.educatorId !== auth.sub) {
    throw new HttpError(403, 'Only the cohort educator can access this cohort');
  }
}
