export function createOpenApiDocument(baseUrl: string) {
  return {
    openapi: '3.0.3',
    info: {
      title: 'ClinComm API',
      version: '1.0.0',
      description: 'Institution-managed clinical communication simulation API.',
    },
    servers: [{ url: baseUrl }],
    tags: [
      { name: 'Health' },
      { name: 'Auth' },
      { name: 'Sessions' },
      { name: 'Assignments' },
      { name: 'Cohorts' },
      { name: 'Admin' },
      { name: 'RAG' },
      { name: 'Evaluations' },
      { name: 'Privacy' },
      { name: 'LLM Proxy' },
      { name: 'LTI' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
      schemas: {
        ApiSuccess: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            data: { type: 'object', nullable: true },
            error: { nullable: true },
          },
        },
        ApiError: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            data: { nullable: true },
            error: {
              type: 'object',
              properties: {
                code: { type: 'string' },
                message: { type: 'string' },
              },
            },
          },
        },
      },
    },
    paths: {
      '/health': {
        get: {
          tags: ['Health'],
          summary: 'Backend and database health check',
          responses: { '200': { description: 'Healthy' }, '503': { description: 'Database unavailable' } },
        },
      },
      '/api/auth/login': {
        post: {
          tags: ['Auth'],
          summary: 'Sign in and issue access/refresh credentials',
          responses: { '200': { description: 'Authenticated' }, '401': { description: 'Invalid credentials' } },
        },
      },
      '/api/auth/me': {
        get: {
          tags: ['Auth'],
          security: [{ bearerAuth: [] }],
          summary: 'Return the current authenticated user',
          responses: { '200': { description: 'Current user' }, '401': { description: 'Not authenticated' } },
        },
        patch: {
          tags: ['Auth'],
          security: [{ bearerAuth: [] }],
          summary: 'Update the current user profile',
          responses: { '200': { description: 'Updated profile' }, '409': { description: 'Email conflict' } },
        },
      },
      '/api/sessions': {
        get: {
          tags: ['Sessions'],
          security: [{ bearerAuth: [] }],
          summary: 'List practice sessions for the current user or institution role',
          responses: { '200': { description: 'Session list' } },
        },
        post: {
          tags: ['Sessions'],
          security: [{ bearerAuth: [] }],
          summary: 'Save a completed practice session',
          responses: { '200': { description: 'Saved session' }, '400': { description: 'Validation failed' } },
        },
      },
      '/api/sessions/{id}': {
        get: {
          tags: ['Sessions'],
          security: [{ bearerAuth: [] }],
          summary: 'Get a session with transcript, feedback, and reviews',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Session detail' }, '404': { description: 'Not found' } },
        },
        delete: {
          tags: ['Sessions'],
          security: [{ bearerAuth: [] }],
          summary: 'Delete a session when permitted by role and policy',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Deleted' }, '403': { description: 'Forbidden' } },
        },
      },
      '/api/sessions/{id}/issue-reports': {
        post: {
          tags: ['Sessions'],
          security: [{ bearerAuth: [] }],
          summary: 'Submit a student issue report for a completed session',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Issue report created' } },
        },
      },
      '/api/assignments': {
        get: {
          tags: ['Assignments'],
          security: [{ bearerAuth: [] }],
          summary: 'List assignments for educators/admins',
          responses: { '200': { description: 'Assignment list' } },
        },
        post: {
          tags: ['Assignments'],
          security: [{ bearerAuth: [] }],
          summary: 'Create an assignment for cohorts',
          responses: { '200': { description: 'Created assignment' } },
        },
      },
      '/api/assignments/mine': {
        get: {
          tags: ['Assignments'],
          security: [{ bearerAuth: [] }],
          summary: 'List assignments for the current student',
          responses: { '200': { description: 'Student assignments' } },
        },
      },
      '/api/cohorts': {
        get: {
          tags: ['Cohorts'],
          security: [{ bearerAuth: [] }],
          summary: 'List cohorts visible to the current role',
          responses: { '200': { description: 'Cohort list' } },
        },
        post: {
          tags: ['Cohorts'],
          security: [{ bearerAuth: [] }],
          summary: 'Create a cohort',
          responses: { '200': { description: 'Created cohort' } },
        },
      },
      '/api/evaluations/session': {
        post: {
          tags: ['Evaluations'],
          security: [{ bearerAuth: [] }],
          summary: 'Generate backend-signed AI evaluation for a session transcript',
          responses: { '200': { description: 'Evaluation and token' }, '503': { description: 'AI unavailable' } },
        },
      },
      '/api/admin/readiness': {
        get: {
          tags: ['Admin'],
          security: [{ bearerAuth: [] }],
          summary: 'Return operational readiness checks for the institution',
          responses: { '200': { description: 'Readiness report' } },
        },
      },
      '/api/admin/llm-config': {
        get: {
          tags: ['Admin'],
          security: [{ bearerAuth: [] }],
          summary: 'Read institution AI provider configuration metadata',
          responses: { '200': { description: 'LLM configuration' } },
        },
        patch: {
          tags: ['Admin'],
          security: [{ bearerAuth: [] }],
          summary: 'Update encrypted institution AI provider configuration',
          responses: { '200': { description: 'LLM configuration updated' } },
        },
      },
      '/api/admin/llm-health': {
        get: {
          tags: ['Admin'],
          security: [{ bearerAuth: [] }],
          summary: 'List recent AI health and fallback-provider events',
          responses: { '200': { description: 'AI health events' } },
        },
      },
      '/api/admin/rag/sources': {
        get: {
          tags: ['RAG'],
          security: [{ bearerAuth: [] }],
          summary: 'List institution RAG references',
          responses: { '200': { description: 'RAG sources' } },
        },
        post: {
          tags: ['RAG'],
          security: [{ bearerAuth: [] }],
          summary: 'Create or upload a RAG reference source',
          responses: { '200': { description: 'RAG source created' } },
        },
      },
      '/api/privacy/requests': {
        get: {
          tags: ['Privacy'],
          security: [{ bearerAuth: [] }],
          summary: 'List student export/delete requests',
          responses: { '200': { description: 'Privacy request list' } },
        },
        post: {
          tags: ['Privacy'],
          security: [{ bearerAuth: [] }],
          summary: 'Create a student data export/delete request',
          responses: { '200': { description: 'Privacy request created' } },
        },
      },
      '/api/proxy/llm': {
        post: {
          tags: ['LLM Proxy'],
          security: [{ bearerAuth: [] }],
          summary: 'Authenticated multi-provider LLM proxy with institution keys, RAG, rate limits, and budget checks',
          responses: { '200': { description: 'Provider-compatible LLM response' }, '503': { description: 'AI unavailable' } },
        },
      },
      '/lti/jwks': {
        get: {
          tags: ['LTI'],
          summary: 'Return LTI JWKS',
          responses: { '200': { description: 'JWKS' } },
        },
      },
    },
  };
}
