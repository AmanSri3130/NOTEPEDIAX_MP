import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Volume2,
  VolumeX,
  Play,
  Pause,
  RotateCcw,
  Radio,
  Brain,
  Copy,
  Check,
  Download,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../utils/api';

const ORPHEUS_VOICES = [
  { id: 'tara', label: 'Tara (Clear)' },
  { id: 'leah', label: 'Leah (Warm)' },
  { id: 'jess', label: 'Jess (Energetic)' },
  { id: 'leo', label: 'Leo (Calm)' },
  { id: 'dan', label: 'Dan (Tutor)' },
];

const formatClock = (seconds) => {
  const safe = Math.max(0, Math.round(seconds || 0));
  const mins = Math.floor(safe / 60).toString().padStart(2, '0');
  const secs = (safe % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
};

export default function VoiceExplainerOutput({ prompt }) {
  const [lecture, setLecture] = useState(null);
  const [voice, setVoice] = useState('tara');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [activeSegmentIdx, setActiveSegmentIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  const audioRef = useRef(null);
  const playbackGenRef = useRef(0);

  const stopAllSpeech = useCallback(() => {
    playbackGenRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    stopAllSpeech();

    const generateLecture = async () => {
      if (!prompt || !prompt.trim()) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError('');
      setCurrentTime(0);
      setActiveSegmentIdx(0);

      try {
        const res = await api.post(
          '/voice-explainer/generate',
          { prompt: prompt.trim(), voice },
          { signal: controller.signal }
        );
        if (active && res.data?.success) {
          setLecture(res.data.data);
        }
      } catch (err) {
        if (err.name === 'AbortError' || err.code === 'ERR_CANCELED') return;
        if (active) {
          setError(err.response?.data?.message || 'Could not generate AI voice lecture.');
          setLecture(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    generateLecture();
    return () => {
      active = false;
      controller.abort();
      stopAllSpeech();
    };
  }, [prompt, voice, stopAllSpeech]);

  const segments = lecture?.segments || [];
  const duration = lecture?.duration || segments[segments.length - 1]?.end || 30;
  const hasNeuralAudio = Boolean(lecture?.audioDataUrl);

  // Progress timer & active segment tracking when playing without native <audio> timeupdate
  useEffect(() => {
    if (!isPlaying || hasNeuralAudio) return undefined;
    const timer = setInterval(() => {
      setCurrentTime((prev) => {
        const next = Math.min(duration, prev + 0.5 * playbackSpeed);
        if (next >= duration) {
          setIsPlaying(false);
          return duration;
        }
        return next;
      });
    }, 500);
    return () => clearInterval(timer);
  }, [isPlaying, hasNeuralAudio, duration, playbackSpeed]);

  // Keep HTMLAudioElement properties synchronized
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = playbackSpeed;
    audio.muted = isMuted;
  }, [playbackSpeed, isMuted]);

  const speakSegmentsFrom = useCallback(
    (startIndex, speed = playbackSpeed, muted = isMuted) => {
      if (!segments.length) return;
      const gen = ++playbackGenRef.current;

      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setIsPlaying(true);
        return;
      }

      window.speechSynthesis.cancel();

      const speakNext = (idx) => {
        if (playbackGenRef.current !== gen) return;
        if (idx >= segments.length) {
          setIsPlaying(false);
          setCurrentTime(0);
          setActiveSegmentIdx(0);
          return;
        }

        const seg = segments[idx];
        setActiveSegmentIdx(idx);
        setCurrentTime(seg.start);

        const utterance = new SpeechSynthesisUtterance(seg.text);
        utterance.rate = speed;
        utterance.volume = muted ? 0 : 1;
        utterance.lang = 'en-US';
        utterance.onend = () => {
          if (playbackGenRef.current === gen) {
            speakNext(idx + 1);
          }
        };
        utterance.onerror = () => {
          if (playbackGenRef.current === gen) {
            setIsPlaying(false);
          }
        };
        window.speechSynthesis.speak(utterance);
      };

      setIsPlaying(true);
      speakNext(startIndex);
    },
    [segments, playbackSpeed, isMuted]
  );

  const togglePlay = () => {
    if (!segments.length) return;

    if (hasNeuralAudio && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.playbackRate = playbackSpeed;
        audioRef.current.muted = isMuted;
        audioRef.current.play().catch((err) => {
          toast.error(`Audio playback blocked: ${err.message}`);
        });
        setIsPlaying(true);
      }
      return;
    }

    if (isPlaying) {
      stopAllSpeech();
    } else {
      const startIdx = activeSegmentIdx < segments.length ? activeSegmentIdx : 0;
      speakSegmentsFrom(startIdx);
    }
  };

  const handleRestart = () => {
    stopAllSpeech();
    setCurrentTime(0);
    setActiveSegmentIdx(0);
    if (hasNeuralAudio && audioRef.current) {
      audioRef.current.currentTime = 0;
    }
  };

  const handleJumpToSegment = (idx) => {
    const seg = segments[idx];
    if (!seg) return;
    setActiveSegmentIdx(idx);
    setCurrentTime(seg.start);

    if (hasNeuralAudio && audioRef.current) {
      audioRef.current.currentTime = seg.start;
      audioRef.current.play().catch(() => {});
      setIsPlaying(true);
    } else {
      speakSegmentsFrom(idx);
    }
  };

  const handleSpeedToggle = () => {
    const speeds = [1, 1.25, 1.5, 2];
    const nextSpeed = speeds[(speeds.indexOf(playbackSpeed) + 1) % speeds.length];
    setPlaybackSpeed(nextSpeed);
    if (isPlaying && !hasNeuralAudio) {
      speakSegmentsFrom(activeSegmentIdx, nextSpeed, isMuted);
    }
  };

  const handleMuteToggle = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (isPlaying && !hasNeuralAudio) {
      speakSegmentsFrom(activeSegmentIdx, playbackSpeed, nextMuted);
    }
  };

  const handleCopyScript = () => {
    if (!segments.length) return;
    const scriptText = [
      lecture.title,
      '',
      ...segments.map((s) => `${s.heading}: ${s.text}`),
    ].join('\n');
    navigator.clipboard.writeText(scriptText);
    setCopied(true);
    toast.success('Lecture transcript copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-brand-border/60">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="h-6 px-2.5 rounded-md bg-emerald-500/10 text-emerald-500 font-mono text-[11px] font-bold flex items-center gap-1 border border-emerald-500/20">
            <Radio className="h-3 w-3" /> AI Voice Explainer
          </span>
          <span className="text-[11px] text-brand-muted font-mono">
            {loading
              ? 'Generating lecture script...'
              : lecture
                ? `${lecture.scriptModel} · ${lecture.ttsModel}`
                : 'Ready'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            aria-label="Voice preset"
            value={voice}
            onChange={(e) => setVoice(e.target.value)}
            className="px-2 py-1 text-[11px] rounded-lg border border-brand-border bg-brand-base text-brand-text font-medium outline-none"
          >
            {ORPHEUS_VOICES.map((v) => (
              <option key={v.id} value={v.id} className="bg-slate-900 text-slate-100">
                {v.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleSpeedToggle}
            className="px-2.5 py-1 text-xs rounded-lg border border-brand-border bg-brand-base hover:bg-brand-subtle text-brand-text font-mono font-bold transition-colors"
          >
            {playbackSpeed}x
          </button>

          {!loading && segments.length > 0 && (
            <button
              type="button"
              onClick={handleCopyScript}
              className="px-2.5 py-1 text-xs rounded-lg border border-brand-border bg-brand-base hover:bg-brand-subtle text-brand-text font-medium flex items-center gap-1 transition-colors"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          )}
        </div>
      </div>

      {loading && (
        <div className="p-6 rounded-2xl border border-brand-border bg-brand-card/60 flex items-center gap-2 text-emerald-400 font-mono text-xs">
          <Brain className="animate-pulse h-4 w-4" /> Writing spoken explanation and preparing voice synthesis for your prompt...
        </div>
      )}

      {!loading && error && (
        <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-400">
          {error}
        </div>
      )}

      {!loading && !error && lecture && (
        <>
          {hasNeuralAudio && (
            <audio
              ref={audioRef}
              src={lecture.audioDataUrl}
              onTimeUpdate={(e) => {
                const now = e.currentTarget.currentTime;
                setCurrentTime(now);
                const idx = segments.findIndex((s) => now >= s.start && now < s.end);
                if (idx >= 0) setActiveSegmentIdx(idx);
              }}
              onEnded={() => {
                setIsPlaying(false);
                setCurrentTime(0);
                setActiveSegmentIdx(0);
              }}
            />
          )}

          {/* Audio Waveform Player Card */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-transparent border border-emerald-500/30 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-brand-text font-display">{lecture.title}</h4>
                {lecture.ttsFallbackReason && (
                  <p className="text-[10px] text-brand-dim font-mono mt-0.5">{lecture.ttsFallbackReason}</p>
                )}
              </div>
              {hasNeuralAudio && (
                <a
                  href={lecture.audioDataUrl}
                  download="notepediax-voice-lecture.wav"
                  className="px-2.5 py-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-500 text-[11px] font-semibold flex items-center gap-1 hover:bg-emerald-500/20"
                >
                  <Download className="h-3 w-3" /> WAV
                </a>
              )}
            </div>

            {/* Animated Sound Wave Bars */}
            <div className="h-12 flex items-center justify-center gap-1">
              {Array.from({ length: 32 }).map((_, i) => {
                const progress = duration > 0 ? currentTime / duration : 0;
                const isActive = progress * 32 >= i;
                const barHeight = isPlaying
                  ? Math.sin(i * 0.45 + currentTime * 2) * 18 + 24
                  : ((i % 4) + 1) * 8;

                return (
                  <div
                    key={i}
                    style={{ height: `${barHeight}px` }}
                    className={`w-1.5 rounded-full transition-all duration-150 ${
                      isActive ? 'bg-emerald-500 shadow-sm' : 'bg-brand-border/80'
                    }`}
                  />
                );
              })}
            </div>

            {/* Player Controls */}
            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? 'Pause audio lecture' : 'Play audio lecture'}
                  className="h-10 w-10 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center shadow-lg transition-transform active:scale-95"
                >
                  {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 ml-0.5" />}
                </button>
                <div>
                  <span className="text-xs font-bold text-brand-text font-display block">
                    {isPlaying ? 'Speaking Lecture...' : 'Press Play to Listen'}
                  </span>
                  <span className="text-[10px] font-mono text-brand-muted">
                    {formatClock(currentTime)} / {formatClock(duration)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleMuteToggle}
                  aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                  className="p-2 rounded-xl text-brand-muted hover:text-brand-text border border-brand-border bg-brand-base transition-colors"
                  title={isMuted ? 'Unmute' : 'Mute'}
                >
                  {isMuted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleRestart}
                  aria-label="Restart audio lecture"
                  className="p-2 rounded-xl text-brand-muted hover:text-brand-text border border-brand-border bg-brand-base transition-colors"
                  title="Restart Audio"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Synchronized Interactive Transcript */}
          <div className="p-4 rounded-2xl border border-brand-border bg-brand-card space-y-2.5">
            <span className="text-[10px] font-mono uppercase font-bold text-brand-muted tracking-wider block">
              Synchronized Lecture Transcript (Click any section to play)
            </span>
            <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
              {segments.map((chunk, idx) => {
                const isCurrent = idx === activeSegmentIdx && (isPlaying || currentTime > 0);
                return (
                  <button
                    key={`${chunk.heading}-${idx}`}
                    type="button"
                    onClick={() => handleJumpToSegment(idx)}
                    className={`w-full text-left text-xs p-2.5 rounded-xl border transition-colors ${
                      isCurrent
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 font-medium'
                        : 'border-transparent hover:bg-brand-base text-brand-muted hover:text-brand-text'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono opacity-80 mb-0.5">
                      <span className="font-bold uppercase">{chunk.heading}</span>
                      <span>{formatClock(chunk.start)}</span>
                    </div>
                    <p className="leading-relaxed">{chunk.text}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {lecture.keyTakeaways?.length > 0 && (
            <div className="p-3.5 rounded-2xl border border-brand-border bg-brand-base/70 space-y-1.5">
              <span className="text-[10px] font-mono uppercase font-bold text-emerald-500 tracking-wider block">
                Key Takeaways
              </span>
              <ul className="space-y-1 text-xs text-brand-muted list-disc pl-4">
                {lecture.keyTakeaways.map((point, idx) => (
                  <li key={idx}>{point}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
