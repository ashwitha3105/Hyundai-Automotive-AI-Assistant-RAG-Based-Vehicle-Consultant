import { Menu, Plus } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../common/Button';

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  '/dashboard': {
    title: 'Overview Dashboard',
    subtitle: 'Workspace knowledge base and consultation activity',
  },
  '/chat': {
    title: 'Automotive AI Assistant',
    subtitle: 'Evidence-grounded answers from indexed Hyundai PDF brochures',
  },
  '/documents': {
    title: 'Brochure Knowledge Base',
    subtitle: 'Upload, inspect, and index Hyundai PDF brochures',
  },
  '/compare': {
    title: 'Vehicle & Variant Comparison',
    subtitle: 'Side-by-side specification matrix from brochure evidence',
  },
  '/recommendations': {
    title: 'Buyer Recommendation Engine',
    subtitle: 'Match customer requirements against indexed Hyundai models',
  },
  '/settings': {
    title: 'Workspace Settings',
    subtitle: 'Account profile and RAG pipeline configuration',
  },
};

export function Header({ onOpenMobileNav }: { onOpenMobileNav: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const meta = PAGE_TITLES[location.pathname] || {
    title: 'Hyundai Automotive AI',
    subtitle: 'Cyepro Solutions Technical Assessment',
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-sm sm:text-lg font-semibold text-slate-900 truncate">
            {meta.title}
          </h1>
          <p className="hidden sm:block text-xs text-slate-500 truncate">{meta.subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {location.pathname !== '/documents' && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/documents')}
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Upload Brochure</span>
            <span className="sm:hidden">Upload</span>
          </Button>
        )}
      </div>
    </header>
  );
}
