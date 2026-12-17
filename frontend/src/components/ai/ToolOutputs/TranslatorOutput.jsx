import React, { useState, useEffect } from 'react';
import { Sparkles, Brain, Check, Copy, Languages } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import toast from 'react-hot-toast';
import api from '../../../utils/api';

const TARGET_LANGUAGES = [
  { code: 'auto', label: 'Auto-detect from prompt' },
  { code: 'hin_Deva', label: 'Hindi (हिन्दी)' },
  { code: 'mar_Deva', label: 'Marathi (मराठी)' },
  { code: 'tel_Telu', label: 'Telugu (తెలుగు)' },
  { code: 'tam_Taml', label: 'Tamil (தமிழ்)' },
  { code: 'ben_Beng', label: 'Bengali (বাংলা)' },
  { code: 'guj_Gujr', label: 'Gujarati (ગુજરાતી)' },
  { code: 'kan_Knda', label: 'Kannada (ಕನ್ನಡ)' },
  { code: 'mal_Mlym', label: 'Malayalam (മലയാളം)' },
  { code: 'pan_Guru', label: 'Punjabi (ਪੰਜਾਬੀ)' },
  { code: 'ory_Orya', label: 'Odia (ଓଡ଼ିଆ)' },
  { code: 'asm_Beng', label: 'Assamese (অসমীয়া)' },
  { code: 'urd_Arab', label: 'Urdu (اردو)' },
  { code: 'san_Deva', label: 'Sanskrit (संस्कृतम्)' },
];

export default function TranslatorOutput({ prompt }) {
  const [targetLang, setTargetLang] = useState('auto');
  const [output, setOutput] = useState('');
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    const translateNotes = async () => {
      if (!prompt || !prompt.trim()) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setOutput('');

      try {
        const res = await api.post(
          '/translator/translate',
          {
            text: prompt.trim(),
            srcLang: 'eng_Latn',
            tgtLang: targetLang,
          },
          { signal: controller.signal }
        );

        const data = res.data?.data;
        if (isMounted) {
          setOutput(data?.translated_text || '');
          setMeta(data || null);
        }
      } catch (err) {
        if (err.name === 'AbortError' || err.code === 'ERR_CANCELED') return;
        const msg = err.response?.data?.message || 'Error translating notes. Please try again.';
        if (isMounted) {
          setOutput(`⚠️ ${msg}`);
          setMeta(null);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    translateNotes();
    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [prompt, targetLang]);

  const handleCopy = () => {
    navigator.clipboard.writeText(output);
    setCopied(true);
    toast.success('Translation copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-brand-border/60">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="h-6 px-2.5 rounded-md bg-violet-500/10 text-violet-500 font-mono text-[11px] font-bold flex items-center gap-1 border border-violet-500/20">
            <Sparkles className="h-3 w-3" /> IndicTransToolkit AI Translator
          </span>
          <span className="text-[11px] text-brand-muted font-mono">
            {loading
              ? 'Running IndicTrans2 pipeline...'
              : meta?.tgt_lang
                ? `${meta.target_language_name || ''} (${meta.tgt_lang})`
                : 'Ready'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-brand-border bg-brand-base px-2 py-1">
            <Languages className="h-3.5 w-3.5 text-violet-500 shrink-0" />
            <select
              aria-label="Target language"
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              className="bg-transparent text-[11px] font-medium text-brand-text outline-none cursor-pointer"
            >
              {TARGET_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code} className="bg-slate-900 text-slate-100">
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          {!loading && output && (
            <button
              type="button"
              onClick={handleCopy}
              className="px-2.5 py-1 text-xs rounded-lg border border-brand-border bg-brand-base hover:bg-brand-subtle text-brand-text font-medium flex items-center gap-1.5 transition-colors"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-4 rounded-xl border border-brand-border bg-brand-card/60 relative overflow-hidden text-sm text-brand-body leading-relaxed max-h-[500px] overflow-y-auto">
        {loading && !output ? (
          <div className="flex items-center gap-2 text-violet-400 font-mono text-xs">
            <Brain className="animate-pulse h-4 w-4" /> Converting study notes with IndicTrans2 FLORES-200...
          </div>
        ) : (
          <div className="prose prose-invert max-w-none prose-sm prose-headings:text-violet-400 prose-a:text-violet-500 prose-strong:text-brand-text prose-table:border-collapse prose-table:w-full prose-td:border prose-td:border-brand-border prose-th:border prose-th:border-brand-border prose-th:bg-brand-base">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {output}
            </ReactMarkdown>
          </div>
        )}
      </div>

      {meta?.engine && !loading && (
        <div className="flex items-center justify-between text-[10px] font-mono text-brand-dim">
          <span>Pipeline: {meta.engine}</span>
          <span>Model: {meta.model}</span>
        </div>
      )}
    </div>
  );
}
