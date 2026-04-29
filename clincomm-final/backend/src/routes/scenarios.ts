import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import {
  DEFAULT_EVALUATION_VERSION,
  DEFAULT_RUBRIC_VERSION,
  SCENARIO_CATALOG_VERSION,
  SCENARIO_REGISTRY,
  RUBRIC_REGISTRY,
  getScenarioDefinition,
} from '../lib/scenarios.js';

export const scenariosRouter = Router();

// Canonical scenario/rubric catalog. Keep this authenticated for school pilots so
// institutions do not accidentally expose draft catalog metadata publicly. The
// response contains no patient persona prompts or hidden standardized-patient rules.
scenariosRouter.get('/', requireAuth, (req, res) => {
  const specialty = z.string().max(80).optional().parse(req.query.specialty || undefined);
  const category = z.string().max(80).optional().parse(req.query.category || undefined);
  const scenarios = SCENARIO_REGISTRY
    .filter((scenario) => !specialty || scenario.specialty === specialty)
    .filter((scenario) => !category || scenario.category === category);
  res.json({
    catalogVersion: SCENARIO_CATALOG_VERSION,
    defaultRubricVersion: DEFAULT_RUBRIC_VERSION,
    defaultEvaluationVersion: DEFAULT_EVALUATION_VERSION,
    scenarios,
    rubrics: RUBRIC_REGISTRY,
  });
});

scenariosRouter.get('/:id', requireAuth, (req, res) => {
  const scenario = getScenarioDefinition(String(req.params.id));
  if (!scenario) {
    res.status(404).json({ error: { message: 'Scenario not found', code: 'scenario_not_found' } });
    return;
  }
  res.json({
    catalogVersion: SCENARIO_CATALOG_VERSION,
    defaultEvaluationVersion: DEFAULT_EVALUATION_VERSION,
    scenario,
    rubric: RUBRIC_REGISTRY.find((rubric) => rubric.version === scenario.rubricVersion) || null,
  });
});
