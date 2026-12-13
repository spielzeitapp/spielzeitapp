import React, { useEffect, useId, useState } from 'react';
import { Check, EllipsisVertical, Share, Smartphone, SquarePlus, X } from 'lucide-react';
import { isStandaloneDisplayMode } from '../lib/pwaDisplayMode';

const DISMISSED_KEY = 'spielzeitapp-home-guide-dismissed-until';
const OFFERED_KEY = 'spielzeitapp-home-guide-offered';
let offeredInThisPage = false;

function alreadyOffered(): boolean {
  if (offeredInThisPage) return true;
  try {
    return localStorage.getItem(OFFERED_KEY) === '1' ||
      Number(localStorage.getItem(DISMISSED_KEY)) > Date.now();
  } catch {
    return false;
  }
}

function rememberOffer(): void {
  offeredInThisPage = true;
  try { localStorage.setItem(OFFERED_KEY, '1'); } catch { /* Optional in private browsing. */ }
}

export function HomeScreenGuide({ compact = false, manual = false, nsg = false }: {
  compact?: boolean;
  manual?: boolean;
  nsg?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const stepsId = useId();
  const appName = nsg ? 'NSG App' : 'SpielzeitApp';
  const icon = nsg ? '/verein/nsg-goelsental/icon-180.png' : '/apple-touch-icon.png';

  useEffect(() => {
    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const mobile = ios || /Android/i.test(navigator.userAgent);
    if (!mobile || isStandaloneDisplayMode()) return;

    const hideAfterInstall = () => {
      rememberOffer();
      setVisible(false);
    };
    window.addEventListener('appinstalled', hideAfterInstall);

    const show = () => {
      if (isStandaloneDisplayMode() || (!manual && alreadyOffered())) return;
      if (!manual) rememberOffer();
      setVisible(true);
    };
    const timer = window.setTimeout(show, compact || manual ? 0 : 5000);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('appinstalled', hideAfterInstall);
    };
  }, [compact, manual]);

  if (!visible) return null;
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const safari = ios && /Safari/i.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(navigator.userAgent);

  const steps = ios
    ? safari
      ? ['In Safari unten auf Teilen tippen.', 'Im Teilen-Menü nach oben wischen oder Mehr anzeigen tippen. Dann Zum Home-Bildschirm auswählen.', 'Falls angezeigt, Als Web-App öffnen aktivieren und Hinzufügen tippen.']
      : [nsg ? 'spielzeitapp.at/login?brand=nsg in Safari öffnen.' : 'spielzeitapp.at in Safari öffnen.', 'Auf Teilen tippen, im Menü nach oben wischen oder Mehr anzeigen tippen und Zum Home-Bildschirm auswählen.', 'Hinzufügen tippen.']
    : ['Im Browser das Menü ⋮ öffnen.', 'App installieren oder Zum Startbildschirm hinzufügen auswählen.', 'Bestätigen und die App über das neue Symbol öffnen.'];
  const StepIcons = ios ? [safari ? Share : Smartphone, SquarePlus, Check] : [EllipsisVertical, SquarePlus, Check];

  return (
    <section aria-label={`${appName} zum Home-Bildschirm hinzufügen`} className={compact || manual
      ? 'mt-2 rounded-2xl border border-white/20 bg-zinc-950/95 p-3 text-left text-white shadow-xl'
      : 'fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] left-3 right-3 z-[75] mx-auto max-w-md rounded-2xl border border-white/20 bg-zinc-950 p-4 text-white shadow-2xl'}>
      <div className="flex items-start gap-3">
        <img src={icon} width={36} height={36} alt="" className="shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold">{appName} direkt am Handy</h2>
          <p className="mt-1 text-xs leading-relaxed text-zinc-300">Öffne Termine und Nachrichten über das App-Symbol am Home-Bildschirm.</p>
        </div>
        {!manual && <button type="button" onClick={() => setVisible(false)} aria-label="Hinweis schließen" className="rounded-md p-1 text-zinc-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><X className="h-4 w-4" /></button>}
      </div>
      {expanded && (
        <div id={stepsId} className="mt-3 border-t border-white/15 pt-1 text-xs leading-relaxed text-zinc-200">
          <ol>{steps.map((step, index) => (
            <li key={step} className="flex items-center gap-3 border-b border-white/10 py-2.5 last:border-0">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-600 font-bold text-white">{index + 1}</span>
              <span className="min-w-0 flex-1">{step}</span>
              {React.createElement(StepIcons[index], { className: 'h-5 w-5 shrink-0 text-white', 'aria-hidden': true })}
            </li>
          ))}</ol>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={expanded ? stepsId : undefined}
          onClick={() => {
            if (manual) rememberOffer();
            setExpanded(!expanded);
          }}
          className="min-h-11 flex-1 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        >
          {expanded ? 'Anleitung schließen' : manual ? 'App-Icon hinzufügen' : 'Ja, Anleitung zeigen'}
        </button>
        {!manual && (
          <button type="button" onClick={() => setVisible(false)} className="min-h-11 rounded-xl border border-white/25 px-4 py-2 text-sm font-semibold">
            Später
          </button>
        )}
      </div>
    </section>
  );
}
