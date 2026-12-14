import { isMultiLang, supportedLocales } from '@/i18n/config'
import { SITE_URL, buildUrl } from './sitemap-shared'

/** The fields of a blog post needed to find its translations. */
export interface BlogTranslationPost {
	id: string
	slug: string
	language: string
	parentPostId: string | null
}

function translationGroupId(post: BlogTranslationPost): string {
	return post.parentPostId ?? post.id
}

/**
 * Hreflang map for ONE blog post. Every translation is its own row with its
 * OWN slug, linked by `parentPostId`, so the alternates must come from the
 * sibling rows: reusing this post's slug under another locale is a 404.
 *
 * Only languages with a published translation appear (`posts` is published-only).
 * The current post is always included (self-reference). Pure: no I/O.
 */
export function buildBlogAlternatesFromPosts(
	currentPost: BlogTranslationPost,
	posts: BlogTranslationPost[],
): Record<string, string> {
	const groupId = translationGroupId(currentPost)
	const group = posts.filter((post) => translationGroupId(post) === groupId)
	if (!group.some((post) => post.id === currentPost.id)) group.push(currentPost)

	const alternates: Record<string, string> = {}
	for (const post of group) {
		alternates[post.language] = buildUrl(`/blog/${encodeURIComponent(post.slug)}`, post.language)
	}
	return alternates
}

async function fetchPublishedBlogPosts(locale: string): Promise<BlogTranslationPost[]> {
	try {
		const res = await fetch(
			`${SITE_URL}/api/rs/content?type=blog&locale=${encodeURIComponent(locale)}&limit=5000&offset=0&fields=id,slug,language,parentPostId`,
			{ next: { revalidate: 3600 } },
		)
		if (!res.ok) {
			console.warn('[blog-hreflang] translation lookup failed', { locale, status: res.status })
			return []
		}
		const posts = (await res.json()) as BlogTranslationPost[]
		return Array.isArray(posts) ? posts : []
	} catch (error) {
		console.warn('[blog-hreflang] translation lookup failed', { locale, error })
		return []
	}
}

/**
 * `languageAlternates` for `buildPageMetadata` on a blog post page. Returns `{}`
 * on single-language sites (no hreflang at all).
 */
export async function buildBlogLanguageAlternates(
	currentPost: BlogTranslationPost,
): Promise<Record<string, string>> {
	if (!isMultiLang) return {}
	const results = await Promise.all(supportedLocales.map((locale) => fetchPublishedBlogPosts(locale)))
	return buildBlogAlternatesFromPosts(currentPost, results.flat())
}
