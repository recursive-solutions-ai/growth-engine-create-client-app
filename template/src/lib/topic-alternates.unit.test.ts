import { describe, it, expect, vi, beforeEach } from 'vitest'

describe('topic-alternates', () => {
	beforeEach(() => {
		vi.resetModules()
		process.env.SITE_URL = 'https://example.com'
		vi.doMock('@/i18n/config', () => ({
			defaultLocale: 'en',
			supportedLocales: ['en', 'fr', 'de'],
			isMultiLang: true,
		}))
	})

	it('findTopicLocales keeps the current locale and locales where the topic exists', async () => {
		const { findTopicLocales } = await import('./topic-alternates')
		const exists = vi.fn(async (l: string) => l === 'de')
		expect(await findTopicLocales('eat', 'fr', ['en', 'fr', 'de'], exists)).toEqual(['fr', 'de'])
		expect(exists).not.toHaveBeenCalledWith('fr')
	})

	it('findTopicLocales logs a failed lookup and treats it as absent', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
		const { findTopicLocales } = await import('./topic-alternates')
		const result = await findTopicLocales('eat', 'en', ['en', 'fr'], async () => {
			throw new Error('db down')
		})
		expect(result).toEqual(['en'])
		expect(warn).toHaveBeenCalledWith('[topic-hreflang] lookup failed', expect.anything())
	})

	it('buildTopicAlternates lists only existing locales and omits x-default without a default member', async () => {
		const { buildTopicAlternates } = await import('./topic-alternates')
		expect(
			buildTopicAlternates({
				path: '/blog/topic/eat',
				currentLocale: 'fr',
				existingLocales: ['fr'],
			}),
		).toEqual({ fr: 'https://example.com/fr/blog/topic/eat' })
	})
})
