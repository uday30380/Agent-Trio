import { Suspense, lazy } from 'react';

const StoryScene3DCanvas = lazy(() => import('./StoryScene3D.jsx'));

/**
 * Shared lazy-loading boundary for the Three.js 3D Venue Twin so Three.js loads
 * asynchronously without blocking first paint on non-3D views or initial HTML parse.
 */
export default function StoryScene3D(props) {
  const heightClass = props.heightClass || 'h-[340px] sm:h-[390px]';
  return (
    <Suspense
      fallback={
        <div
          className={`bg-sidebar border border-sidebar-surface rounded-lg overflow-hidden shadow-lg flex items-center justify-center ${heightClass} text-sidebar-muted font-mono text-xs`}
          aria-busy="true"
          aria-label="Loading 3D venue twin"
        >
          Initializing 3D Venue Twin…
        </div>
      }
    >
      <StoryScene3DCanvas {...props} />
    </Suspense>
  );
}
