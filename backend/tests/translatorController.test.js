import assert from 'node:assert/strict';
import test from 'node:test';

import {
  resolveFloresCode,
  translateStudyNotes,
} from '../controllers/translatorController.js';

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

const createMockRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

test('resolveFloresCode maps language names and explicit FLORES codes cleanly', () => {
  assert.equal(resolveFloresCode('mar_Deva', ''), 'mar_Deva');
  assert.equal(resolveFloresCode('Tamil', ''), 'tam_Taml');
  assert.equal(resolveFloresCode('auto', 'Translate this into clean academic Bengali.'), 'ben_Beng');
  assert.equal(resolveFloresCode('auto', 'Explain Newton laws.'), 'hin_Deva');
});

test('translateStudyNotes proxies to IndicTransToolkit adaptive engine first', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];

  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), body: JSON.parse(options.body) });
    return {
      ok: true,
      json: async () => ({
        success: true,
        data: {
          translated_text: 'हाइगेंस का सिद्धांत',
          src_lang: 'eng_Latn',
          tgt_lang: 'hin_Deva',
          target_language_name: 'Hindi',
          engine: 'indictranstoolkit-local',
          model: 'ai4bharat/indictrans2-en-indic-dist-200M',
        },
      }),
    };
  };

  try {
    await withEnv(
      {
        ADAPTIVE_ENGINE_URL: 'http://127.0.0.1:8000',
        ADAPTIVE_ENGINE_API_KEY: 'test-key',
      },
      async () => {
        const req = {
          body: { text: 'Huygens principle', srcLang: 'eng_Latn', tgtLang: 'hin_Deva' },
        };
        const res = createMockRes();
        await translateStudyNotes(req, res);

        assert.equal(res.statusCode, 200);
        assert.equal(res.body.success, true);
        assert.equal(res.body.data.engine, 'indictranstoolkit-local');
        assert.equal(calls[0].url, 'http://127.0.0.1:8000/translate');
        assert.equal(calls[0].body.tgt_lang, 'hin_Deva');
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
