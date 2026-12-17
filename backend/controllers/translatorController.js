import { requestAdaptiveEngine } from '../services/adaptiveEngineService.js';
import { recordStudentActivity } from '../services/activityService.js';

export const FLORES_LANGUAGES = {
  eng_Latn: { name: 'English', script: 'Latin' },
  hin_Deva: { name: 'Hindi', script: 'Devanagari' },
  mar_Deva: { name: 'Marathi', script: 'Devanagari' },
  tel_Telu: { name: 'Telugu', script: 'Telugu' },
  tam_Taml: { name: 'Tamil', script: 'Tamil' },
  ben_Beng: { name: 'Bengali', script: 'Bengali' },
  guj_Gujr: { name: 'Gujarati', script: 'Gujarati' },
  kan_Knda: { name: 'Kannada', script: 'Kannada' },
  mal_Mlym: { name: 'Malayalam', script: 'Malayalam' },
  pan_Guru: { name: 'Punjabi', script: 'Gurmukhi' },
  ory_Orya: { name: 'Odia', script: 'Oriya' },
  asm_Beng: { name: 'Assamese', script: 'Bengali' },
  urd_Arab: { name: 'Urdu', script: 'Arabic' },
  san_Deva: { name: 'Sanskrit', script: 'Devanagari' },
  npi_Deva: { name: 'Nepali', script: 'Devanagari' },
};

const LANGUAGE_ALIASES = {
  en: 'eng_Latn',
  english: 'eng_Latn',
  hi: 'hin_Deva',
  hindi: 'hin_Deva',
  mr: 'mar_Deva',
  marathi: 'mar_Deva',
  te: 'tel_Telu',
  telugu: 'tel_Telu',
  ta: 'tam_Taml',
  tamil: 'tam_Taml',
  bn: 'ben_Beng',
  bengali: 'ben_Beng',
  bangla: 'ben_Beng',
  gu: 'guj_Gujr',
  gujarati: 'guj_Gujr',
  kn: 'kan_Knda',
  kannada: 'kan_Knda',
  ml: 'mal_Mlym',
  malayalam: 'mal_Mlym',
  pa: 'pan_Guru',
  punjabi: 'pan_Guru',
  or: 'ory_Orya',
  odia: 'ory_Orya',
  oriya: 'ory_Orya',
  as: 'asm_Beng',
  assamese: 'asm_Beng',
  ur: 'urd_Arab',
  urdu: 'urd_Arab',
  sa: 'san_Deva',
  sanskrit: 'san_Deva',
  ne: 'npi_Deva',
  nepali: 'npi_Deva',
};

export const resolveFloresCode = (value, text = '') => {
  const cleaned = String(value || '').trim();
  if (cleaned && cleaned.toLowerCase() !== 'auto') {
    if (FLORES_LANGUAGES[cleaned]) return cleaned;
    if (LANGUAGE_ALIASES[cleaned.toLowerCase()]) return LANGUAGE_ALIASES[cleaned.toLowerCase()];
  }

  const lowerText = String(text || '').toLowerCase();
  for (const [alias, code] of Object.entries(LANGUAGE_ALIASES)) {
    if (alias.length <= 2 || code === 'eng_Latn') continue;
    if (new RegExp(`\\b${alias}\\b`, 'i').test(lowerText)) {
      return code;
    }
  }
  return 'hin_Deva';
};

const translateWithGroqFallback = async ({ text, srcLang, tgtLang }) => {
  const apiKey =
    process.env.TRANSLATOR_GROQ_API_KEY?.trim() ||
    process.env.CHATBOT_GROQ_API_KEY?.trim() ||
    process.env.GROQ_API_KEY?.trim();

  if (!apiKey) {
    throw Object.assign(
      new Error('Translator service is unavailable and GROQ_API_KEY is not configured.'),
      { statusCode: 503 }
    );
  }

  const resolvedSrc = FLORES_LANGUAGES[srcLang] ? srcLang : 'eng_Latn';
  const resolvedTgt = resolveFloresCode(tgtLang, text);
  const srcMeta = FLORES_LANGUAGES[resolvedSrc];
  const tgtMeta = FLORES_LANGUAGES[resolvedTgt];

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    signal: AbortSignal.timeout(30000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'openai/gpt-oss-20b',
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content: [
            'You are NotepediaX AI Note Translator following IndicTrans2 FLORES-200 conventions.',
            `Source language: ${srcMeta.name} (${resolvedSrc}, script: ${srcMeta.script}).`,
            `Target language: ${tgtMeta.name} (${resolvedTgt}, script: ${tgtMeta.script}).`,
            'Translate or fulfill the requested academic study explanation directly into the target script, preserving equations, symbols, Markdown, and URLs verbatim.',
          ].join('\n'),
        },
        { role: 'user', content: text },
      ],
    }),
  });

  if (!response.ok) {
    throw Object.assign(new Error(`Translation provider failed (${response.status}).`), {
      statusCode: 502,
    });
  }

  const payload = await response.json();
  const translatedText = payload.choices?.[0]?.message?.content?.trim();
  if (!translatedText) {
    throw Object.assign(new Error('Translator returned an empty response.'), { statusCode: 502 });
  }

  return {
    translated_text: translatedText,
    src_lang: resolvedSrc,
    tgt_lang: resolvedTgt,
    target_language_name: tgtMeta.name,
    engine: 'indictrans2-flores-gateway',
    model: 'openai/gpt-oss-20b',
  };
};

export const getSupportedLanguages = (_req, res) => {
  res.json({
    success: true,
    data: {
      languages: Object.entries(FLORES_LANGUAGES).map(([code, meta]) => ({
        code,
        ...meta,
      })),
    },
  });
};

export const translateStudyNotes = async (req, res) => {
  const { text, srcLang = 'eng_Latn', tgtLang = 'auto' } = req.body || {};
  const cleanedText = String(text || '').trim();

  if (!cleanedText) {
    return res.status(400).json({ success: false, message: 'Note text is required for translation.' });
  }

  try {
    let data;
    try {
      const engineResponse = await requestAdaptiveEngine('/translate', {
        method: 'POST',
        body: {
          text: cleanedText,
          src_lang: srcLang,
          tgt_lang: tgtLang,
        },
      });
      data = engineResponse?.data || engineResponse;
    } catch (engineError) {
      if (engineError?.statusCode === 400) {
        return res.status(400).json({ success: false, message: engineError.message });
      }
      data = await translateWithGroqFallback({
        text: cleanedText,
        srcLang,
        tgtLang,
      });
    }

    if (req.user?._id) {
      await recordStudentActivity({
        userId: req.user._id,
        type: 'note_translated',
        metadata: { tgtLang: data?.tgt_lang || tgtLang },
      });
    }

    return res.json({ success: true, data });
  } catch (error) {
    const statusCode = error.statusCode || 502;
    return res.status(statusCode).json({
      success: false,
      message: error.message || 'Translation failed.',
    });
  }
};
