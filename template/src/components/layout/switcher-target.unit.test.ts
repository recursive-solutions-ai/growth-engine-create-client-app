import { describe, it, expect, vi, beforeEach } from 'vitest'

describe('resolveSwitchTarget', () => {
	beforeEach(() => {
		vi.resetModules()
		vi.doMock('@/i18n/config', () => ({
			defaultLocale: 'en',
			supportedLocales: ['en', 'fr', 'zh'],
			isMultiLang: true,
		}))
	})

	const base = { locales: ['en', 'fr', 'zh'], origin: 'https://example.com' }

	it('blog post with a translation follows its hreflang alternate', async () => {
		const { resolveSwitchTarget } = await import('./switcher-target')
		expect(
			resolveSwitchTarget({
				...base,
				pathname: '/blog/play-cafe',
				newLocale: 'fr',
				alternateHref: 'https://example.com/fr/blog/cafe-de-jeu',
			}),
		).toBe('/fr/blog/cafe-de-jeu')
	})

	it('blog post or topic without a translation goes to the target blog index', async () => {
		const { resolveSwitchTarget } = await import('./switcher-target')
		expect(resolveSwitchTarget({ ...base, pathname: '/blog/play-cafe', newLocale: 'fr' })).toBe('/fr/blog')
		expect(resolveSwitchTarget({ ...base, pathname: '/fr/blog/cafe-de-jeu', newLocale: 'en' })).toBe('/blog')
		expect(resolveSwitchTarget({ ...base, pathname: '/blog/topic/eat', newLocale: 'zh' })).toBe('/zh/blog')
	})

	it('topic with a translation follows its hreflang alternate', async () => {
		const { resolveSwitchTarget } = await import('./switcher-target')
		expect(
			resolveSwitchTarget({
				...base,
				pathname: '/blog/topic/eat',
				newLocale: 'fr',
				alternateHref: 'https://example.com/fr/blog/topic/manger',
			}),
		).toBe('/fr/blog/topic/manger')
	})

	it('non-blog and shared blog pages keep the prefix swap', async () => {
		const { resolveSwitchTarget } = await import('./switcher-target')
		expect(resolveSwitchTarget({ ...base, pathname: '/contact', newLocale: 'fr' })).toBe('/fr/contact')
		expect(resolveSwitchTarget({ ...base, pathname: '/fr/contact', newLocale: 'en' })).toBe('/contact')
		expect(resolveSwitchTarget({ ...base, pathname: '/blog', newLocale: 'fr' })).toBe('/fr/blog')
		expect(resolveSwitchTarget({ ...base, pathname: '/blog/authors', newLocale: 'fr' })).toBe('/fr/blog/authors')
		expect(resolveSwitchTarget({ ...base, pathname: '/blog/page/2', newLocale: 'fr' })).toBe('/fr/blog/page/2')
	})
})
