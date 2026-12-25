import assert from 'node:assert/strict'
import { test } from 'node:test'
import { load } from 'cheerio/slim'
import { isFeatured, selectFeatured } from './featured.js'
import { listing } from './views.js'

test('an explicit choice overrides the original featured list', () => {
  assert.equal(isFeatured('cron-tutorial'), true)
  assert.equal(isFeatured('cron-tutorial', { featured: false }), false)
  assert.equal(isFeatured('new-post', {}), false)
  assert.equal(isFeatured('new-post', { featured: true }), true)
  assert.equal(isFeatured('new-post', { featured: 'false' }), false)
})

test('published explicit picks come first, then untouched picks in editorial order', () => {
  const posts = [
    { slug: 'new-post', featured: true },
    { slug: 'unpublished', featured: true, draft: true },
    { slug: 'wacom-tablet-guide-for-linux' },
    { slug: 'cron-tutorial', featured: true },
    { slug: 'windows-aero-shake', featured: false },
    { slug: 'basic-server-hardening', hidden: true },
    { slug: 'cheap-image-hosting', draft: true },
    { slug: 'ultimate-i3wm-guide' },
    { slug: 'no-choice' },
  ]
  assert.deepEqual(selectFeatured(posts), [posts[0], posts[3], posts[7], posts[2]])
  assert.deepEqual(selectFeatured([]), [])
})

test('empty collections keep a route back to the latest posts without linking to missing tags', () => {
  const data = { posts: [], allTags: [], page: 0, featured: [] }
  const home = load(listing({ ...data, urls: ['/blog'] }))
  assert.equal(home('.feed-tabs a[href="/blog/featured"]').length, 0)
  assert.equal(home('.feed-tabs a[href="/blog/tags/tutorial"]').length, 0)
  const featured = load(listing({ ...data, urls: ['/blog/featured'] }))
  assert.match(featured('.empty').text(), /No featured posts/)
  assert.equal(featured('.feed-tabs a[href="/blog"]').length, 1)
})
