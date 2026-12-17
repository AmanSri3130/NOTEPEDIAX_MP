export const getSpeechRecognitionConstructor = (win = typeof window !== 'undefined' ? window : undefined) => {
  if (!win) return null;
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
};

export const isSpeechRecognitionSupported = (win = typeof window !== 'undefined' ? window : undefined) =>
  Boolean(getSpeechRecognitionConstructor(win));

export const buildTranscriptFromResults = (results) => {
  if (!results || typeof results.length !== 'number') return '';
  const parts = [];
  for (let i = 0; i < results.length; i += 1) {
    const alternative = results[i]?.[0];
    const segment = typeof alternative?.transcript === 'string' ? alternative.transcript.trim() : '';
    if (segment) parts.push(segment);
  }
  return parts.join(' ').trim();
};

export const mergeBaseAndTranscript = (baseText, transcript) => {
  const cleanBase = String(baseText || '').trimEnd();
  const cleanTranscript = String(transcript || '').trim();
  if (!cleanTranscript) return String(baseText || '');
  if (!cleanBase) return cleanTranscript;
  return `${cleanBase} ${cleanTranscript}`;
};

export const formatSpeechError = (errorCode) => {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access was blocked. Allow microphone permissions in your browser and try again.';
    case 'audio-capture':
      return 'No microphone was detected on your device.';
    case 'no-speech':
      return 'No speech was detected. Please speak clearly and try again.';
    case 'network':
      return 'Speech recognition network error. Check your internet connection and try again.';
    case 'aborted':
      return '';
    default:
      return errorCode
        ? `Voice input stopped (${errorCode}). Please try again.`
        : 'Voice input could not be started.';
  }
};
