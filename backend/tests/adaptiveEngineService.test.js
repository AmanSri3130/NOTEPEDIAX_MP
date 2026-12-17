import assert from 'node:assert/strict';
import test from 'node:test';

import { requestAdaptiveEngine } from '../services/adaptiveEngineService.js';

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

test('requestAdaptiveEngine resolves relative paths against bound ADAPTIVE_ENGINE_URL values', async () => {
  const originalFetch = globalThis.fetch;
  const requestedUrls = [];

  globalThis.fetch = async (url, options) => {
    requestedUrls.push({ url: String(url), header: options.headers['X-Engine-API-Key'] });
    return {
      ok: true,
      json: async () => ({ status: 'ok' }),
    };
  };

  try {
    await withEnv(
      {
        ADAPTIVE_ENGINE_URL: 'https://internal-engine.vercel.app',
        ADAPTIVE_ENGINE_API_KEY: 'shared-engine-key',
      },
      async () => {
        await requestAdaptiveEngine('/student/123/revision-due?threshold=0.5');
      }
    );

    await withEnv(
      {
        ADAPTIVE_ENGINE_URL: 'https://internal-engine.vercel.app/engine-prefix/',
        ADAPTIVE_ENGINE_API_KEY: 'shared-engine-key',
      },
      async () => {
        await requestAdaptiveEngine('/health');
      }
    );

    assert.deepEqual(requestedUrls, [
      {
        url: 'https://internal-engine.vercel.app/student/123/revision-due?threshold=0.5',
        header: 'shared-engine-key',
      },
      {
        url: 'https://internal-engine.vercel.app/engine-prefix/health',
        header: 'shared-engine-key',
      },
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
