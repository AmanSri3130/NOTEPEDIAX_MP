import useSpeechRecognition from '../../../hooks/useSpeechRecognition';

/**
 * Chatbot Speech-to-Text hook backed by the shared Web Speech API recognition hook.
 */
export function useSpeechToText(options = {}) {
  return useSpeechRecognition(options);
}

export default useSpeechToText;
