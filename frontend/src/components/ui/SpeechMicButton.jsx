import { Mic, MicOff } from 'lucide-react';

export default function SpeechMicButton({
  isListening,
  isSupported = true,
  onClick,
  disabled = false,
  className = '',
  iconSizeClass = 'h-3.5 w-3.5',
  titleStart = 'Start Voice Input',
  titleStop = 'Stop Voice Input',
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={isListening ? titleStop : titleStart}
      aria-pressed={isListening}
      title={
        !isSupported
          ? 'Voice input requires Chrome or Edge (Web Speech API)'
          : isListening
            ? titleStop
            : titleStart
      }
      className={`p-1.5 rounded-lg border transition-colors flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed ${
        isListening
          ? 'bg-rose-500 text-white border-rose-600 animate-pulse shadow-sm'
          : 'bg-brand-card border-brand-border text-brand-muted hover:text-brand-text'
      } ${className}`}
    >
      {isListening ? <MicOff className={iconSizeClass} /> : <Mic className={iconSizeClass} />}
    </button>
  );
}
