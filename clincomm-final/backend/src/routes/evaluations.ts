import { Router } from 'express';
import { env } from '../lib/env.js';
import { requireAuth } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { audit } from '../middleware/audit.js';
import { asyncRoute } from '../lib/http.js';
import {
  EvaluationProviderResponse,
  evaluateSession,
  evaluationRequestSchema,
} from '../services/evaluationService.js';

export const evaluationsRouter = Router();

evaluationsRouter.post('/session', requireAuth, rateLimit({ max: env.LLM_RATE_LIMIT_PER_MIN }), asyncRoute(async (req, res) => {
  const body = evaluationRequestSchema.parse(req.body);
  try {
    const result = await evaluateSession(req.auth!, body, (action, target) => audit(req, action, target));
    res.json(result);
  } catch (err) {
    if (err instanceof EvaluationProviderResponse) {
      res.status(err.status).json(err.body);
      return;
    }
    throw err;
  }
}));
