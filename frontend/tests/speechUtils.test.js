import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildTranscriptFromResults,
  formatSpeechError,
  getSpeechRecognitionConstructor,
  isSpeechRecognitionSupported,
  mergeBaseAndTranscript,
} from '../src/utils/speechUtils.js';

test('detects standard and webkit SpeechRecognition constructors', () => {
  class FakeSpeechRecognition {}
  assert.equal(isSpeechRecognitionSupported({}), false);
  assert.equal(getSpeechRecognitionConstructor({ SpeechRecognition: FakeSpeechRecognition }), FakeSpeechRecognition);
  assert.equal(isSpeechRecognitionSupported({ webkitSpeechRecognition: FakeSpeechRecognition }), true);
});

test('buildTranscriptFromResults preserves earlier segments across continuous pauses', () => {
  const results = [
    { 0: { transcript: 'Explain Gauss law' } },
    { 0: { transcript: '  for a charged sphere ' } },
    { 0: { transcript: '' } },
  ];
  assert.equal(
    buildTranscriptFromResults(results),
    'Explain Gauss law for a charged sphere'
  );
});

test('mergeBaseAndTranscript appends spoken text without losing existing prompt', () => {
  assert.equal(mergeBaseAndTranscript('', 'Wave optics'), 'Wave optics');
  assert.equal(mergeBaseAndTranscript('Physics:', 'Explain interference'), 'Physics: Explain interference');
  assert.equal(mergeBaseAndTranscript('Already typed', ''), 'Already typed');
});

test('formatSpeechError maps browser permission and silent-abort errors cleanly', () => {
  assert.match(formatSpeechError('not-allowed'), /Microphone access was blocked/);
  assert.match(formatSpeechError('no-speech'), /No speech was detected/);
  assert.equal(formatSpeechError('aborted'), '');
});
