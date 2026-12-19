import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { games } from '../games/registry';
import type { GameAchievement } from '../games/types';
import {
  AVATARI,
  BOJE_AVATARA,
  BOJE_ID,
  IMENA_STEPENA,
  OKVIRI,
  bodoviStepena,
  bojaIzId,
  brojTekst,
  dostignucaUkljucena,
  grupeZnacki,
  imeNivoa,
  napredakNivoa,
  napredakPrema,
  okvirZaNivo,
  stanjeZnacke,
  uslovTekst,
  type GrupaZnacki,
  type StanjeZnacke,
} from '../lib/dostignuca';
import { fetchProfil, getVidjeno, provjeriZnacke, setVidjeno, urediAvatar, type ProfilPodaci } from '../lib/dostignucaApi';
import { countWord } from '../lib/rijeci';
import type { DuelRecord, GameStats } from '../lib/scores';
import { AccountPanel } from './AccountPanel';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import { gameOfScore, PARTIJA, totalGames } from './stats';
import { StatsView } from './StatsPanel';
import { Sheet, Znacka, usePokret } from './ZnackaSlika';
import type { ZnackaStanje } from './znacka';

/** Pobjeda = rezultat od ovoliko bodova, po ID-u rezultata (statsWinScore svih igara). */
const POBJEDE: Record<string, number> = Object.assign({}, ...games.map((g) => g.statsWinScore ?? {}));
const ZNACKE: readonly [string, string, string] = ['značka', 'značke', 'znački'];
const MJESECI = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'avg', 'sep', 'okt', 'nov', 'dec'];

/** /profil (moj) i /profil/:ime (tuđi). Dok su značke isključene, vodi u Postavke. */
export function Profil() {
  const { ime } = useParams();
  if (!dostignucaUkljucena()) return <Navigate to="/postavke" replace />;
  return <ProfilEkran key={ime ?? ''} ime={ime ?? null} />;
}

function ProfilEkran({ ime }: { ime: string | null }) {
  const { user, profile } = useAuth();
  const uid = user?.id ?? null;
  const navigate = useNavigate();
  const pokret = usePokret();
  const mine = ime === null || (!!profile && ime.toLowerCase() === profile.username.toLowerCase());
  // undefined = učitava se, null = igrač ne postoji (ili je skriven)
  const [data, setData] = useState<ProfilPodaci | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [nove, setNove] = useState<ReadonlySet<string>>(new Set());
  const [detalj, setDetalj] = useState<string | null>(null);
  const [uredi, setUredi] = useState(false);

  const load = useCallback(() => {
    let active = true;
    setFailed(false);
    (async () => {
      // Na mom profilu prvo provjeri (npr. značka iz partije koja je čekala na internet).
      if (mine) await provjeriZnacke().catch(() => null);
      const p = await fetchProfil(mine ? null : ime, POBJEDE);
      if (!active) return;
      if (p?.ja && uid) {
        // Značke novije od zadnjeg viđenja dobiju „NOVO“ i „zabodu“ se; tačkica u zaglavlju nestaje.
        // Prvi put (nema oznake) samo one iz zadnja 3 dana, da ne bude sve „novo“.
        const vid = getVidjeno(uid);
        const od = vid ? Date.parse(vid) : Date.now() - 3 * 86_400_000;
        setNove(new Set(p.znacke.filter((z) => Date.parse(z.at) > od).map((z) => z.id)));
        const najnovija = p.znacke.reduce<string | null>((m, z) => (!m || Date.parse(z.at) > Date.parse(m) ? z.at : m), null);
        if (najnovija) setVidjeno(uid, najnovija);
      }
      setData(p);
    })().catch((err: unknown) => {
      console.warn('Profil se nije učitao:', err);
      if (active) setFailed(true);
    });
    return () => {
      active = false;
    };
  }, [ime, mine, uid]);

  useEffect(() => load(), [load]);

  const back = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate('/');
  };

  return (
    <main className="home profil">
      <header className="board-bar">
        <button type="button" className="icon-btn" aria-label="Nazad" onClick={back}>
          ←
        </button>
        <h1>Profil</h1>
      </header>

      {failed ? (
        <div className="notice">
          <p>Profil se sad ne može učitati. Provjeri internet.</p>
          <button type="button" className="btn btn-small" onClick={load}>
            Probaj ponovo
          </button>
        </div>
      ) : data === undefined ? (
        <p className="muted center">Učitavam…</p>
      ) : data === null ? (
        <div className="notice">
          <p>Igrač nije pronađen.</p>
          <Link to="/" className="btn btn-small">
            Nazad
          </Link>
        </div>
      ) : (
        <ProfilSadrzaj
          d={data}
          nove={nove}
          pokret={pokret}
          onZnacka={setDetalj}
          onUredi={() => setUredi(true)}
        />
      )}

      {data && detalj && <DetaljZnacke d={data} id={detalj} pokret={pokret} onClose={() => setDetalj(null)} />}
      {data && uredi && (
        <UrediAvatar
          d={data}
          onClose={() => setUredi(false)}
          onSaved={(p) => {
            setUredi(false);
            setData({ ...data, ...p });
          }}
        />
      )}
    </main>
  );
}

/** Pravila iz baze spojena s tekstom iz aplikacije (značka koju aplikacija ne zna se ne prikazuje). */
function useGrupe(d: ProfilPodaci) {
  return useMemo(() => {
    const pravila = new Map(d.spisak.map((s) => [s.id, s]));
    return grupeZnacki(games)
      .map((g) => ({
        grupa: g,
        znacke: g.znacke.flatMap((z) => {
          const p = pravila.get(z.id);
          return p ? [{ z, st: stanjeZnacke(p, d.znacke, d.mjere[z.id]) }] : [];
        }),
      }))
      .filter((g) => g.znacke.length > 0);
  }, [d]);
}

function stanjeZaSliku(st: StanjeZnacke, stepen = st.stepen): ZnackaStanje {
  if (st.brojStepena === 3) return { vrsta: 'stepen', stepen };
  return { vrsta: st.pravilo.tajna ? 'tajna' : 'podvig', otkljucan: stepen > 0 };
}

function ProfilSadrzaj({
  d,
  nove,
  pokret,
  onZnacka,
  onUredi,
}: {
  d: ProfilPodaci;
  nove: ReadonlySet<string>;
  pokret: boolean;
  onZnacka: (id: string) => void;
  onUredi: () => void;
}) {
  const grupe = useGrupe(d);
  const { nivo, od, do: doNivoa } = napredakNivoa(d.bodovi);
  const sve = grupe.flatMap((g) => g.znacke);
  const imam = sve.filter((x) => x.st.stepen > 0).length;
  const { stats, wins, records } = useMemo(() => statistika(d), [d]);
  const partija = totalGames(stats, games);
  const clan = new Date(d.clanOd);
  const avatar = (
    <Avatar userId={d.id} ime={d.ime} avatar={d.avatar} boja={d.boja} okvir={d.okvir} size={78} />
  );

  return (
    <>
      <section className="panel profil-glava">
        <div className="profil-head">
          {d.ja ? (
            <button type="button" className="profil-ava-btn" aria-label="Promijeni avatar" onClick={onUredi}>
              {avatar}
              <span className="profil-olovka">
                <Icon name="olovka" />
              </span>
            </button>
          ) : (
            avatar
          )}
          <div className="profil-who">
            <b className="profil-ime">{d.ime}</b>
            <div className="profil-nivo">
              <span className={`nivo-pill nivo-okvir-${okvirZaNivo(nivo)}`}>Nivo {nivo}</span> {imeNivoa(nivo)}
            </div>
            <div
              className="xp"
              role="progressbar"
              aria-label="Bodovi do sljedećeg nivoa"
              aria-valuemin={od}
              aria-valuemax={doNivoa}
              aria-valuenow={d.bodovi}
            >
              <i style={{ width: `${Math.round(((d.bodovi - od) / (doNivoa - od)) * 100)}%` }} />
            </div>
            <div className="profil-sub">
              {brojTekst(d.bodovi)} / {brojTekst(doNivoa)} bodova do nivoa {nivo + 1} · {imeNivoa(nivo + 1)}
            </div>
          </div>
        </div>
        <div className="profil-meta">
          <div>
            <b>
              {imam}/{sve.length}
            </b>
            {countWord(sve.length, ZNACKE)}
          </div>
          <div>
            <b>{brojTekst(partija)}</b>
            {countWord(partija, PARTIJA)}
          </div>
          <div>
            <b>{Number.isNaN(clan.getTime()) ? '–' : `${MJESECI[clan.getMonth()]} ${clan.getFullYear()}`}</b>
            član od
          </div>
        </div>
      </section>

      <section className="panel">
        <h2>
          Dostignuća{' '}
          <small>
            {imam} / {sve.length}
          </small>
        </h2>
        {!d.ukljuceno && <p className="muted stats-note">Značke se počinju brojati od objave.</p>}
        {grupe.map(({ grupa, znacke }) => (
          <div key={grupa.id} className="zn-grupa">
            <div className="zn-grupa-h">
              <i style={{ background: `linear-gradient(135deg, ${grupa.boje[0]}, ${grupa.boje[1]})` }} />
              {grupa.name}
              <span>
                {znacke.filter((x) => x.st.stepen > 0).length} / {znacke.length}
              </span>
            </div>
            <div className="zn-mreza">
              {znacke.map(({ z, st }) => (
                <ZnackaUMrezi
                  key={z.id}
                  grupa={grupa}
                  z={z}
                  st={st}
                  nova={nove.has(z.id)}
                  pokret={pokret}
                  onClick={() => onZnacka(z.id)}
                />
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="panel">
        <h2>Statistika</h2>
        <StatsView
          stats={stats}
          wins={wins}
          records={records}
          empty={d.ja ? 'Još nisi odigrao nijednu partiju.' : 'Još nema odigranih partija.'}
        />
      </section>

      {d.ja && <AccountPanel showName={false} />}
    </>
  );
}

/** Statistika iz profila u obliku koji koristi StatsView (isto kao u Postavkama). */
function statistika(d: ProfilPodaci): {
  stats: GameStats[];
  wins: Record<string, number>;
  records: Record<string, DuelRecord>;
} {
  const stats = d.statistika.map((s) => ({
    gameId: s.igra,
    bestScore: s.rekord,
    gamesPlayed: s.partija,
    lastPlayedAt: s.zadnja,
  }));
  const wins: Record<string, number> = {};
  for (const s of d.statistika) if (s.pobjede !== null) wins[s.igra] = s.pobjede;
  const records: Record<string, DuelRecord> = {};
  const played = new Set(stats.map((s) => gameOfScore(games, s.gameId)?.slug));
  for (const g of games) {
    if (g.leaderboard === 'wins' && played.has(g.slug)) {
      records[g.slug] = { wins: d.slagalica.pobjede, losses: d.slagalica.porazi, draws: d.slagalica.nerijeseno };
    }
  }
  return { stats, wins, records };
}

function ZnackaUMrezi({
  grupa,
  z,
  st,
  nova,
  pokret,
  onClick,
}: {
  grupa: GrupaZnacki;
  z: GameAchievement;
  st: StanjeZnacke;
  nova: boolean;
  pokret: boolean;
  onClick: () => void;
}) {
  const on = st.stepen > 0;
  const skrivena = st.pravilo.tajna && !on;
  const tiered = st.brojStepena === 3;
  const opis = on
    ? tiered
      ? IMENA_STEPENA[st.stepen - 1]
      : 'osvojena'
    : skrivena
      ? 'tajna, zaključana'
      : 'zaključana';
  return (
    <button
      type="button"
      className={`zn${on ? '' : ' zn-lock'}`}
      onClick={onClick}
      aria-label={`${skrivena ? 'Tajna značka' : z.name}: ${opis}`}
    >
      {nova && <span className="zn-novo">NOVO</span>}
      <Znacka
        className={nova ? 'zn-pop' : ''}
        boje={grupa.boje}
        ikonica={skrivena ? 'upitnik' : z.icon}
        stanje={stanjeZaSliku(st)}
        // Na profilu se pomjeraju samo zlatne značke (baterija, mir).
        pokret={pokret && tiered && st.stepen === 3}
      />
      <span className="zn-ime">{skrivena ? '???' : z.name}</span>
      {tiered ? (
        st.stepen === 3 ? (
          <span className="zn-tl">Zlato ✓</span>
        ) : (
          <span className="zn-pr">
            <i style={{ width: `${Math.round(st.napredak * 100)}%` }} />
          </span>
        )
      ) : (
        <span className="zn-tl">{on ? '✓' : st.pravilo.tajna ? 'tajna' : 'jednom'}</span>
      )}
    </button>
  );
}

function datum(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}.`;
}

const STEPEN_AKUZATIV = ['bronzu', 'srebro', 'zlato'] as const;

function DetaljZnacke({ d, id, pokret, onClose }: { d: ProfilPodaci; id: string; pokret: boolean; onClose: () => void }) {
  const grupe = useGrupe(d);
  const found = grupe.flatMap((g) => g.znacke.map((x) => ({ grupa: g.grupa, ...x }))).find((x) => x.z.id === id);
  if (!found) return null;
  const { grupa, z, st } = found;
  const skrivena = st.pravilo.tajna && st.stepen === 0;
  const tiered = st.brojStepena === 3;
  const fmt = z.format ?? brojTekst;
  const imaju = (s: number) => d.imaju.find((x) => x.id === z.id && x.stepen === s)?.broj ?? 0;
  const N = d.igraca;

  const rijetkost = tiered
    ? STEPEN_AKUZATIV.map((ime, i) => {
        const n = imaju(i + 1);
        const t = n > 0 ? `${ime} ${i === 0 ? 'ima ' : ''}${n}${i === 0 ? ` od ${N} igrača` : ''}` : `${ime} još niko`;
        return i === 0 ? t.charAt(0).toUpperCase() + t.slice(1) : t;
      }).join(' · ')
    : imaju(1) > 0
      ? `Ima je ${imaju(1)} od ${N} igrača`
      : 'Još je niko nema';

  return (
    <Sheet label={skrivena ? 'Tajna značka' : z.name} onClose={onClose}>
      <div className="sheet-big">
        <Znacka boje={grupa.boje} ikonica={skrivena ? 'upitnik' : z.icon} stanje={stanjeZaSliku(st)} pokret={pokret} />
      </div>
      <h3 className="sheet-title">{skrivena ? '???' : z.name}</h3>
      <div className="sheet-sub">
        {grupa.name}
        {skrivena ? '' : ` · ${z.description}`}
      </div>
      {skrivena ? (
        <p className="sheet-note">Tajna značka — otkriješ je kad je osvojiš.</p>
      ) : (
        <ul className="tiers">
          {st.pravilo.pragovi.map((prag, i) => {
            const s = i + 1;
            const on = st.stepen >= s;
            const sljedeci = s === st.stepen + 1;
            const v = st.vrijednost;
            const naziv = tiered ? `${IMENA_STEPENA[i].charAt(0).toUpperCase()}${IMENA_STEPENA[i].slice(1)} · ${uslovTekst(z, prag)}` : uslovTekst(z, prag);
            let detalj = '';
            let traka: number | null = null;
            if (on) detalj = `Otključano ${datum(st.datumi[i])}`;
            else if (!tiered) detalj = d.ja ? 'Još nije osvojena' : 'Nije osvojena';
            else if (st.pravilo.manje) {
              detalj = v === null ? 'Još nema' : `Najbolje ${fmt(v)}`;
              if (sljedeci) traka = napredakPrema(prag, v, true);
            } else if (sljedeci) {
              detalj = `${fmt(v ?? 0)} / ${fmt(prag)}`;
              traka = napredakPrema(prag, v, false);
            } else {
              const n = Math.max(0, prag - (v ?? 0));
              detalj = `Još ${fmt(n)}${z.words ? ` ${countWord(n, z.words)}` : ''}`;
            }
            return (
              <li key={s} className={on ? '' : 'off'}>
                <Znacka boje={grupa.boje} ikonica={z.icon} stanje={stanjeZaSliku(st, s)} pokret={false} />
                <div>
                  {naziv}
                  <small>{detalj}</small>
                  {traka !== null && (
                    <span className="tier-pr">
                      <i style={{ width: `${Math.round(traka * 100)}%` }} />
                    </span>
                  )}
                </div>
                <span className="pts">+{bodoviStepena(st.brojStepena, s)}</span>
              </li>
            );
          })}
        </ul>
      )}
      <p className="sheet-rare">{rijetkost}</p>
    </Sheet>
  );
}

function UrediAvatar({
  d,
  onClose,
  onSaved,
}: {
  d: ProfilPodaci;
  onClose: () => void;
  onSaved: (p: Pick<ProfilPodaci, 'avatar' | 'boja' | 'okvir' | 'okvirIzbor'>) => void;
}) {
  const [avatar, setAvatar] = useState<string | null>(d.avatar);
  const [boja, setBoja] = useState<string | null>(d.boja);
  const [okvir, setOkvir] = useState<number | null>(d.okvirIzbor);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nivo = napredakNivoa(d.bodovi).nivo;
  const najbolji = okvirZaNivo(nivo);
  const bojaPrikaz = boja ?? bojaIzId(d.id);
  const crtaj = okvir ?? najbolji;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await urediAvatar(avatar, boja, okvir);
      onSaved({ avatar, boja, okvirIzbor: okvir, okvir: okvir ?? najbolji });
    } catch (err) {
      setBusy(false);
      setError(/okvir_zakljucan/.test(String((err as { message?: string }).message)) ? 'Taj okvir još nije otključan.' : 'Nije sačuvano. Provjeri internet.');
    }
  };

  return (
    <Sheet label="Promjena avatara" onClose={onClose}>
      <div className="sheet-big">
        <Avatar userId={d.id} ime={d.ime} avatar={avatar} boja={bojaPrikaz} okvir={crtaj} size={96} />
      </div>
      <h3 className="sheet-title">Avatar</h3>
      <div className="ava-pick" role="radiogroup" aria-label="Ikonica">
        {[...AVATARI, null].map((a) => (
          <button
            key={a ?? 'slovo'}
            type="button"
            role="radio"
            aria-checked={avatar === a}
            aria-label={a ?? 'Slovo imena'}
            className={avatar === a ? 'sel' : ''}
            onClick={() => setAvatar(a)}
          >
            <Avatar userId={d.id} ime={d.ime} avatar={a} boja={bojaPrikaz} size={52} />
          </button>
        ))}
      </div>
      <div className="ava-boje" role="radiogroup" aria-label="Boja">
        {BOJE_ID.map((b) => (
          <button
            key={b}
            type="button"
            role="radio"
            aria-checked={bojaPrikaz === b}
            aria-label={b}
            className={bojaPrikaz === b ? 'sel' : ''}
            style={{ background: BOJE_AVATARA[b] }}
            onClick={() => setBoja(b)}
          />
        ))}
      </div>
      <div className="ava-lab">Okvir (otključava nivo)</div>
      <div className="ava-okviri" role="radiogroup" aria-label="Okvir">
        {[null, ...OKVIRI.map((o) => o.id)].map((o) => {
          const info = o === null ? null : OKVIRI[o];
          const locked = info !== null && info.odNivoa > nivo;
          return (
            <button
              key={o ?? 'auto'}
              type="button"
              role="radio"
              aria-checked={okvir === o}
              disabled={locked}
              className={`${okvir === o ? 'sel' : ''}${locked ? ' off' : ''}`}
              onClick={() => setOkvir(o)}
            >
              <Avatar userId={d.id} ime={d.ime} avatar={avatar} boja={bojaPrikaz} okvir={o ?? najbolji} size={46} />
              <span>
                {o === null ? 'najbolji' : info!.ime}
                {locked && <small>od nivoa {info!.odNivoa}</small>}
              </span>
            </button>
          );
        })}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="button" className="btn" onClick={onClose}>
          Odustani
        </button>
        <button type="button" className="btn btn-accent" disabled={busy} onClick={() => void save()}>
          {busy ? 'Samo malo…' : 'Sačuvaj'}
        </button>
      </div>
    </Sheet>
  );
}
