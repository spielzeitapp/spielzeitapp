import React from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { ScanLine, Trophy, ChevronRight } from 'lucide-react';
import { isStagingApp } from '../lib/appEnvironment';

export const TermineLayout: React.FC = () => {
  const { pathname } = useLocation();
  const showSuperfan = isStagingApp() && pathname.replace(/\/$/, '') === '/app/termine';
  return (
    <div className="w-full">
      {showSuperfan && <div className="mx-auto max-w-3xl px-3 pt-3 sm:px-4 md:px-0">
        <Link to="/app/termine/superfan" className="flex items-center gap-3 rounded-2xl border border-neutral-500/20 bg-neutral-500/10 px-4 py-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[rgb(var(--club-accent-text-rgb)/0.15)] text-[rgb(var(--club-accent-text-rgb))]"><Trophy className="h-6 w-6"/></div>
          <div className="min-w-0 flex-1"><div className="font-bold">Superfan</div><div className="text-xs opacity-70">Bälle sammeln · Sammelpass &amp; Prämien</div></div>
          <ScanLine className="h-5 w-5 shrink-0"/><ChevronRight className="h-4 w-4 shrink-0 opacity-60"/>
        </Link>
      </div>}
      <Outlet />
    </div>
  );
};
