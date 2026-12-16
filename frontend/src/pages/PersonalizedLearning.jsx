import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { engineApi } from '../services/adaptiveEngineService';
import ProfileHeaderWidget from '../components/personalized/ProfileHeaderWidget';
import MasteryTrackerWidget from '../components/personalized/MasteryTrackerWidget';
import RevisionAlertWidget from '../components/personalized/RevisionAlertWidget';
import RecommendationFeedWidget from '../components/personalized/RecommendationFeedWidget';
import DailyPlannerWidget from '../components/personalized/DailyPlannerWidget';
import OnboardModal from '../components/personalized/OnboardModal';
import DiagnosticModal from '../components/personalized/DiagnosticModal';
import CosmicLoader from '../components/animations/CosmicLoader';
import { Sparkles, Brain, Layers, Compass, Calendar, Lock } from 'lucide-react';

export default function PersonalizedLearning() {
  const { user } = useAuth();
  const isElite = user?.role === 'elite_student';
  const studentId = isElite ? (user?._id || user?.id || null) : null;

  const [profile, setProfile] = useState(null);
  const [learnerState, setLearnerState] = useState(null);
  const [revisionDue, setRevisionDue] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [todayPlan, setTodayPlan] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isOnboardOpen, setIsOnboardOpen] = useState(false);
  const [isDiagnosticOpen, setIsDiagnosticOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('ALL'); // 'ALL' | 'MASTERY' | 'PLAN' | 'RECOMMENDATIONS'

  // Load all adaptive intelligence data securely via the Node API gateway
  const applyOverview = useCallback((data) => {
    setProfile(data.profile || null);
    setLearnerState(data.learnerState || null);
    setRevisionDue(data.revisionDue || { topics_due: data.topicsDue || [], threshold: 0.5 });
    setRecommendations(data.recommendations || []);
    setTodayPlan(data.plan || null);
    setErrorMessage('');
  }, []);

  const fetchAllEngineData = useCallback(async (showLoading = true) => {
    if (!isElite) {
      setLoading(false);
      return;
    }

    if (showLoading) setLoading(true);
    else setRefreshing(true);

    try {
      const overviewRes = await engineApi.getOverview();
      if (overviewRes.success && overviewRes.data) {
        applyOverview(overviewRes.data);
      }
    } catch (err) {
      setErrorMessage(
        err.response?.data?.message ||
        'Could not reach the Adaptive Learning Engine. Ensure the engine service is running.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isElite, applyOverview]);

  useEffect(() => {
    if (!isElite) return undefined;
    let active = true;
    engineApi.getOverview()
      .then((overviewRes) => {
        if (active && overviewRes.success && overviewRes.data) {
          applyOverview(overviewRes.data);
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err.response?.data?.message ||
            'Could not reach the Adaptive Learning Engine. Ensure the engine service is running.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isElite, applyOverview]);

  const handleOnboardSuccess = (newStudent) => {
    setProfile(newStudent);
    fetchAllEngineData(true);
  };

  const handleDiagnosticComplete = () => {
    fetchAllEngineData(false);
  };

  const handleDataRefresh = () => {
    fetchAllEngineData(false);
  };

  if (!isElite) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4">
        <div className="max-w-lg w-full rounded-3xl border border-brand-border bg-brand-card p-8 text-center space-y-4 shadow-sm">
          <div className="h-14 w-14 rounded-2xl bg-brand-orange/10 text-brand-orange flex items-center justify-center mx-auto">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-brand-text font-jakarta">
            Elite Adaptive Learning Hub
          </h1>
          <p className="text-sm text-brand-muted">
            {user
              ? 'Personalized mastery tracking, spaced-revision alerts, and adaptive daily planning are available for Elite Student accounts.'
              : 'Sign in with an Elite Student account to access your personalized adaptive learning engine.'}
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              to={user ? '/courses' : '/login'}
              className="px-5 py-2.5 rounded-xl bg-brand-primary text-white text-xs font-bold uppercase tracking-wider hover:opacity-95 transition-all"
            >
              {user ? 'Explore Courses' : 'Sign In'}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
      {/* 1. Header & Goals Widget */}
      <ProfileHeaderWidget
        profile={profile}
        learnerState={learnerState}
        onOpenOnboard={() => setIsOnboardOpen(true)}
        onOpenDiagnostic={() => setIsDiagnosticOpen(true)}
        onRefresh={handleDataRefresh}
        loading={refreshing}
      />

      {errorMessage && (
        <div className="p-4 rounded-2xl border border-rose-500/30 bg-rose-500/5 text-xs font-medium text-rose-500">
          {errorMessage}
        </div>
      )}

      {/* If not onboarded yet, show friendly banner */}
      {!profile && !loading && !errorMessage && (
        <div className="p-6 rounded-3xl border border-brand-orange/30 bg-brand-orange/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-2xl bg-brand-orange/10 text-brand-orange flex items-center justify-center shrink-0">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-brand-text font-jakarta">
                Welcome to NotepediaX Adaptive Learning Engine!
              </h3>
              <p className="text-xs text-brand-muted mt-0.5">
                Set up your academic level and exam target to start personalized recommendation and schedule optimization.
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsOnboardOpen(true)}
            className="px-5 py-2.5 rounded-xl bg-brand-orange text-white text-xs font-bold uppercase tracking-wider hover:opacity-95 shadow-sm transition-all shrink-0 cursor-pointer"
          >
            Get Started Now
          </button>
        </div>
      )}

      {/* Navigation Filter Tabs */}
      <div className="flex items-center justify-between border-b border-brand-border pb-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {[
            { id: 'ALL', label: 'All Modules', icon: Layers },
            { id: 'MASTERY', label: 'Knowledge & Retention', icon: Brain },
            { id: 'PLAN', label: 'Daily Planner', icon: Calendar },
            { id: 'RECOMMENDATIONS', label: 'Recommendations', icon: Compass },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-brand-primary text-white shadow-xs'
                    : 'text-brand-muted hover:text-brand-text hover:bg-brand-primary-light'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <span className="hidden sm:inline-block text-[11px] font-semibold text-brand-muted font-mono">
          Engine v0.3.0 • Adaptive Core
        </span>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center">
          <CosmicLoader />
          <p className="text-xs font-semibold text-brand-muted mt-4">Connecting to Adaptive Learning Engine...</p>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Main Grid: Knowledge State & Revision Alerts */}
          {(activeTab === 'ALL' || activeTab === 'MASTERY') && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column: Topic Mastery Tracker */}
              <div className="lg:col-span-8">
                <MasteryTrackerWidget
                  learnerState={learnerState}
                  onTopicEventEmitted={handleDataRefresh}
                  loading={refreshing}
                />
              </div>

              {/* Right Column: Spaced Revision & Retention Alerts */}
              <div className="lg:col-span-4">
                <RevisionAlertWidget
                  revisionDueData={revisionDue}
                  onRevisionActionComplete={handleDataRefresh}
                  loading={refreshing}
                />
              </div>
            </div>
          )}

          {/* Daily Schedule & Planner */}
          {(activeTab === 'ALL' || activeTab === 'PLAN') && (
            <DailyPlannerWidget
              plan={todayPlan}
              studentId={studentId}
              onPlanUpdated={(newPlan) => {
                setTodayPlan(newPlan);
                handleDataRefresh();
              }}
              loading={refreshing}
            />
          )}

          {/* Ranked Recommendations Feed */}
          {(activeTab === 'ALL' || activeTab === 'RECOMMENDATIONS') && (
            <RecommendationFeedWidget
              recommendations={recommendations}
              onActivityComplete={handleDataRefresh}
              loading={refreshing}
            />
          )}
        </div>
      )}

      {/* Onboarding & Goals Modal */}
      <OnboardModal
        isOpen={isOnboardOpen}
        onClose={() => setIsOnboardOpen(false)}
        onOnboardSuccess={handleOnboardSuccess}
        currentProfile={profile}
      />

      {/* Diagnostic Assessment Modal */}
      <DiagnosticModal
        isOpen={isDiagnosticOpen}
        onClose={() => setIsDiagnosticOpen(false)}
        studentId={studentId}
        onDiagnosticComplete={handleDiagnosticComplete}
      />
    </div>
  );
}
