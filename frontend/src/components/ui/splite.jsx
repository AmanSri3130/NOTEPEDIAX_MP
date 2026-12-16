import React, { Suspense, lazy } from 'react';
import { Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

const Spline = lazy(() => import('@splinetool/react-spline'));

class SplineErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center bg-gradient-to-br from-brand-primary/15 via-transparent to-brand-orange/15">
          <div className="h-14 w-14 rounded-2xl bg-brand-primary/15 border border-brand-primary/30 flex items-center justify-center text-brand-primary">
            <Sparkles className="h-7 w-7" />
          </div>
          <p className="text-xs font-semibold text-brand-muted max-w-[220px]">
            Interactive 3D Adaptive Neural Core
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

export function SplineScene({ scene, className }) {
  return (
    <SplineErrorBoundary>
      <Suspense
        fallback={
          <div className="w-full h-full flex items-center justify-center">
            <span className="h-8 w-8 rounded-full border-4 border-brand-primary border-t-transparent animate-spin" />
          </div>
        }
      >
        <div className={cn('w-full h-full', className)}>
          <Spline scene={scene} className="w-full h-full" />
        </div>
      </Suspense>
    </SplineErrorBoundary>
  );
}

export default SplineScene;
