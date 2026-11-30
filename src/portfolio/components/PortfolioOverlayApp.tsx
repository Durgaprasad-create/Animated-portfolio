import { useState } from 'react';
import { AudioToggle } from '@/components/AudioToggle';
import { PORTFOLIO_CONTENT } from '@/data/portfolio';
import {
  AboutSection,
  ContactSection,
  ExperienceSection,
  ProjectsSection,
} from '@/portfolio/sections/PortfolioSections';

type PortfolioTabId = 'about' | 'experience' | 'projects' | 'contact';

interface PortfolioOverlayAppProps {
  onReturnToWorld: () => void;
}

const TABS: readonly { id: PortfolioTabId; label: string }[] = [
  { id: 'about', label: 'About' },
  { id: 'experience', label: 'Experience' },
  { id: 'projects', label: 'Projects' },
  { id: 'contact', label: 'Contact' },
];

/**
 * Minimal, peaceful portfolio application revealed cleanly inside the browser
 * when the camera pushes into the smartphone notification screen.
 */
export function PortfolioOverlayApp({ onReturnToWorld }: PortfolioOverlayAppProps) {
  const [activeTab, setActiveTab] = useState<PortfolioTabId>('about');

  return (
    <div
      data-testid="portfolio-screen-app"
      className="fixed inset-0 z-30 flex flex-col overflow-y-auto bg-gradient-to-br from-[#ECF4FB]/98 via-[#F7FAFE]/98 to-[#F6F2E9]/98 text-[var(--color-text-primary)] backdrop-blur-xl transition-opacity duration-500"
    >
      {/* Soft ambient morning wash echoing the smartphone sky wallpaper */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-32 right-[12%] h-96 w-96 rounded-full bg-[#BBD8F2]/35 blur-3xl" />
        <div className="absolute bottom-[-8rem] left-[8%] h-80 w-80 rounded-full bg-[#F5E7CE]/40 blur-3xl" />
      </div>

      <header className="sticky top-0 z-10 border-b border-slate-200/75 bg-white/82 shadow-[0_1px_12px_rgba(20,32,48,0.04)] backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2C4A70] text-xs font-bold text-white shadow-sm"
            >
              D
            </span>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-950">
                {PORTFOLIO_CONTENT.ownerName}
              </h1>
              <p className="text-xs font-medium text-slate-600">{PORTFOLIO_CONTENT.roleTitle}</p>
            </div>
          </div>

          <nav
            aria-label="Smartphone portfolio sections"
            className="flex flex-wrap gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${
                    isActive
                      ? 'bg-[#2C4A70] text-white shadow-xs'
                      : 'text-slate-600 transition-colors duration-100 hover:bg-white/80 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <AudioToggle />
            <button
              type="button"
              onClick={onReturnToWorld}
              className="rounded-full border border-slate-300/90 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-800 shadow-2xs transition hover:border-slate-400 hover:bg-slate-50"
            >
              Return to World
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-5 py-7 sm:py-9">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/90 bg-white/70 px-4 py-2.5 text-xs text-slate-600 shadow-[0_4px_20px_rgba(20,32,48,0.03)] backdrop-blur-sm">
          <span className="inline-flex items-center gap-2 font-medium text-slate-700">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-500" />
            09:24 · Interactive Morning Edition
          </span>
          <span className="text-slate-500">Smartphone Workspace</span>
        </div>

        <div className="flex-1">
          {activeTab === 'about' ? <AboutSection headingLevel="h2" /> : null}
          {activeTab === 'experience' ? <ExperienceSection headingLevel="h2" /> : null}
          {activeTab === 'projects' ? <ProjectsSection headingLevel="h2" /> : null}
          {activeTab === 'contact' ? <ContactSection headingLevel="h2" /> : null}
        </div>

        <div aria-hidden="true" className="mt-10 flex justify-center pb-2">
          <span className="h-1 w-28 rounded-full bg-slate-300/80" />
        </div>
      </div>
    </div>
  );
}
