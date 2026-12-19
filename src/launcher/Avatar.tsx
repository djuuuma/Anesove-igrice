import type { CSSProperties } from 'react';
import { BOJE_AVATARA, bojaIzId, isAvatarIkonica } from '../lib/dostignuca';
import { Icon } from './Icon';

/**
 * Avatar igrača (plan §7): ikonica ili prvo slovo imena na krugu u boji, s okvirom koji
 * otključava nivo (0 bez, 1 bronzani, 2 srebrni, 3 zlatni, 4 zlatni sa sjajem).
 * Boja: izabrana, ili uvijek ista iz ID-a igrača.
 */
export function Avatar({
  userId,
  ime,
  avatar,
  boja,
  okvir = 0,
  size = 44,
  tackica = false,
  className = '',
}: {
  userId: string;
  ime: string;
  avatar?: string | null;
  boja?: string | null;
  okvir?: number;
  size?: number;
  /** Ružičasta tačkica: ima nova značka koju igrač još nije vidio. */
  tackica?: boolean;
  className?: string;
}) {
  const c = BOJE_AVATARA[boja ?? ''] ?? BOJE_AVATARA[bojaIzId(userId)];
  const style = { '--sz': `${size}px`, '--c': c } as CSSProperties;
  const o = Math.max(0, Math.min(4, Math.round(okvir)));
  return (
    <span className={`avatar${o ? ` okvir-${o}` : ''}${className ? ` ${className}` : ''}`} style={style} aria-hidden="true">
      <span className="avatar-in">
        {isAvatarIkonica(avatar) ? <Icon name={avatar} /> : (ime.trim().charAt(0) || '?').toUpperCase()}
      </span>
      {tackica && <span className="avatar-tackica" />}
    </span>
  );
}
