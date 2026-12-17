import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  HeartHandshake,
  Brain,
  Send,
  Square,
  Copy,
  Check,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import toast from 'react-hot-toast';
import SpeechMicButton from '../../ui/SpeechMicButton';
import useSpeechRecognition from '../../../hooks/useSpeechRecognition';

const MENTOR_SYSTEM_PROMPT = `You are the NotepediaX AI Mentor Chatbot — a supportive, practical academic mentor and exam strategy counselor for Indian school and competitive-exam students (Class 6–12, JEE, NEET, UPSC, Coding).

RULES:
- Diagnose the student's study gap, bottleneck, or career/exam question clearly.
- Provide actionable, concrete next steps (drills, prioritization, revision schedule, or conceptual guidance).
- Keep your tone encouraging, honest, and concise; format with clean Markdown headings, bullet points, or tables when helpful.
- Never invent user test scores or performance data that the student has not shared.`;

const MENTOR_MODEL = 'openai/gpt-oss-20b';

export default function MentorChatOutput({ prompt }) {
  const [messages, setMessages] = useState([]);
  const [followUp, setFollowUp] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const abortRef = useRef(null);
  const bottomRef = useRef(null);

  const {
    isListening: isListeningSpeech,
    isSupported: isSpeechSupported,
    toggleListening: toggleSpeechListening,
    stopListening: stopSpeechListening,
  } = useSpeechRecognition({
    onTextChange: (combinedText) => setFollowUp(combinedText),
    onError: (message) => toast.error(message),
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendToMentor = useCallback(async (userText, priorMessages = []) => {
    const trimmed = String(userText || '').trim();
    if (!trimmed) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const userMsg = { id: `u-${Date.now()}`, role: 'user', content: trimmed };
    const assistantId = `m-${Date.now() + 1}`;
    const assistantMsg = { id: assistantId, role: 'assistant', content: '' };

    setMessages([...priorMessages, userMsg, assistantMsg]);
    setStreaming(true);

    try {
      const apiKey =
        import.meta.env.VITE_GROQ_API_KEY_MENTOR ||
        import.meta.env.VITE_GROQ_API_KEY;
      if (!apiKey) {
        throw new Error('AI Mentor Groq API key is not configured.');
      }

      const apiMessages = [
        { role: 'system', content: MENTOR_SYSTEM_PROMPT },
        ...priorMessages
          .filter((m) => m.content)
          .slice(-8)
          .map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: trimmed },
      ];

      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: MENTOR_MODEL,
          messages: apiMessages,
          temperature: 0.6,
          stream: true,
        }),
      });

      if (!response.ok) {
        throw new Error(`Groq API error (${response.status})`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('Streaming response unavailable.');

      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data: ')) continue;
          const payload = line.slice(6).trim();
          if (payload === '[DONE]') break;
          try {
            const parsed = JSON.parse(payload);
            const delta = parsed.choices?.[0]?.delta?.content;
            if (delta) {
              fullText += delta;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, content: fullText } : m
                )
              );
            }
          } catch {
            // Ignore incomplete SSE JSON frames until the next chunk
          }
        }
      }

      if (!fullText.trim()) {
        throw new Error('The AI Mentor returned an empty response.');
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: `Unable to reach the AI Mentor right now (${err.message || 'request failed'}). Please try again.`,
                }
              : m
          )
        );
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setStreaming(false);
    }
  }, []);

  useEffect(() => {
    if (prompt && prompt.trim()) {
      sendToMentor(prompt, []);
    }
    return () => {
      abortRef.current?.abort();
    };
  }, [prompt, sendToMentor]);

  const handleFollowUpSubmit = (e) => {
    e.preventDefault();
    if (!followUp.trim() || streaming) return;
    stopSpeechListening();
    const nextText = followUp.trim();
    setFollowUp('');
    sendToMentor(nextText, messages);
  };

  const handleCopy = (id, content) => {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    toast.success('Mentor response copied!');
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-brand-border/60">
        <div className="flex items-center gap-2">
          <span className="h-6 px-2.5 rounded-md bg-rose-500/10 text-rose-500 font-mono text-[11px] font-bold flex items-center gap-1 border border-rose-500/20">
            <HeartHandshake className="h-3 w-3" /> AI Mentor Chatbot
          </span>
          <span className="text-[11px] text-brand-muted font-mono">
            {streaming ? 'Mentor is thinking...' : 'Interactive Strategy Counselor'}
          </span>
        </div>
      </div>

      <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`p-3.5 rounded-2xl border ${
              msg.role === 'user'
                ? 'bg-brand-primary/10 border-brand-primary/25 ml-6'
                : 'bg-brand-card/70 border-brand-border mr-2'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-brand-muted">
                {msg.role === 'user' ? 'You' : 'NotepediaX AI Mentor'}
              </span>
              {msg.role === 'assistant' && msg.content && !streaming && (
                <button
                  type="button"
                  onClick={() => handleCopy(msg.id, msg.content)}
                  className="px-2 py-0.5 text-[11px] rounded-md border border-brand-border bg-brand-base hover:bg-brand-subtle text-brand-text flex items-center gap-1 transition-colors"
                >
                  {copiedId === msg.id ? (
                    <Check className="h-3 w-3 text-emerald-500" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                </button>
              )}
            </div>

            {msg.role === 'assistant' && !msg.content && streaming ? (
              <div className="flex items-center gap-2 text-rose-400 font-mono text-xs py-1">
                <Brain className="animate-pulse h-4 w-4" /> Analyzing your study question...
              </div>
            ) : (
              <div className="prose prose-invert max-w-none prose-sm prose-headings:text-rose-400 prose-a:text-rose-400 prose-strong:text-brand-text prose-table:border-collapse prose-table:w-full prose-td:border prose-td:border-brand-border prose-th:border prose-th:border-brand-border prose-th:bg-brand-base text-brand-body leading-relaxed">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {msg.content}
                </ReactMarkdown>
              </div>
            )}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={handleFollowUpSubmit}
        className="flex items-center gap-2 pt-2 border-t border-brand-border/60"
      >
        <input
          type="text"
          value={followUp}
          onChange={(e) => setFollowUp(e.target.value)}
          placeholder="Ask a follow-up question to your AI Mentor..."
          className="flex-1 rounded-xl border border-brand-border bg-brand-base px-3.5 py-2.5 text-xs text-brand-text placeholder-brand-muted outline-none focus:border-rose-500"
        />
        <SpeechMicButton
          isListening={isListeningSpeech}
          isSupported={isSpeechSupported}
          onClick={() => toggleSpeechListening(followUp)}
          disabled={streaming}
          className="p-2.5 rounded-xl"
          titleStart="Dictate follow-up question"
          titleStop="Stop dictation"
        />
        {streaming ? (
          <button
            type="button"
            onClick={() => abortRef.current?.abort()}
            className="px-3 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 text-xs font-semibold flex items-center gap-1.5 border border-rose-500/30"
          >
            <Square className="h-3.5 w-3.5" /> Stop
          </button>
        ) : (
          <button
            type="submit"
            disabled={!followUp.trim()}
            className="px-3.5 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <Send className="h-3.5 w-3.5" /> Send
          </button>
        )}
      </form>
    </div>
  );
}
