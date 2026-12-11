import { buildUrl } from './sitemap-shared'

/**
 * Topics exist per locale and their slugs differ per language, so a topic page
 * may only advertise hreflang alternates for locales where a topic with that
 * exact slug really exists (otherwise the alternate is a 404).
 *
 * `exists` is injected so this stays pure and unit-testable. A lookup that
 * throws is logged (named event) and treated as absent. The current locale is
 * always included (self-reference).
 */
export async function findTopicLocales(
	slug: string,
	currentLocale: string,
	locales: string[],
	exists: (locale: string) => Promise<boolean>,
): Promise<string[]> {
	const results = await Promise.all(
		locales.map(async (locale) => {
			if (locale === currentLocale) return true
			try {
				return await exists(locale)
			} catch (error) {
				console.warn('[topic-hreflang] lookup failed', { slug, locale, error })
				return false
			}
		}),
	)
	return locales.filter((_, i) => results[i])
}

/**
 * Build the `languageAlternates` map for a topic page. `x-default` is derived
 * from this map downstream in `seo.ts`.
 * `path` is the locale-agnostic topic path (already URL-encoded).
 */
export function buildTopicAlternates({
	path,
	currentLocale,
	existingLocales,
}: {
	path: string
	currentLocale: string
	existingLocales: string[]
}): Record<string, string> {
	const languages: Record<string, string> = {}
	for (const locale of existingLocales) {
		languages[locale] = buildUrl(path, locale)
	}
	languages[currentLocale] = buildUrl(path, currentLocale)
	return languages
}
