import { useApp } from '@/contexts/AppContext';

const SPARK_POSITIONS = [6, 14, 23, 34, 45, 57, 68, 79, 88, 95];

export function StadiumBackdrop() {
  const { silentMode } = useApp();

  return (
    <div className="stadium-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
      {/* Full-viewport atmospheric cricket night stadium photograph */}
      <img
        src="/images/hero-stadium.jpg"
        alt=""
        className="absolute inset-0 h-full w-full object-cover object-center opacity-[0.22]"
      />
      <img
        src="/images/bat-ball-3d.jpg"
        alt=""
        className="absolute inset-0 h-full w-full object-cover opacity-[0.08] mix-blend-screen"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, transparent 15%, rgba(3,8,25,0.78) 70%, rgba(3,8,25,0.96) 100%)',
        }}
      />

      {!silentMode && (
        <>
          <div className="stadium-beam stadium-beam-left" />
          <div className="stadium-beam stadium-beam-right" />

          {/* Floating Ambient 3D Cricket Balls */}
          <div className="css-ball-3d absolute left-[5%] top-[24%] h-14 w-14 opacity-30 blur-[0.4px]" />
          <div
            className="css-ball-3d absolute right-[7%] top-[56%] h-16 w-16 opacity-25"
            style={{ animationDelay: '-2s' }}
          />
          <div
            className="css-ball-3d absolute left-[17%] bottom-[12%] h-10 w-10 opacity-30"
            style={{ animationDelay: '-1.2s' }}
          />

          {/* Floating Glowing Willow Cricket Bat Silhouettes */}
          <svg
            viewBox="0 0 120 120"
            className="animate-bat-drift absolute right-[13%] top-[16%] h-40 w-40 opacity-[0.15] drop-shadow-[0_0_24px_var(--fx-primary,#00e5ff)]"
          >
            <rect x="54" y="8" width="8" height="28" rx="3" fill="var(--fx-primary, #00e5ff)" />
            <path
              d="M47 36 H69 L72 98 C72 104 66 108 58 108 C50 108 44 104 44 98 Z"
              fill="var(--fx-secondary, #7c5cff)"
              stroke="var(--fx-accent, #b8f55b)"
              strokeWidth="2"
            />
          </svg>

          <svg
            viewBox="0 0 120 120"
            className="animate-bat-drift absolute left-[5%] top-[62%] h-36 w-36 opacity-[0.13]"
            style={{ animationDelay: '-5s' }}
          >
            <rect x="54" y="8" width="8" height="28" rx="3" fill="var(--fx-tertiary, #ff3d9a)" />
            <path
              d="M47 36 H69 L72 98 C72 104 66 108 58 108 C50 108 44 104 44 98 Z"
              fill="var(--fx-accent, #b8f55b)"
              stroke="var(--fx-primary, #00e5ff)"
              strokeWidth="2"
            />
          </svg>

          {SPARK_POSITIONS.map((left, idx) => (
            <span
              key={left}
              className="stadium-spark"
              style={{
                left: `${left}%`,
                animationDelay: `${-(idx * 1.3)}s`,
              }}
            />
          ))}
        </>
      )}
    </div>
  );
}
