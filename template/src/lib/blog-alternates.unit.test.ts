import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

describe('blog-alternates', () => {
	const originalEnv = process.env

	beforeEach(() => {
		vi.resetModules()
		process.env = { ...originalEnv, SITE_URL: 'https://example.com' }
		vi.doMock('@/i18n/config', () => ({
			defaultLocale: 'en',
			supportedLocales: ['en', 'fr', 'de'],
			isMultiLang: true,
		}))
	})

	afterEach(() => {
		process.env = originalEnv
		vi.unstubAllGlobals()
	})

	const en = { id: 'a', slug: 'play-cafe', language: 'en', parentPostId: null }
	const fr = { id: 'b', slug: 'cafe-de-jeu', language: 'fr', parentPostId: 'a' }
	const other = { id: 'z', slug: 'other', language: 'fr', parentPostId: 'y' }

	it('lists each published sibling at its own slug', async () => {
		const { buildBlogAlternatesFromPosts } = await import('./blog-alternates')
		expect(buildBlogAlternatesFromPosts(en, [en, fr, other])).toEqual({
			en: 'https://example.com/blog/play-cafe',
			fr: 'https://example.com/fr/blog/cafe-de-jeu',
		})
		expect(buildBlogAlternatesFromPosts(fr, [en, fr, other])).toEqual({
			en: 'https://example.com/blog/play-cafe',
			fr: 'https://example.com/fr/blog/cafe-de-jeu',
		})
	})

	it('always includes the current post and omits languages without a translation', async () => {
		const { buildBlogAlternatesFromPosts } = await import('./blog-alternates')
		expect(buildBlogAlternatesFromPosts(fr, [])).toEqual({
			fr: 'https://example.com/fr/blog/cafe-de-jeu',
		})
	})

	it('encodes non-ASCII slugs', async () => {
		const { buildBlogAlternatesFromPosts } = await import('./blog-alternates')
		const post = { id: 'c', slug: 'adapté', language: 'fr', parentPostId: null }
		expect(buildBlogAlternatesFromPosts(post, [])).toEqual({
			fr: 'https://example.com/fr/blog/adapt%C3%A9',
		})
	})

	it('fetches siblings across locales and returns only the current post when the lookup fails', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
		vi.stubGlobal(
			'fetch',
			vi.fn(async (url: string) => {
				if (url.includes('locale=fr')) return { ok: true, json: async () => [fr] }
				if (url.includes('locale=en')) return { ok: true, json: async () => [en] }
				return { ok: false, status: 500 }
			}),
		)
		const { buildBlogLanguageAlternates } = await import('./blog-alternates')
		expect(await buildBlogLanguageAlternates(en)).toEqual({
			en: 'https://example.com/blog/play-cafe',
			fr: 'https://example.com/fr/blog/cafe-de-jeu',
		})
		expect(warn).toHaveBeenCalledWith(
			'[blog-hreflang] translation lookup failed',
			expect.objectContaining({ locale: 'de', status: 500 }),
		)
	})

	it('returns no alternates on single-language sites', async () => {
		vi.doMock('@/i18n/config', () => ({
			defaultLocale: 'en',
			supportedLocales: ['en'],
			isMultiLang: false,
		}))
		const { buildBlogLanguageAlternates } = await import('./blog-alternates')
		expect(await buildBlogLanguageAlternates(en)).toEqual({})
	})
})
