const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_SPEECH_URL = 'https://api.groq.com/openai/v1/audio/speech';

const SCRIPT_MODEL = 'openai/gpt-oss-20b';
const TTS_MODEL = 'canopylabs/orpheus-v1-english';

const getVoiceGroqKey = () => {
  const key =
    process.env.VOICE_EXPLAINER_GROQ_API_KEY?.trim() ||
    process.env.GROQ_API_KEY?.trim();
  if (!key) {
    throw Object.assign(
      new Error('AI Voice Explainer is not configured. Set VOICE_EXPLAINER_GROQ_API_KEY or GROQ_API_KEY on the backend.'),
      { statusCode: 503 }
    );
  }
  return key;
};

const estimateDurationSeconds = (text) => {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(4, Math.round(words / 2.3));
};

const buildTimedSegments = (rawSegments) => {
  let cursor = 0;
  return rawSegments
    .map((seg, index) => {
      const text = String(seg?.text || '').trim();
      if (!text) return null;
      const heading = String(seg?.heading || `Part ${index + 1}`).trim().slice(0, 80);
      const declaredDuration = Number(seg?.durationSeconds);
      const length =
        Number.isFinite(declaredDuration) && declaredDuration >= 3 && declaredDuration <= 60
          ? Math.round(declaredDuration)
          : estimateDurationSeconds(text);
      const start = cursor;
      const end = cursor + length;
      cursor = end;
      return { heading, text, start, end };
    })
    .filter(Boolean);
};

export const parseLecturePayload = (rawContent, userPrompt) => {
  const cleaned = String(rawContent || '')
    .trim()
    .replace(/^```(?:json)?\s*|\s*```$/g, '');

  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  const candidateJson = jsonMatch ? jsonMatch[0] : cleaned;

  try {
    const parsed = JSON.parse(candidateJson);
    const segments = buildTimedSegments(Array.isArray(parsed?.segments) ? parsed.segments : []);
    if (segments.length > 0) {
      const duration = segments[segments.length - 1].end;
      const keyTakeaways = Array.isArray(parsed?.keyTakeaways)
        ? parsed.keyTakeaways.map((item) => String(item || '').trim()).filter(Boolean).slice(0, 5)
        : [];
      return {
        title: String(parsed?.title || 'AI Audio Lecture').trim().slice(0, 120),
        keyTakeaways,
        segments,
        duration,
      };
    }
  } catch {
    // Fall back to paragraph chunking from the model's prose below
  }

  const paragraphs = cleaned
    .split(/\n{2,}|(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map((chunk) => chunk.replace(/^[#*\-\d.)\s]+/, '').trim())
    .filter((chunk) => chunk.length >= 12)
    .slice(0, 6);

  const fallbackSegments = buildTimedSegments(
    (paragraphs.length > 0 ? paragraphs : [`Here is a spoken explanation for your request: ${userPrompt}`]).map(
      (text, idx) => ({
        heading: idx === 0 ? 'Overview' : `Concept ${idx + 1}`,
        text,
      })
    )
  );

  return {
    title: String(userPrompt || 'AI Audio Lecture').trim().slice(0, 90),
    keyTakeaways: [],
    segments: fallbackSegments,
    duration: fallbackSegments[fallbackSegments.length - 1]?.end || 12,
  };
};

export const trySynthesizeOrpheusAudio = async (spokenText, { apiKey, voice = 'tara' }) => {
  const safeInput = String(spokenText || '').trim().slice(0, 1800);
  if (!safeInput) {
    return { audioDataUrl: null, ttsProvider: 'browser-speech-synthesis' };
  }

  try {
    const response = await fetch(GROQ_SPEECH_URL, {
      method: 'POST',
      signal: AbortSignal.timeout(20000),
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: TTS_MODEL,
        voice,
        input: safeInput,
        response_format: 'wav',
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      return {
        audioDataUrl: null,
        ttsProvider: 'browser-speech-synthesis',
        ttsFallbackReason: errorText.includes('model_terms_required')
          ? 'Accept canopylabs/orpheus-v1-english terms in Groq Console for neural WAV synthesis; using browser speech synthesis.'
          : `Neural TTS unavailable (${response.status}); using browser speech synthesis.`,
      };
    }

    const arrayBuffer = await response.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString('base64');
    return {
      audioDataUrl: `data:audio/wav;base64,${base64}`,
      ttsProvider: 'groq-orpheus-v1-english',
      ttsFallbackReason: '',
    };
  } catch {
    return {
      audioDataUrl: null,
      ttsProvider: 'browser-speech-synthesis',
      ttsFallbackReason: 'Neural TTS timed out; using browser speech synthesis.',
    };
  }
};

export const generateVoiceLecture = async ({ prompt, voice = 'tara' }) => {
  const trimmedPrompt = String(prompt || '').trim();
  if (!trimmedPrompt) {
    throw Object.assign(new Error('Prompt or study notes text is required.'), { statusCode: 400 });
  }

  const apiKey = getVoiceGroqKey();
  const scriptModel = process.env.VOICE_EXPLAINER_MODEL?.trim() || SCRIPT_MODEL;

  const systemPrompt = `You are an expert educator creating a clear, engaging spoken audio masterclass for ANY topic or note excerpt supplied by a student.

Return strictly one valid JSON object matching this exact schema:
{
  "title": "Concise lecture title tailored to the input",
  "keyTakeaways": ["Key takeaway 1", "Key takeaway 2", "Key takeaway 3"],
  "segments": [
    { "heading": "Hook & Core Idea", "text": "Natural spoken explanation without markdown symbols." },
    { "heading": "How It Works", "text": "Step-by-step intuitive walkthrough with relatable analogy." },
    { "heading": "Key Formula or Principle", "text": "Important formulas, definitions, or rules spoken clearly in plain words." },
    { "heading": "Exam Tip & Recap", "text": "Common pitfall to avoid and quick memorable takeaway." }
  ]
}

Rules:
- Adapt 100% to the user's specific input topic or study notes. Never ignore their prompt or fall back to unrelated physics examples unless they asked about physics.
- Write in natural conversational spoken prose (no markdown asterisks, hashes, or LaTeX backslashes inside segment "text" because it will be read aloud by text-to-speech).
- Keep total script length around 120-200 words across 4 to 6 short segments so playback feels crisp (40-75 seconds).`;

  const response = await fetch(GROQ_CHAT_URL, {
    method: 'POST',
    signal: AbortSignal.timeout(30000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: scriptModel,
      temperature: 0.4,
      max_tokens: 2048,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: trimmedPrompt },
      ],
    }),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    console.error('Voice Explainer Groq error:', response.status, errBody.slice(0, 200));
    throw Object.assign(new Error(`Voice Explainer LLM request failed (${response.status}).`), {
      statusCode: 502,
    });
  }

  const chatData = await response.json();
  const content = chatData.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw Object.assign(new Error('Voice Explainer model returned an empty script.'), { statusCode: 502 });
  }

  const lecture = parseLecturePayload(content, trimmedPrompt);
  const fullSpokenScript = lecture.segments.map((seg) => seg.text).join(' ');
  const speech = await trySynthesizeOrpheusAudio(fullSpokenScript, { apiKey, voice });

  return {
    ...lecture,
    scriptModel,
    ttsModel: speech.audioDataUrl ? TTS_MODEL : 'Web Speech Synthesis',
    ttsProvider: speech.ttsProvider,
    ttsFallbackReason: speech.ttsFallbackReason || '',
    audioDataUrl: speech.audioDataUrl,
  };
};
