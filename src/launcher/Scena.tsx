import { memo } from 'react';
import { SCENA } from './scenaSlika';
import './scenaZicara.css';

const HTML = { __html: SCENA };

/**
 * Sarajevo iza početnog ekrana (docs/plan-pocetna.md §3): u tamnoj temi noć, u svijetloj jutro.
 * Kabine žičare su zasebni slojevi i miče im se samo `transform`, pa se slika ne crta ponovo.
 */
export const Scena = memo(function Scena() {
  return (
    <div className="scena" aria-hidden="true">
      <div className="scena-vrh" />
      <div className="scena-in" dangerouslySetInnerHTML={HTML} />
    </div>
  );
});
