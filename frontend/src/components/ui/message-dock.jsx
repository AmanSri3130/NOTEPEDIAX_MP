import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BellRing, Send, X, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export function MessageDock({
  characters = [],
  onMessageSend,
  onCharacterSelect,
  onDockToggle,
  expandedWidth = 520,
  placeholder = (name) => `Ask or log note for ${name}...`,
  theme = 'light',
  enableAnimations = true,
  closeOnSend = true,
  autoFocus = true,
  className,
  onTriggerAction,
  actionLabel = 'Start Now',
}) {
  const [selectedIndex, setSelectedIndex] = React.useState(null);
  const [message, setMessage] = React.useState('');
  const inputRef = React.useRef(null);

  const isExpanded = selectedIndex !== null && characters[selectedIndex];
  const activeChar = isExpanded ? characters[selectedIndex] : null;

  const toggleCharacter = (idx) => {
    const nextIdx = selectedIndex === idx ? null : idx;
    setSelectedIndex(nextIdx);
    onDockToggle?.(nextIdx !== null);
    if (nextIdx !== null) {
      onCharacterSelect?.(characters[nextIdx], nextIdx);
      if (autoFocus) {
        setTimeout(() => inputRef.current?.focus(), 120);
      }
    }
  };

  const handleClose = () => {
    setSelectedIndex(null);
    onDockToggle?.(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!activeChar || !message.trim()) return;
    onMessageSend?.(message.trim(), activeChar, selectedIndex);
    setMessage('');
    if (closeOnSend) {
      handleClose();
    }
  };

  const isDark = theme === 'dark';

  return (
    <div className={cn('w-full flex flex-col items-center gap-3', className)}>
      {/* Expanded Next Best Action Reminder Card */}
      <AnimatePresence>
        {activeChar && (
          <motion.div
            initial={enableAnimations ? { opacity: 0, y: 10, scale: 0.97 } : false}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={enableAnimations ? { opacity: 0, y: 8, scale: 0.97 } : undefined}
            transition={{ duration: 0.22 }}
            style={{ maxWidth: `${expandedWidth}px` }}
            className={cn(
              'w-full rounded-2xl border p-4 shadow-lg transition-colors',
              isDark
                ? 'bg-slate-900/95 border-slate-700 text-slate-100'
                : 'bg-brand-card border-brand-border text-brand-text'
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={cn(
                    'h-10 w-10 rounded-xl flex items-center justify-center text-lg shrink-0 border border-black/10',
                    activeChar.backgroundColor || 'bg-brand-primary/15'
                  )}
                >
                  {activeChar.emoji}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand-orange/10 text-brand-orange border border-brand-orange/20">
                      <BellRing className="h-3 w-3" />
                      Next Best Action Reminder
                    </span>
                    {activeChar.badgeText && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-primary/10 text-brand-primary">
                        {activeChar.badgeText}
                      </span>
                    )}
                  </div>
                  <h4 className="mt-1.5 text-sm font-bold font-jakarta">
                    {activeChar.reminderTitle || activeChar.name}
                  </h4>
                  <p className="mt-0.5 text-xs text-brand-muted leading-relaxed">
                    {activeChar.reminderText || 'Recommended study action queued by the adaptive engine.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close reminder"
                className="p-1 rounded-lg text-brand-muted hover:text-brand-text hover:bg-brand-base transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {onTriggerAction && activeChar.payload && (
              <div className="mt-3 pt-3 border-t border-brand-border/60 flex items-center justify-between gap-3">
                <span className="text-[11px] font-medium text-brand-muted">
                  {activeChar.metaText || 'Ready to log or launch'}
                </span>
                <button
                  type="button"
                  onClick={() => onTriggerAction(activeChar.payload, activeChar, selectedIndex)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-primary to-brand-orange px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:opacity-95 transition-opacity cursor-pointer"
                >
                  <span>{actionLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Dock Pill */}
      <motion.div
        layout={enableAnimations}
        style={{ maxWidth: isExpanded ? `${expandedWidth}px` : '100%' }}
        className={cn(
          'w-fit max-w-full rounded-full border px-3 py-2 shadow-md flex flex-wrap items-center gap-2 transition-all',
          isDark
            ? 'bg-slate-900/95 border-slate-700 text-slate-100'
            : 'bg-brand-card border-brand-border text-brand-text'
        )}
      >
        <div className="flex items-center gap-2">
          {characters.map((char, idx) => {
            const isSelected = selectedIndex === idx;
            return (
              <motion.button
                key={`${char.name}-${idx}`}
                type="button"
                whileHover={enableAnimations ? { y: -3, scale: 1.08 } : undefined}
                whileTap={enableAnimations ? { scale: 0.95 } : undefined}
                onClick={() => toggleCharacter(idx)}
                title={char.reminderTitle || char.name}
                aria-label={`Select reminder ${char.name}`}
                className={cn(
                  'relative h-10 w-10 rounded-full flex items-center justify-center text-lg transition-all cursor-pointer border',
                  char.backgroundColor || 'bg-brand-primary/10',
                  isSelected
                    ? 'ring-2 ring-brand-primary ring-offset-2 border-brand-primary scale-105'
                    : 'border-black/10 hover:border-brand-primary/50'
                )}
                style={
                  char.gradientColors
                    ? { backgroundImage: `linear-gradient(135deg, ${char.gradientColors})` }
                    : undefined
                }
              >
                <span>{char.emoji}</span>
                {char.online && (
                  <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900" />
                )}
              </motion.button>
            );
          })}
        </div>

        {activeChar && (
          <form onSubmit={handleSubmit} className="flex items-center gap-2 flex-1 min-w-[200px] pl-1">
            <input
              ref={inputRef}
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                typeof placeholder === 'function' ? placeholder(activeChar.name) : placeholder
              }
              className={cn(
                'flex-1 rounded-full px-3.5 py-1.5 text-xs outline-none border transition-colors',
                isDark
                  ? 'bg-slate-800 border-slate-700 text-white placeholder:text-slate-400 focus:border-brand-primary'
                  : 'bg-brand-base border-brand-border text-brand-text placeholder:text-brand-muted focus:border-brand-primary'
              )}
            />
            <button
              type="submit"
              aria-label="Send reminder note"
              className="h-8 w-8 rounded-full bg-brand-primary text-white flex items-center justify-center hover:bg-brand-primary-dark transition-colors shrink-0 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
}

export default MessageDock;
