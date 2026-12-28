import React from 'react';
import { Film } from 'lucide-react';

export type DockTabId = 'motion' | 'face' | 'wardrobe' | 'stage' | 'render';

interface TopBarProps {
  activeTab: DockTabId;
  isExporting: boolean;
  isDarkBackdrop: boolean;
  onSelectTab: (tab: DockTabId) => void;
  onQuickRender: () => void;
}

const NAV_TABS: Array<{ id: DockTabId; label: string }> = [
  { id: 'motion', label: 'Motion' },
  { id: 'face', label: 'Face & Hands' },
  { id: 'wardrobe', label: 'Wardrobe' },
  { id: 'stage', label: 'City & Stage' },
  { id: 'render', label: 'Render MP4' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  isExporting,
  isDarkBackdrop,
  onSelectTab,
  onQuickRender,
}) => {
  const barSurface = isDarkBackdrop
    ? 'bg-[#111622] border-white/10 text-slate-100'
    : 'bg-white border-slate-200/80 text-slate-900';

  const navText = isDarkBackdrop
    ? 'text-slate-300 hover:text-white'
    : 'text-slate-600 hover:text-slate-950';

  const activeNavText = isDarkBackdrop
    ? 'text-white border-b-2 border-[#14B8A6]'
    : 'text-slate-950 border-b-2 border-[#0D9488]';

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-20 flex h-14 items-center justify-between gap-8 border-b px-6 transition-colors duration-200 ${barSurface}`}
    >
      <span className="text-base font-bold tracking-tight whitespace-nowrap shrink-0">
        FlatCast 3D
      </span>

      <nav
        aria-label="Studio workspace sections"
        className="hidden md:flex items-center gap-6 text-sm font-medium"
      >
        {NAV_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`h-14 px-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive ? activeNavText : navText
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onQuickRender}
          disabled={isExporting}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#0F766E] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Film className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isExporting ? 'Rendering...' : 'Export MP4'}</span>
        </button>
      </div>
    </header>
  );
};
