import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  FileText,
  History,
  Layers,
  LoaderCircle,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import SpeechMicButton from '../ui/SpeechMicButton';
import useSpeechRecognition from '../../hooks/useSpeechRecognition';

const DOMAIN_PRESETS = {
  elite_student: [
    'JEE Advanced Physics',
    'NEET Biology & Genetics',
    'JEE Organic Chemistry',
    'UPSC GS & Polity',
    'Computer Science & Algorithms',
  ],
  teacher: [
    'Curriculum & Lesson Design',
    'Exam Paper Blueprinting',
    'Pedagogy & Concept Mapping',
    'STEM Practicals & Misconceptions',
    'CBSE / Competitive Assessment',
  ],
};

const PIPELINE_STAGES = [
  { id: 1, name: 'Question Generator Agent', desc: 'Decomposes topic into targeted research angles' },
  { id: 2, name: 'Domain Research Agent', desc: 'Gathers syllabus & web evidence per question' },
  { id: 3, name: 'Report Compilation Agent', desc: 'Synthesizes findings into structured Markdown' },
];

export default function DeepResearchAgentPanel() {
  const { user } = useAuth();
  const isAuthorized = user?.role === 'elite_student' || user?.role === 'teacher';

  const presets = DOMAIN_PRESETS[user?.role] || DOMAIN_PRESETS.elite_student;
  const [topic, setTopic] = useState('');
  const [domain, setDomain] = useState(presets[0]);
  const [depth, setDepth] = useState('standard');
  const [running, setRunning] = useState(false);
  const [activeStage, setActiveStage] = useState(0);
  const [activeReport, setActiveReport] = useState(null);
  const [reports, setReports] = useState([]);
  const [activeTab, setActiveTab] = useState('report'); // 'report' | 'questions' | 'trace'
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const {
    isListening: isListeningSpeech,
    isSupported: isSpeechSupported,
    toggleListening: toggleSpeechListening,
    stopListening: stopSpeechListening,
  } = useSpeechRecognition({
    onTextChange: (combinedText) => setTopic(combinedText),
    onError: (message) => toast.error(message),
  });

  useEffect(() => {
    if (!isAuthorized) return undefined;
    let active = true;
    api.get('/deep-research/reports')
      .then((res) => {
        if (active && res.data?.success) {
          const list = res.data.data?.reports || [];
          setReports(list);
          if (list.length > 0) setActiveReport(list[0]);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.response?.data?.message || 'Could not load saved research reports.');
        }
      });
    return () => {
      active = false;
    };
  }, [isAuthorized]);

  useEffect(() => {
    if (!running) return undefined;
    const t1 = setTimeout(() => setActiveStage(2), 1800);
    const t2 = setTimeout(() => setActiveStage(3), 5500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [running]);

  if (!isAuthorized) return null;

  const handleRunResearch = async (event) => {
    event.preventDefault();
    if (!topic.trim() || !domain.trim() || running) return;
    stopSpeechListening();

    setRunning(true);
    setActiveStage(1);
    setError('');
    try {
      const response = await api.post('/deep-research/run', {
        topic: topic.trim(),
        domain: domain.trim(),
        depth,
      });
      const created = response.data?.data?.report;
      if (created) {
        setActiveReport(created);
        setReports((prev) => [created, ...prev.filter((r) => r._id !== created._id)]);
        setActiveTab('report');
        setTopic('');
        toast.success('Deep Research dossier compiled!');
      }
    } catch (requestError) {
      const msg = requestError.response?.data?.message || 'Deep Research pipeline failed.';
      setError(msg);
      toast.error(msg);
    } finally {
      setRunning(false);
      setActiveStage(0);
    }
  };

  const handleDeleteReport = async (reportId) => {
    try {
      await api.delete(`/deep-research/reports/${reportId}`);
      setReports((prev) => {
        const remaining = prev.filter((r) => r._id !== reportId);
        if (activeReport?._id === reportId) {
          setActiveReport(remaining[0] || null);
        }
        return remaining;
      });
      toast.success('Report deleted.');
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Failed to delete report.');
    }
  };

  const handleCopyMarkdown = () => {
    if (!activeReport?.reportMarkdown) return;
    navigator.clipboard.writeText(activeReport.reportMarkdown);
    setCopied(true);
    toast.success('Markdown report copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadMarkdown = () => {
    if (!activeReport?.reportMarkdown) return;
    const slug = activeReport.topic
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'deep-research-report';
    const blob = new Blob([activeReport.reportMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const portalTag = user?.role === 'teacher' ? 'TEACHER PORTAL' : 'ELITE STUDENT PORTAL';

  return (
    <section className="mb-8 rounded-3xl border border-indigo-500/25 bg-brand-card p-6 shadow-sm">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-brand-border">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/25 text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-500">
              <Compass className="h-3.5 w-3.5" />
              AI Domain Deep Research Agent
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-orange/10 border border-brand-orange/25 text-[10px] font-mono font-bold uppercase tracking-wider text-brand-orange">
              <Sparkles className="h-3 w-3" />
              {portalTag} ONLY
            </span>
          </div>
          <h2 className="font-display text-lg font-bold text-brand-text">
            Multi-Agent Domain Deep Research Studio
          </h2>
          <p className="text-xs text-brand-muted max-w-2xl">
            {user?.role === 'teacher'
              ? 'Deploys Question Generator, Domain Researcher, and Report Compiler agents to prepare curriculum briefs, misconception analyses, and exam-aligned teaching guides.'
              : 'Deploys Question Generator, Domain Researcher, and Report Compiler agents to synthesize deep exam mastery dossiers grounded in your syllabus.'}
          </p>
        </div>
      </div>

      {error && (
        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-500">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Research Launcher Form */}
      <form onSubmit={handleRunResearch} className="mt-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6">
            <label className="block text-[10px] font-mono uppercase tracking-wider text-brand-dim font-bold mb-1.5">
              Research Topic
            </label>
            <div className="relative">
              <input
                type="text"
                required
                minLength={3}
                maxLength={300}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder={
                  user?.role === 'teacher'
                    ? 'e.g. Common student misconceptions in Electromagnetic Induction & Faraday Laws'
                    : 'e.g. Rotational Dynamics, Moment of Inertia & Rolling Motion edge cases'
                }
                className="w-full rounded-xl border border-brand-border bg-brand-base pl-3.5 pr-11 py-2.5 text-xs text-brand-text outline-none focus:border-indigo-500"
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2">
                <SpeechMicButton
                  isListening={isListeningSpeech}
                  isSupported={isSpeechSupported}
                  onClick={() => toggleSpeechListening(topic)}
                  disabled={running}
                  titleStart="Dictate research topic"
                  titleStop="Stop dictation"
                />
              </div>
            </div>
          </div>

          <div className="md:col-span-4">
            <label className="block text-[10px] font-mono uppercase tracking-wider text-brand-dim font-bold mb-1.5">
              Target Domain
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="e.g. JEE Advanced Physics"
              className="w-full rounded-xl border border-brand-border bg-brand-base px-3.5 py-2.5 text-xs text-brand-text outline-none focus:border-indigo-500"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[10px] font-mono uppercase tracking-wider text-brand-dim font-bold mb-1.5">
              Depth
            </label>
            <select
              value={depth}
              onChange={(e) => setDepth(e.target.value)}
              className="w-full rounded-xl border border-brand-border bg-brand-base px-3 py-2.5 text-xs font-semibold text-brand-text outline-none focus:border-indigo-500"
            >
              <option value="standard">Standard (4 Qs)</option>
              <option value="comprehensive">Deep (5 Qs)</option>
            </select>
          </div>
        </div>

        {/* Domain Presets + Launch Button */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {presets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDomain(preset)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-all cursor-pointer ${
                  domain === preset
                    ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500'
                    : 'border-brand-border bg-brand-base text-brand-muted hover:text-brand-text'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={running || topic.trim().length < 3 || domain.trim().length < 2}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-md hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            {running ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            {running ? 'Agents Researching...' : 'Run Deep Research'}
          </button>
        </div>
      </form>

      {/* Multi-Agent Progress Stepper */}
      {running && (
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-3">
          {PIPELINE_STAGES.map((stage) => {
            const done = activeStage > stage.id;
            const current = activeStage === stage.id;
            return (
              <div
                key={stage.id}
                className={`rounded-2xl border p-3.5 transition-all ${
                  current
                    ? 'border-indigo-500 bg-indigo-500/10'
                    : done
                      ? 'border-emerald-500/40 bg-emerald-500/5'
                      : 'border-brand-border bg-brand-base/60 opacity-60'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-brand-text">
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                  ) : current ? (
                    <LoaderCircle className="h-4 w-4 text-indigo-500 animate-spin shrink-0" />
                  ) : (
                    <Bot className="h-4 w-4 text-brand-muted shrink-0" />
                  )}
                  <span>{stage.name}</span>
                </div>
                <p className="text-[11px] text-brand-muted mt-1">{stage.desc}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Results + Saved History Grid */}
      {(activeReport || reports.length > 0) && (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Saved Reports History */}
          <div className="lg:col-span-4 rounded-2xl border border-brand-border bg-brand-base/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-brand-text flex items-center gap-1.5">
                <History className="h-4 w-4 text-indigo-500" />
                Saved Dossiers ({reports.length})
              </span>
            </div>
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {reports.map((rep) => {
                const isSelected = activeReport?._id === rep._id;
                return (
                  <div
                    key={rep._id}
                    className={`rounded-xl border p-3 transition-all ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-500/10'
                        : 'border-brand-border bg-brand-card hover:border-indigo-500/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveReport(rep)}
                        className="text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <p className="text-xs font-bold text-brand-text line-clamp-2">{rep.topic}</p>
                        <p className="text-[10px] font-mono text-brand-muted mt-1 truncate">
                          {rep.domain} &bull; {rep.questions?.length || 0} Qs
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteReport(rep._id)}
                        title="Delete report"
                        className="p-1 rounded-lg text-brand-muted hover:text-rose-500 hover:bg-rose-500/10 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Active Report Viewer */}
          {activeReport && (
            <div className="lg:col-span-8 rounded-2xl border border-brand-border bg-brand-base/50 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-brand-border">
                <div className="min-w-0">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-500">
                    {activeReport.domain} &bull; {activeReport.depth}
                  </span>
                  <h3 className="text-sm font-bold text-brand-text mt-0.5 truncate">
                    {activeReport.topic}
                  </h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyMarkdown}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-brand-border bg-brand-card px-3 py-1.5 text-xs font-semibold text-brand-text hover:bg-brand-primary-light cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadMarkdown}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export .md
                  </button>
                </div>
              </div>

              {/* View Tabs */}
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'report', label: 'Compiled Report', icon: FileText },
                  { id: 'questions', label: `Questions & Findings (${activeReport.findings?.length || 0})`, icon: Layers },
                  { id: 'trace', label: `Agent Trace & Sources (${activeReport.sources?.length || 0})`, icon: Bot },
                ].map((tab) => {
                  const TabIcon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        activeTab === tab.id
                          ? 'bg-indigo-600 text-white'
                          : 'bg-brand-card border border-brand-border text-brand-muted hover:text-brand-text'
                      }`}
                    >
                      <TabIcon className="h-3.5 w-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Tab Content */}
              <div className="max-h-[520px] overflow-y-auto pr-1">
                {activeTab === 'report' && (
                  <div className="prose prose-sm dark:prose-invert max-w-none prose-headings:text-brand-text prose-p:text-brand-body prose-strong:text-brand-text prose-table:border-collapse prose-td:border prose-td:border-brand-border prose-th:border prose-th:border-brand-border">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {activeReport.reportMarkdown}
                    </ReactMarkdown>
                  </div>
                )}

                {activeTab === 'questions' && (
                  <div className="space-y-3">
                    {(activeReport.findings || []).map((item, idx) => (
                      <div key={idx} className="rounded-xl border border-brand-border bg-brand-card p-4 space-y-2">
                        <h4 className="text-xs font-bold text-indigo-500">
                          Q{idx + 1}. {item.question}
                        </h4>
                        <div className="prose prose-xs dark:prose-invert max-w-none text-xs text-brand-body">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {item.summary}
                          </ReactMarkdown>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === 'trace' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-brand-dim">
                        Multi-Agent Execution Trace
                      </h4>
                      {(activeReport.agentTrace || []).map((step, idx) => (
                        <div key={idx} className="flex items-center justify-between rounded-xl border border-brand-border bg-brand-card px-3.5 py-2.5 text-xs">
                          <div>
                            <p className="font-bold text-brand-text">{step.agent}</p>
                            <p className="text-[11px] text-brand-muted">{step.detail}</p>
                          </div>
                          <span className="font-mono text-[11px] text-emerald-500 font-bold">
                            {(step.durationMs / 1000).toFixed(2)}s
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-brand-dim">
                        Grounded Sources ({activeReport.sources?.length || 0})
                      </h4>
                      {activeReport.sources?.length ? (
                        activeReport.sources.map((src, idx) => (
                          <div key={idx} className="rounded-xl border border-brand-border bg-brand-card p-3 text-xs space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-brand-text">{src.title}</span>
                              <span className="px-2 py-0.5 rounded bg-brand-base text-[10px] font-mono uppercase text-brand-muted">
                                {src.type}
                              </span>
                            </div>
                            {src.snippet && <p className="text-[11px] text-brand-muted line-clamp-2">{src.snippet}</p>}
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-brand-muted">Synthesized using domain LLM reasoning (no external search snippets attached).</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
