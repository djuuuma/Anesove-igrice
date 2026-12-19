import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { znackaSvg, type ZnackaOpcije } from './znacka';

/** false kad je u sistemu uključeno smanjeno kretanje (tada nema animacija znački). */
export function usePokret(): boolean {
  const [ok, setOk] = useState(() => !reducedMotion());
  useEffect(() => {
    const mq = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : undefined;
    if (!mq) return;
    const on = () => setOk(!mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return ok;
}

function reducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** Značka (SVG iz znacka.ts). SVG je naš stalni tekst, ne unos korisnika. */
export function Znacka({ boje, ikonica, stanje, pokret = true, className = '' }: ZnackaOpcije & { className?: string }) {
  // Ključ od vrijednosti: novi objekat `stanje` pri svakom crtanju ne pravi novi SVG.
  const key = JSON.stringify([boje, ikonica, stanje, pokret]);
  const html = useMemo(() => {
    const [b, i, s, p] = JSON.parse(key) as [ZnackaOpcije['boje'], ZnackaOpcije['ikonica'], ZnackaOpcije['stanje'], boolean];
    return znackaSvg({ boje: b, ikonica: i, stanje: s, pokret: p });
  }, [key]);
  return <span className={`znacka-slika${className ? ` ${className}` : ''}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

/**
 * Donji list (detalj značke, promjena avatara): zatamnjena pozadina, list s dna. Zatvara se
 * dodirom pozadine, dugmetom ili tipkom Escape. Crta se u `body` (portal), jer roditelj sa
 * `transform` ili animacijom inače „uhvati“ position: fixed.
 */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
    };
    document.addEventListener('keydown', onKey);
    ref.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, []);
  return createPortal(
    <div className="sheet-host">
      <div className="sheet-dim" onClick={() => close.current()} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={ref}>
        <button type="button" className="sheet-grab" aria-label="Zatvori" onClick={() => close.current()} />
        {children}
      </div>
    </div>,
    document.body,
  );
}
