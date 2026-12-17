import assert from 'node:assert/strict';
import test from 'node:test';

import { generateRAGAnswer } from '../services/ragService.js';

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

test('generateRAGAnswer prefers CHATBOT_GROQ_API_KEY and forwards recent conversation turns', async () => {
  const originalFetch = globalThis.fetch;
  let capturedAuth = '';
  let capturedMessages = [];

  globalThis.fetch = async (_url, options) => {
    capturedAuth = options.headers.Authorization;
    capturedMessages = JSON.parse(options.body).messages;
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'Gauss Law relates electric flux to enclosed charge.' } }],
      }),
    };
  };

  try {
    await withEnv(
      {
        CHATBOT_GROQ_API_KEY: 'gsk_test_mentor_key',
        GROQ_API_KEY: 'gsk_test_general_key',
      },
      async () => {
        const result = await generateRAGAnswer(
          'Explain Gauss Law briefly.',
          [{ title: 'Electrostatics Module', type: 'course', content: 'Gauss Law and flux.', link: '/courses/electrostatics' }],
          [
            { sender: 'user', content: 'What chapter covers electric flux?' },
            { sender: 'assistant', content: 'Electrostatics.' },
          ]
        );

        assert.equal(capturedAuth, 'Bearer gsk_test_mentor_key');
        assert.equal(capturedMessages.length, 4);
        assert.equal(capturedMessages[1].role, 'user');
        assert.equal(capturedMessages[2].role, 'assistant');
        assert.match(result.answer, /Gauss Law/);
        assert.equal(result.sources.length, 1);
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
