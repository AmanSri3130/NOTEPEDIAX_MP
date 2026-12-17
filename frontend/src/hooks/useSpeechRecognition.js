import { useState, useEffect, useRef, useCallback } from 'react';
import {
  buildTranscriptFromResults,
  formatSpeechError,
  getSpeechRecognitionConstructor,
  isSpeechRecognitionSupported,
  mergeBaseAndTranscript,
} from '../utils/speechUtils';

/**
 * Shared React hook for Browser Web Speech API dictation.
 * Supports continuous recognition, interim results, and safe appending to existing text.
 */
export function useSpeechRecognition({
  lang = 'en-US',
  onTextChange,
  onError,
} = {}) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState(null);

  const recognitionRef = useRef(null);
  const baseTextRef = useRef('');
  const onTextChangeRef = useRef(onTextChange);
  const onErrorRef = useRef(onError);
  const isListeningRef = useRef(false);

  onTextChangeRef.current = onTextChange;
  onErrorRef.current = onError;

  const isSupported = isSpeechRecognitionSupported();

  useEffect(() => {
    const SpeechRecognition = getSpeechRecognitionConstructor();
    if (!SpeechRecognition) return undefined;

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = lang;

    recognition.onresult = (event) => {
      const nextTranscript = buildTranscriptFromResults(event.results);
      setTranscript(nextTranscript);
      if (typeof onTextChangeRef.current === 'function') {
        onTextChangeRef.current(mergeBaseAndTranscript(baseTextRef.current, nextTranscript), nextTranscript);
      }
    };

    recognition.onerror = (event) => {
      const message = formatSpeechError(event.error);
      isListeningRef.current = false;
      setIsListening(false);
      if (message) {
        setError(message);
        onErrorRef.current?.(message, event.error);
      }
    };

    recognition.onend = () => {
      isListeningRef.current = false;
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      isListeningRef.current = false;
      try {
        recognition.abort();
      } catch {
        // Ignore teardown errors when recognition never started
      }
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }
    };
  }, [lang]);

  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return;
    isListeningRef.current = false;
    setIsListening(false);
    try {
      recognitionRef.current.stop();
    } catch {
      // Recognition may already be stopped
    }
  }, []);

  const startListening = useCallback((existingText = '') => {
    if (!isSupported || !recognitionRef.current) {
      const unsupportedMsg = 'Voice input is not supported in this browser. Try Chrome or Edge.';
      setError(unsupportedMsg);
      onErrorRef.current?.(unsupportedMsg, 'unsupported');
      return false;
    }

    if (isListeningRef.current) {
      stopListening();
      return false;
    }

    baseTextRef.current = String(existingText || '');
    setError(null);
    setTranscript('');

    try {
      recognitionRef.current.start();
      isListeningRef.current = true;
      setIsListening(true);
      return true;
    } catch (err) {
      // Abort stale session and retry once if recognition was still winding down
      try {
        recognitionRef.current.abort();
        recognitionRef.current.start();
        isListeningRef.current = true;
        setIsListening(true);
        return true;
      } catch {
        const message = formatSpeechError(err?.name);
        setError(message);
        onErrorRef.current?.(message, err?.name || 'start-failed');
        isListeningRef.current = false;
        setIsListening(false);
        return false;
      }
    }
  }, [isSupported, stopListening]);

  const toggleListening = useCallback((existingText = '') => {
    if (isListeningRef.current) {
      stopListening();
      return false;
    }
    return startListening(existingText);
  }, [startListening, stopListening]);

  return {
    isListening,
    isSupported,
    transcript,
    error,
    startListening,
    stopListening,
    toggleListening,
    setTranscript,
  };
}

export default useSpeechRecognition;
