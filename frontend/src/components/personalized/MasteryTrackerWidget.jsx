import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BarChart3, Clock, Zap, Check, AlertCircle } from 'lucide-react';
import { ProductCard } from '@/components/ui/cards-1';
import useTrackLearningEvent from '../../hooks/useTrackLearningEvent';
import toast from 'react-hot-toast';

const TOPIC_META = {
  physics_vectors_basics: {
    title: 'Vectors & Coordinate Algebra',
    subject: 'Physics',
    imageUrl: 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=900&q=80',
    keyConcept: 'Resolve vectors via orthogonal components: A = Ax·î + Ay·ĵ, dot product A·B = |A||B|cosθ.',
  },
  physics_kinematics_1d: {
    title: 'Kinematics: 1D Rectilinear Motion',
    subject: 'Physics',
    imageUrl: 'https://images.unsplash.com/photo-1509228468518-180dd4864904?auto=format&fit=crop&w=900&q=80',
    keyConcept: 'Constant acceleration equations: v = u + at, s = ut + ½at², v² - u² = 2as.',
  },
  physics_electrostatics_ef: {
    title: 'Electrostatics: Electric Fields & Flux',
    subject: 'Physics',
    imageUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=900&q=80',
    keyConcept: 'Gauss Law: Φ = ∮ E·dA = q_enclosed / ε₀. Field lines originate on positive charges.',
  },
  physics_electrostatics_pot: {
    title: 'Electrostatic Potential & Capacitance',
    subject: 'Physics',
    imageUrl: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=80',
    keyConcept: 'Potential V = kQ/r and energy stored in capacitor U = ½CV² = Q²/(2C).',
  },
  chemistry_mole_concept: {
    title: 'Mole Concept & Stoichiometry',
    subject: 'Chemistry',
    imageUrl: 'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?auto=format&fit=crop&w=900&q=80',
    keyConcept: '1 mole = 6.022 × 10²³ entities; Molarity M = moles of solute / volume of solution (L).',
  },
  maths_calculus_limits: {
    title: 'Calculus: Limits & Continuity',
    subject: 'Maths',
    imageUrl: 'https://images.unsplash.com/photo-1596495577886-d920f1fb7238?auto=format&fit=crop&w=900&q=80',
    keyConcept: 'lim(x→0) sin(x)/x = 1; continuous at x = a iff LHL = RHL = f(a).',
  },
};

const DEFAULT_IMAGE_URL =
  'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=900&q=80';

export default function MasteryTrackerWidget({
  learnerState,
  onTopicEventEmitted,
}) {
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [simulatingTopic, setSimulatingTopic] = useState(null);
  const [flippedCards, setFlippedCards] = useState({});
  const [bookmarkedTopics, setBookmarkedTopics] = useState({});
  const { trackQuestionAttempt, trackFlashcardReview } = useTrackLearningEvent();

  const topicMastery = learnerState?.topic_mastery || {};
  const retentionScores = learnerState?.retention_scores || {};
  const topicKeys = Object.keys(topicMastery);

  const topicsList = (topicKeys.length > 0 ? topicKeys : Object.keys(TOPIC_META)).map((tKey) => {
    const rawVal = topicMastery[tKey];
    const mastery = typeof rawVal === 'number' ? rawVal : rawVal?.mastery || 0.5;
    const retentionData = retentionScores[tKey] || {};
    const retention = typeof retentionData.score === 'number' ? retentionData.score : mastery;
    const daysSince = retentionData.days_since_last_seen || 0.0;
    const meta = TOPIC_META[tKey] || {
      title: tKey.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      subject: tKey.split('_')[0].toUpperCase(),
      imageUrl: DEFAULT_IMAGE_URL,
      keyConcept: `Active recall flashcard for ${tKey.replace(/_/g, ' ')}.`,
    };

    return {
      id: tKey,
      title: meta.title,
      subject: meta.subject,
      imageUrl: meta.imageUrl,
      keyConcept: meta.keyConcept,
      mastery: Math.min(1, Math.max(0, mastery)),
      retention: Math.min(1, Math.max(0, retention)),
      daysSinceLastSeen: daysSince,
    };
  });

  const filteredTopics = topicsList.filter((t) => {
    if (subjectFilter === 'ALL') return true;
    return t.subject.toLowerCase() === subjectFilter.toLowerCase();
  });

  const handleQuickAttempt = async (e, topicId, isCorrect) => {
    e.preventDefault();
    e.stopPropagation();
    setSimulatingTopic(topicId);
    try {
      await trackQuestionAttempt({
        question_id: `demo_q_${Date.now()}`,
        topic_id: topicId,
        difficulty: 0.6,
        correct: isCorrect,
        response_time_seconds: 25,
        showToast: true,
      });
      onTopicEventEmitted?.();
    } finally {
      setTimeout(() => setSimulatingTopic(null), 600);
    }
  };

  const handleBookmarkFlashcard = async (topic) => {
    setBookmarkedTopics((prev) => ({ ...prev, [topic.id]: !prev[topic.id] }));
    const res = await trackFlashcardReview({
      card_id: `flashcard_bookmark_${topic.id}`,
      topic_id: topic.id,
      recalled_correctly: true,
      confidence_rating: 4,
      showToast: false,
    });
    if (res?.success) {
      toast.success(`Flashcard "${topic.title}" bookmarked & retention refreshed!`, { icon: '🔖' });
      onTopicEventEmitted?.();
    } else {
      toast.success(`Saved "${topic.title}" to your revision deck!`, { icon: '🔖' });
    }
  };

  const toggleFlip = (topicId) => {
    setFlippedCards((prev) => ({ ...prev, [topicId]: !prev[topicId] }));
  };

  return (
    <div className="rounded-3xl border border-brand-border bg-brand-card p-6 shadow-sm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-brand-border">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-brand-primary/10 text-brand-primary flex items-center justify-center">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-brand-text font-jakarta flex items-center gap-2">
              Knowledge & Retention Flashcards
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-brand-primary/10 text-brand-primary">
                {topicsList.length} Cards
              </span>
            </h2>
            <p className="text-xs text-brand-muted">
              Click any flashcard to flip & review key formulas, bookmark for spaced revision, or log live mastery telemetry.
            </p>
          </div>
        </div>

        {/* Subject Filter Tabs */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-brand-base/80 border border-brand-border">
          {['ALL', 'Physics', 'Chemistry', 'Maths'].map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => setSubjectFilter(sub)}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                subjectFilter === sub
                  ? 'bg-white dark:bg-brand-card text-brand-primary shadow-xs'
                  : 'text-brand-muted hover:text-brand-text'
              }`}
            >
              {sub}
            </button>
          ))}
        </div>
      </div>

      {/* Flashcard Grid using ProductCard (cards-1) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-5">
        <AnimatePresence>
          {filteredTopics.map((topic) => {
            const masteryPct = Math.round(topic.mastery * 100);
            const retentionPct = Math.round(topic.retention * 100);

            let badgeStyle = 'bg-red-500/90 text-white border-red-400';
            let barStyle = 'bg-red-500';
            let levelLabel = 'Weak (<40%)';

            if (masteryPct >= 70) {
              badgeStyle = 'bg-emerald-500/90 text-white border-emerald-400';
              barStyle = 'bg-emerald-500';
              levelLabel = 'High (>70%)';
            } else if (masteryPct >= 40) {
              badgeStyle = 'bg-amber-500/90 text-white border-amber-400';
              barStyle = 'bg-amber-500';
              levelLabel = 'Medium (40-70%)';
            }

            const telemetryFooter = (
              <div className="space-y-3">
                {/* Progress Bar: Topic Mastery */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-brand-muted">Mastery Score</span>
                    <span className="font-bold text-brand-text font-jakarta">{masteryPct}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-brand-border overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${masteryPct}%` }}
                      transition={{ duration: 0.7, ease: 'easeOut' }}
                      className={`h-full rounded-full ${barStyle}`}
                    />
                  </div>
                </div>

                {/* Retention & Last Studied */}
                <div className="flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3 text-brand-orange" />
                    <span className="text-brand-muted">Retention:</span>
                    <strong className={retentionPct < 50 ? 'text-red-500 font-bold' : 'text-brand-text font-bold'}>
                      {retentionPct}%
                    </strong>
                  </div>
                  <span className="text-brand-muted">
                    {topic.daysSinceLastSeen > 0 ? `${topic.daysSinceLastSeen.toFixed(1)}d ago` : 'Studied today'}
                  </span>
                </div>

                {/* Telemetry Controls */}
                <div className="pt-2 border-t border-brand-border/50 flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-brand-muted flex items-center gap-1">
                    <Zap className="h-3 w-3 text-brand-orange" />
                    Recall Check:
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => handleQuickAttempt(e, topic.id, true)}
                      disabled={simulatingTopic === topic.id}
                      className="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Check className="h-3 w-3" />
                      + Correct
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleQuickAttempt(e, topic.id, false)}
                      disabled={simulatingTopic === topic.id}
                      className="px-2 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <AlertCircle className="h-3 w-3" />
                      - Missed
                    </button>
                  </div>
                </div>
              </div>
            );

            return (
              <motion.div
                key={topic.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
              >
                <ProductCard
                  imageUrl={topic.imageUrl}
                  title={topic.title}
                  category={`${topic.subject} • ${masteryPct}% Mastery • ${retentionPct}% Retention`}
                  href={`#${topic.id}`}
                  saved={Boolean(bookmarkedTopics[topic.id])}
                  onSave={() => handleBookmarkFlashcard(topic)}
                  flipped={Boolean(flippedCards[topic.id])}
                  onFlip={() => toggleFlip(topic.id)}
                  badge={
                    <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border backdrop-blur-sm ${badgeStyle}`}>
                      {levelLabel}
                    </span>
                  }
                  backContent={
                    <div className="space-y-2">
                      <p className="text-xs text-brand-muted leading-relaxed bg-brand-base/70 p-3 rounded-xl border border-brand-border/60">
                        {topic.keyConcept}
                      </p>
                      <span className="inline-block text-[10px] font-mono text-brand-muted">
                        Node: {topic.id}
                      </span>
                    </div>
                  }
                  metaSlot={telemetryFooter}
                />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
