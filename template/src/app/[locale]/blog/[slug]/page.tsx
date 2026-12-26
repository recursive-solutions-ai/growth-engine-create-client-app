import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import {
	getBlogPost,
	getBlogAuthorById,
	getBlogTopicsForPost,
	getBookingCallToAction,
	getBusinessConfig,
	getRelatedPosts,
	resolveBlogRedirect,
} from '@growth-engine/sdk-server'
import { BlogContent, RelatedArticles, TopicChips } from '@growth-engine/sdk-client/components'
import { SiteImage } from '@/components/ui/SiteImage'
import { getDictionary } from '@/i18n'
import { defaultLocale } from '@/i18n/config'
import { getDb, safeQuery } from '@/lib/db'
import { formatDate, localePrefix, localizedPath } from '@/lib/i18n-utils'
import { buildUrl } from '@/lib/sitemap-shared'
import { buildBlogLanguageAlternates } from '@/lib/blog-alternates'
import { buildPageMetadata } from '@/lib/seo'
import { AuthorByline } from '@/components/blog/AuthorByline'

export const revalidate = 120

// Next passes dynamic params still percent-encoded, so a slug like `adapté`
// arrives as `adapt%C3%A9` and the DB lookup misses → 404 on a sitemap URL.
function decodeSlug(slug: string) {
	try {
		return decodeURIComponent(slug).normalize('NFC')
	} catch {
		return slug
	}
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ locale: string; slug: string }>
}): Promise<Metadata> {
	const { locale, slug: rawSlug } = await params
	const slug = decodeSlug(rawSlug)
	const post = await safeQuery(null, () => getBlogPost(getDb(), slug, locale))
	if (!post) return {}
	// Each translation has its own slug: advertise only real sibling URLs.
	const languageAlternates = await buildBlogLanguageAlternates(post)
	return buildPageMetadata({
		path: `/blog/${encodeURIComponent(slug)}`,
		locale,
		title: post.seoTitle ?? post.title,
		description: post.seoDesc,
		image: post.heroImageUrl,
		type: 'article',
		languageAlternates,
	})
}

export default async function BlogPostPage({
	params,
}: {
	params: Promise<{ locale: string; slug: string }>
}) {
	const { locale, slug: rawSlug } = await params
	const slug = decodeSlug(rawSlug)
	const dict = await getDictionary(locale)

	const post = await safeQuery(null, () => getBlogPost(getDb(), slug, locale))
	if (!post) {
		// Renamed, unpublished, deleted or wrong-language address: 308 to where the
		// article lives now. A failed lookup is logged by safeQuery and 404s.
		const redirect = await safeQuery(null, () =>
			resolveBlogRedirect(getDb(), slug, locale, { defaultLocale }),
		)
		if (redirect) permanentRedirect(redirect.path)
		notFound()
	}

	// Related posts, topic hubs and the booking destination are all computed by
	// the SDK from stored data — deterministic, no curation — so every post
	// links out to 3–5 siblings and up to its pillar page(s) in server HTML.
	const [relatedPosts, topics, bookingCta, author, business] = await Promise.all([
		safeQuery([], () => getRelatedPosts(getDb(), post, { locale })),
		safeQuery([], () => getBlogTopicsForPost(getDb(), post)),
		safeQuery(null, () => getBookingCallToAction(getDb(), post)),
		post.authorId
			? safeQuery(null, () => getBlogAuthorById(getDb(), post.authorId!))
			: Promise.resolve(null),
		safeQuery(null, () => getBusinessConfig(getDb())),
	])

	const date = formatDate(post.createdAt, locale)

	return (
		<main className="container mx-auto px-4 py-12">
			<nav className="mb-8">
				<Link href={localizedPath('/blog', locale)} className="text-sm text-primary hover:underline">
					← {dict['blog.back']}
				</Link>
			</nav>

			<article className="max-w-3xl mx-auto">
				{post.heroImageUrl && (
					<figure className="relative aspect-video overflow-hidden rounded-xl mb-8">
						<SiteImage
							src={post.heroImageUrl}
							alt={post.title}
							fill
							sizes="(min-width: 768px) 768px, 100vw"
							preload
							className="object-cover"
						/>
					</figure>
				)}

				<time className="text-sm text-base-content/50">{date}</time>
				<h1 className="text-4xl font-bold mt-2 mb-4">{post.title}</h1>

				{author && (
					<div className="mb-8">
						<AuthorByline author={author} locale={locale} />
					</div>
				)}

				<BlogContent
					html={post.content}
					post={post}
					canonicalUrl={buildUrl(`/blog/${slug}`, locale)}
					{...(author ? { author } : {})}
					{...(business ? { business } : {})}
				/>

				<TopicChips
					topics={topics}
					locale={locale}
					localePrefix={localePrefix(locale)}
					label={dict['blog.filed.under']}
					showCounts={false}
					className="mt-10"
				/>
			</article>

			<div className="max-w-5xl mx-auto">
				<RelatedArticles
					imageComponent={SiteImage}
					posts={relatedPosts}
					locale={locale}
					localePrefix={localePrefix(locale)}
					heading={dict['blog.related.posts']}
					cta={bookingCta}
					// The owner's own wording (Settings > Business > booking box) beats
					// the dictionary default; `bookingCta` is null when they turned it off.
					ctaLabel={bookingCta?.buttonLabel ?? dict['blog.cta.book.call']}
					ctaDescription={bookingCta?.lead ?? dict['blog.cta.book.call.description']}
				/>
			</div>
		</main>
	)
}
