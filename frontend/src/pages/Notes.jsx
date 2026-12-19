import { useState } from 'react';
import { BookOpenCheck, ExternalLink, RefreshCw, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const COMPX_URL = 'https://compx-delta.vercel.app/';

export default function Notes() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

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
      </div>
    </div>
  );
}
