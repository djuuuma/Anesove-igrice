import { iconSvg, type IconName } from '../lib/icons';

/** Ikonica iz zajedničkog seta (lib/icons). Samo ukras; SVG je naš stalni tekst, ne unos korisnika. */
export function Icon({ name }: { name: IconName }) {
  return <span className="ui-icon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconSvg(name) }} />;
}
