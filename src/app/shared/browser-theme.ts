import { BRAND_MARK_PATHS } from './brand-logo.component';

/**
 * Browser chrome cannot read CSS variables, so the favicon and the
 * `theme-color` meta tag are built at startup from the tokens in src/styles.css.
 * There are no colour literals here. Change the theme in styles.css only.
 */
export function applyBrowserTheme(doc: Document = document): void {
  const styles = getComputedStyle(doc.documentElement);
  const token = (name: string) => styles.getPropertyValue(name).trim();

  const themeColor = doc.querySelector<HTMLMetaElement>('meta[name="theme-color"]') ?? doc.head.appendChild(Object.assign(doc.createElement('meta'), { name: 'theme-color' }));
  themeColor.content = token('--canvas');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44">`
    + `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">`
    + `<stop offset="0" stop-color="${token('--brand-800')}"/>`
    + `<stop offset=".58" stop-color="${token('--brand-600')}"/>`
    + `<stop offset="1" stop-color="${token('--brand-400')}"/>`
    + `</linearGradient></defs>`
    + `<rect width="44" height="44" fill="url(#g)"/>`
    + `<path d="${BRAND_MARK_PATHS.spark}" fill="${token('--on-accent')}"/>`
    + `<path d="${BRAND_MARK_PATHS.star}" fill="${token('--brand-200')}"/>`
    + `</svg>`;
  const icon = doc.querySelector<HTMLLinkElement>('link[rel="icon"]') ?? doc.head.appendChild(Object.assign(doc.createElement('link'), { rel: 'icon' }));
  icon.type = 'image/svg+xml';
  icon.href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
