import { ArrowLeft } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';

export function GlobalBackButton() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  if (pathname === '/') return null;

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  return (
    <div className="pointer-events-none fixed left-3 top-[72px] z-30 sm:left-6 sm:top-[84px]">
      <button
        type="button"
        onClick={handleBack}
        aria-label="Go back"
        className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#090D12]/90 px-2.5 py-1 text-[11px] font-semibold text-[#F5F7FA] backdrop-blur-xl shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition hover:border-[#B8F55B]/60 hover:text-[#B8F55B] sm:gap-1.5 sm:px-3.5 sm:py-1.5 sm:text-xs"
      >
        <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
        <span>Back</span>
      </button>
    </div>
  );
}
