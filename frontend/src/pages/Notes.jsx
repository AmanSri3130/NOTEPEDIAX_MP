import { useState } from 'react';
import { BookOpenCheck, ExternalLink, RefreshCw, Sparkles, Bot, Send, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';

const COMPX_URL = 'https://compx-delta.vercel.app/';

export default function Notes() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [messages, setMessages] = useState([]);

  const handleAskTutor = async (e) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || asking) return;
    const nextHistory = [...messages, { role: 'user', content: q }];
    setMessages(nextHistory);
    setQuestion('');
    setAsking(true);
    try {
      const { data } = await api.post('/chatbot/ask', {
        question: q,
        history: nextHistory.slice(-6),
      });
      const answer = data?.data?.answer || 'No response received.';
      setMessages((prev) => [...prev, { role: 'assistant', content: answer }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: 'Unable to reach RAG Tutor right now. Please try again.' },
      ]);
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-brand-base text-brand-text flex flex-col">
      {/* Themed Top Bar */}
      <div className="border-b border-brand-border bg-brand-card/90 backdrop-blur-md px-4 sm:px-6 lg:px-8 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-brand-primary to-brand-orange text-white flex items-center justify-center shadow-sm">
              <BookOpenCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-sm sm:text-base font-extrabold text-brand-text leading-tight">
                Compx Notes &amp; Library
              </h1>
              <p className="text-[11px] text-brand-muted">
                Integrated natively inside NotepediaX
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setReloadKey((k) => k + 1);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-brand-border bg-brand-base px-3 py-1.5 text-xs font-semibold text-brand-text hover:border-brand-primary/50 transition-colors cursor-pointer"
              title="Reload Compx"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-brand-primary' : ''}`} />
              Reload
            </button>

            <button
              type="button"
              onClick={() => setTutorOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-brand-primary/30 bg-brand-primary/10 px-3 py-1.5 text-xs font-bold text-brand-primary hover:bg-brand-primary/20 transition-colors cursor-pointer"
            >
              <Bot className="h-3.5 w-3.5" />
              RAG Tutor
            </button>

            <button
              type="button"
              onClick={() => navigate('/personalized-learning')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-primary to-brand-orange px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Adaptive Hub
            </button>

            <a
              href={COMPX_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-brand-border bg-brand-base px-3 py-1.5 text-xs font-semibold text-brand-muted hover:text-brand-text transition-colors"
              title="Open Compx in new tab"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">External</span>
            </a>
          </div>
        </div>
      </div>

      {/* Same-tab Embedded Compx Site */}
      <div className="relative flex-1 w-full bg-brand-base">
        {loading && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-brand-base/80 backdrop-blur-sm">
            <div className="h-9 w-9 border-4 border-brand-primary border-t-transparent rounded-full animate-spin" />
            <p className="mt-3 text-xs font-mono text-brand-muted">
              Loading Compx Notes &amp; Library...
            </p>
          </div>
        )}
        <iframe
          key={reloadKey}
          src={COMPX_URL}
          title="Compx Notes & Library"
          onLoad={() => setLoading(false)}
          className="w-full h-[calc(100vh-8.5rem)] border-0 bg-brand-base"
          allow="clipboard-read; clipboard-write; fullscreen"
        />

        {/* NotepediaX RAG + Groq LLM Tutor Drawer */}
        {tutorOpen && (
          <aside className="fixed right-4 bottom-4 z-40 w-[calc(100vw-2rem)] max-w-md rounded-3xl border border-brand-border bg-brand-card shadow-2xl overflow-hidden flex flex-col max-h-[75vh]">
            <div className="flex items-center justify-between px-4 py-3 border-b border-brand-border bg-gradient-to-r from-brand-primary/10 to-brand-orange/10">
              <div className="flex items-center gap-2">
                <img
                  src="/images/tutor-avatar.svg"
                  alt="NotepediaX RAG Tutor"
                  className="h-7 w-7 rounded-lg object-cover"
                />
                <div>
                  <h2 className="text-xs font-extrabold text-brand-text">NotepediaX RAG Tutor</h2>
                  <p className="text-[10px] text-brand-muted">Grounded Notes + Groq LLM</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTutorOpen(false)}
                className="p-1 rounded-lg text-brand-muted hover:text-brand-text cursor-pointer"
                aria-label="Close RAG Tutor"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
              {messages.length === 0 ? (
                <p className="text-brand-muted text-center py-6">
                  Ask any question about your Compx notes, formulas, or PYQs.
                </p>
              ) : (
                messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`rounded-2xl px-3.5 py-2.5 leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'ml-8 bg-brand-primary text-white'
                        : 'mr-4 bg-brand-base border border-brand-border text-brand-text'
                    }`}
                  >
                    {m.content}
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAskTutor} className="p-3 border-t border-brand-border flex items-center gap-2 bg-brand-base/60">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask the RAG Tutor..."
                className="flex-1 rounded-xl border border-brand-border bg-brand-card px-3 py-2 text-xs text-brand-text outline-none focus:border-brand-primary"
              />
              <button
                type="submit"
                disabled={asking || !question.trim()}
                className="h-8 w-8 rounded-xl bg-brand-primary text-white flex items-center justify-center hover:bg-brand-primary-dark disabled:opacity-50 cursor-pointer"
                aria-label="Send question"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </aside>
        )}
      </div>
    </div>
  );
}
