import assert from 'node:assert/strict';
import test from 'node:test';

import { generateVoiceLecture, parseLecturePayload } from '../services/voiceExplainerService.js';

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

test('parseLecturePayload parses JSON lecture segments and builds sequential timestamps', () => {
  const parsed = parseLecturePayload(
    JSON.stringify({
      title: 'Binary Search Deep Dive',
      keyTakeaways: ['Halves the search interval', 'Requires sorted input'],
      segments: [
        { heading: 'Intro', text: 'Binary search locates a target value inside a sorted array.' },
        { heading: 'Complexity', text: 'Each step discards half the array for logarithmic runtime.' },
      ],
    }),
    'Explain binary search'
  );

  assert.equal(parsed.title, 'Binary Search Deep Dive');
  assert.equal(parsed.segments.length, 2);
  assert.equal(parsed.segments[0].start, 0);
  assert.ok(parsed.segments[1].start > 0);
  assert.equal(parsed.duration, parsed.segments[1].end);
});

test('generateVoiceLecture calls Groq chat model with VOICE_EXPLAINER_GROQ_API_KEY and falls back cleanly on TTS terms gating', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];

  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), auth: options.headers.Authorization, body: JSON.parse(options.body) });
    if (String(url).includes('/audio/speech')) {
      return {
        ok: false,
        status: 400,
        text: async () => JSON.stringify({ error: { code: 'model_terms_required' } }),
      };
    }
    return {
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              title: 'Photosynthesis Light Reactions',
              keyTakeaways: ['Occurs in thylakoid membranes', 'Produces ATP and NADPH'],
              segments: [
                { heading: 'Overview', text: 'Plants convert sunlight into chemical energy inside chloroplasts.' },
                { heading: 'Mechanism', text: 'Chlorophyll absorbs photons and drives electron transport.' },
              ],
            }),
          },
        }],
      }),
    };
  };

  try {
    await withEnv(
      {
        VOICE_EXPLAINER_GROQ_API_KEY: 'gsk_voice_test_key',
        GROQ_API_KEY: 'gsk_general_key',
      },
      async () => {
        const result = await generateVoiceLecture({
          prompt: 'Explain photosynthesis light reactions for NEET biology',
          voice: 'tara',
        });

        assert.equal(calls.length, 2);
        assert.equal(calls[0].auth, 'Bearer gsk_voice_test_key');
        assert.equal(calls[0].body.model, 'openai/gpt-oss-20b');
        assert.equal(result.title, 'Photosynthesis Light Reactions');
        assert.equal(result.segments.length, 2);
        assert.equal(result.ttsProvider, 'browser-speech-synthesis');
        assert.equal(result.audioDataUrl, null);
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
