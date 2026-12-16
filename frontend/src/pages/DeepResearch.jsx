import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import DeepResearchAgentPanel from '../components/dashboard/DeepResearchAgentPanel';

export default function DeepResearch() {
  const { user } = useAuth();
  const isAuthorized = user?.role === 'elite_student' || user?.role === 'teacher';

  if (!isAuthorized) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4">
        <div className="max-w-lg w-full rounded-3xl border border-brand-border bg-brand-card p-8 text-center space-y-4 shadow-sm">
          <div className="h-14 w-14 rounded-2xl bg-brand-orange/10 text-brand-orange flex items-center justify-center mx-auto">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-brand-text font-jakarta">
            Elite & Teacher Deep Research Portal
          </h1>
          <p className="text-sm text-brand-muted">
            The Multi-Agent Domain Deep Research studio is exclusively available on the Elite Student and Teacher portals.
          </p>
          <div className="pt-2">
            <Link
              to={user ? '/dashboard' : '/login'}
              className="inline-block px-5 py-2.5 rounded-xl bg-brand-primary text-white text-xs font-bold uppercase tracking-wider hover:opacity-95 transition-all"
            >
              {user ? 'Back to Dashboard' : 'Sign In'}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8 min-h-screen">
      <DeepResearchAgentPanel />
    </div>
  );
}
