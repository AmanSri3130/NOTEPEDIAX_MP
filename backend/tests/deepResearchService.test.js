import assert from 'node:assert/strict';
import test from 'node:test';

import { authorize } from '../middlewares/authMiddleware.js';
import { runDomainDeepResearch } from '../services/deepResearchService.js';

const withEnv = async (values, action) => {
  const previous = new Map(
    Object.keys(values).map((key) => [key, process.env[key]])
  );
  for (const [key, value] of Object.entries(values)) {
    if (value === null) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    await action();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
};

test('runs all 3 stages of the domain deep research multi-agent pipeline', async () => {
  const originalFetch = globalThis.fetch;
  let callCount = 0;

  globalThis.fetch = async (_url, options) => {
    callCount += 1;
    const body = JSON.parse(options.body);
    const systemPrompt = body.messages[0].content;

    if (systemPrompt.includes('Question Generator Agent')) {
      return {
        ok: true,
        json: async () => ({
          choices: [{
            message: {
              content: JSON.stringify({
                questions: [
                  'How does Gauss Law simplify symmetric electric field calculations?',
                  'What are the key boundary conditions for electrostatic potential across dielectrics?',
                ],
              }),
            },
          }],
        }),
      };
    }

    if (systemPrompt.includes('Domain Research Agent')) {
      return {
        ok: true,
        json: async () => ({
          choices: [{
            message: {
              content: 'Detailed research synthesis covering symmetry, flux conservation, and exam pitfalls.',
            },
          }],
        }),
      };
    }

    return {
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: '# Deep Research Report: Electrostatics\n\n## Executive Summary\nComprehensive domain dossier.',
          },
        }],
      }),
    };
  };

  try {
    await withEnv({
      DEEP_RESEARCH_GROQ_API_KEY: 'test-deep-research-key',
      GROQ_API_KEY: 'other-key',
      TAVILY_API_KEY: null,
    }, async () => {
      const result = await runDomainDeepResearch({
        topic: 'Electrostatics & Gauss Law',
        domain: 'JEE Advanced Physics',
        depth: 'standard',
        userRole: 'elite_student',
      });

      assert.equal(result.questions.length, 2);
      assert.equal(result.findings.length, 2);
      assert.match(result.reportMarkdown, /Deep Research Report: Electrostatics/);
      assert.equal(result.agentTrace.length, 3);
      assert.deepEqual(
        result.agentTrace.map((t) => t.agent),
        ['Question Generator Agent', 'Domain Research Agent', 'Report Compilation Agent']
      );
      assert.equal(callCount, 4); // 1 question generator + 2 research agents + 1 report compiler
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('deep research rejects execution when GROQ_API_KEY is unconfigured', async () => {
  await withEnv({ DEEP_RESEARCH_GROQ_API_KEY: null, GROQ_API_KEY: null }, async () => {
    await assert.rejects(
      () => runDomainDeepResearch({
        topic: 'Thermodynamics',
        domain: 'JEE Physics',
        userRole: 'teacher',
      }),
      { statusCode: 503, message: /not configured/ }
    );
  });
});

test('deep research portal RBAC restricts access to elite_student and teacher only', () => {
  const guard = authorize('elite_student', 'teacher');

  const runGuard = (role) => {
    let nextCalled = false;
    let statusCode = 200;
    let body = null;
    const res = {
      status(code) { statusCode = code; return this; },
      json(payload) { body = payload; return this; },
    };
    guard({ user: role ? { role } : null }, res, () => { nextCalled = true; });
    return { nextCalled, statusCode, body };
  };

  assert.equal(runGuard('elite_student').nextCalled, true);
  assert.equal(runGuard('teacher').nextCalled, true);

  const freeResult = runGuard('free_student');
  assert.equal(freeResult.nextCalled, false);
  assert.equal(freeResult.statusCode, 403);

  const guestResult = runGuard(null);
  assert.equal(guestResult.nextCalled, false);
  assert.equal(guestResult.statusCode, 403);
});
