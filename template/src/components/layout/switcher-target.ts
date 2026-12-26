import { localizedPath } from '../../lib/i18n-utils'

/** Strip a leading configured-locale segment to recover the locale-agnostic path. */
export function stripLocalePrefix(pathname: string, locales: string[]): string {
	const segments = pathname.split('/')
	const firstSegment = segments[1] ?? ''
	return locales.includes(firstSegment) ? `/${segments.slice(2).join('/')}` : pathname
}

/**
 * Blog posts (`/blog/<slug>`) and topics (`/blog/topic/<slug>`) are per-locale:
 * each translation has its own slug, so the same path under another locale is a
 * dead URL. `/blog/authors`, `/blog/page/<n>` and author pages are shared.
 */
function isPerLocaleBlogPath(barePath: string): boolean {
	const segments = barePath.split('/').filter(Boolean)
	if (segments[0] !== 'blog') return false
	if (segments[1] === 'topic') return segments.length >= 3
	return segments.length === 2 && segments[1] !== 'authors' && segments[1] !== 'page'
}

/**
 * Where the language switcher should navigate.
 *
 * - `alternateHref`: the page's `<link rel=alternate hreflang=newLocale>` href, if any.
 *   Blog posts and topics only advertise languages where they really exist.
 * - A blog post or topic with no alternate goes to the target locale's blog
 *   index, never to a same-slug URL that would 404.
 * - Everything else falls back to the same path under the target locale.
 */
export function resolveSwitchTarget({
	pathname,
	locales,
	newLocale,
	alternateHref,
	origin,
}: {
	pathname: string
	locales: string[]
	newLocale: string
	alternateHref?: string | null
	origin: string
}): string {
	const barePath = stripLocalePrefix(pathname, locales)
	if (alternateHref) {
		const url = new URL(alternateHref)
		if (url.origin === origin) return `${url.pathname}${url.search}${url.hash}`
	}
	if (isPerLocaleBlogPath(barePath)) return localizedPath('/blog', newLocale)
	return localizedPath(barePath, newLocale)
}
