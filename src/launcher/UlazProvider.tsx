import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { findGame } from '../games/registry';
import type { GameModule } from '../games/types';
import { mirno } from './pokret';
import { povuciRekorde } from './rekordi';
import { otvoriUlaz, ukloniUlaz, ulazSeOtvara, zatvoriUlaz } from './ulaz';

type Otvori = (e: MouseEvent, game: GameModule, state?: unknown) => void;

const UlazContext = createContext<Otvori>(() => {});

/** `onClick` za link na igru: scena s pločice se raširi, pa se otvori igra. */
export const useUlaz = () => useContext(UlazContext);

const igraNa = (put: string) => findGame(put.slice(1));

/** Vodi ulaz u igru i povratak iz nje. Stoji iznad ruta, da slika preživi promjenu ekrana. */
export function UlazProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user } = useAuth();
  const uid = user?.id ?? null;
  const zadnja = useRef(pathname);
  /** Prvi ekran je obrađen. Bez toga bi prvi izlazak iz igre ličio na otvaranje pravo na njoj. */
  const pocela = useRef(false);
  /** Telefon je sam nacrtao povratak (npr. prevlačenje s ivice), pa ga ne crtamo i mi. */
  const nacrtao = useRef(false);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      nacrtao.current = (e as { hasUAVisualTransition?: boolean }).hasUAVisualTransition === true;
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Aplikacija otvorena pravo na igri (link ili osvježena stranica): uvod ide bez pločice.
  useLayoutEffect(() => {
    if (pocela.current) return;
    pocela.current = true;
    const igra = igraNa(zadnja.current);
    if (igra && !mirno()) otvoriUlaz(igra, () => navigate('/'), () => {}, true);
  }, [navigate]);

  // Prije crtanja: početni ekran je već u DOM-u, pa se zna gdje je pločica.
  useLayoutEffect(() => {
    const prije = zadnja.current;
    zadnja.current = pathname;
    if (prije === pathname) return;
    const sam = nacrtao.current;
    nacrtao.current = false;
    if (igraNa(pathname)) return; // ulaz u igru; sliku skloni Play
    const iz = pathname === '/' && !sam ? igraNa(prije) : undefined;
    if (iz) zatvoriUlaz(iz);
    else ukloniUlaz();
  }, [pathname]);

  const otvori = useCallback<Otvori>(
    (e, game, state) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (ulazSeOtvara()) return;
      const put = `/${game.slug}`;
      const predji = () => navigate(put, { state });
      const nazad = () => {
        if (window.location.pathname === put) navigate(-1);
        else zatvoriUlaz(game);
      };
      if (uid) povuciRekorde(uid);
      if (!otvoriUlaz(game, nazad, predji)) predji();
    },
    [navigate, uid],
  );

  return <UlazContext.Provider value={otvori}>{children}</UlazContext.Provider>;
}
