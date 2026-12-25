import { copyFileSync, cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { authors, origin, readPages, readPosts, root, tagUrl } from './content.js'
import { archive, article, escape, layout, listing, notFound, reader, searchPage, tagIndex } from './views.js'

const output = join(root, process.env.INFORMATICC_DEV ? '.dev' : 'build')
const posts = readPosts()
const pages = readPages()
const urls = new Set()
const tagged = new Map()
for (const post of posts) {
  for (const tag of post.tags) {
    if (!tagged.has(tag)) tagged.set(tag, [])
    tagged.get(tag).push(post)
  }
}
const allTags = Array.from(tagged, ([name, group]) => [name, group.length])
  .sort(([a, n], [b, m]) => m - n || a.localeCompare(b))

// Hand-picked posts, in display order. Ignore drafts and unpublished entries.
const featured = [
  'ultimate-i3wm-guide', 'cheap-image-hosting', 'basic-server-hardening',
  'windows-aero-shake', 'cron-tutorial', 'wacom-tablet-guide-for-linux',
].map(slug => posts.find(post => post.slug === slug)).filter(Boolean)
const site = { posts, allTags, featured }

function write(file, content) {
  const path = join(output, file)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

function page(url, title, active, body, description) {
  if (urls.has(url)) throw new Error(`Duplicate page: ${url}`)
  urls.add(url)
  write(join(url, 'index.html'), layout({ url, title, active, body, description, site }))
}

function redirect(from, to) {
  write(join(from, 'index.html'), `<!doctype html><meta charset="utf-8">
    <link rel="canonical" href="${origin}${to}"><meta http-equiv="refresh" content="0;url=${to}">
    <a href="${to}">Continue to informati.cc</a>`)
}

function collection(path, items, { tag, author } = {}) {
  const size = 10
  const part = author ? 'authors' : 'page'
  const paths = Array.from({ length: Math.max(1, Math.ceil(items.length / size)) },
    (_, i) => i === 0 ? path : `${path}/${part}/${i + 1}`)
  paths.forEach((url, index) => {
    const body = listing({ posts: items.slice(index * size, (index + 1) * size),
      allTags, author, tag, urls: paths, page: index, count: items.length, featured })
    const heading = tag ? '#' + tag : author ? authors[author].name : path === '/blog/featured' ? 'Featured' : 'Blog'
    const title = heading + (index ? ` · Page ${index + 1}` : '')
    page(url, title, tag ? 'Tags' : author ? 'About' : 'Blog', body)
    // Serve the same HTML at the root without requiring a client redirect.
    if (url === '/blog') copyFileSync(join(output, 'blog/index.html'), join(output, 'index.html'))
  })
}

function feeds() {
  const xml = '<?xml version="1.0" encoding="UTF-8"?>'
  const link = p => origin + p.url
  write('blog/rss.xml', `${xml}
<rss version="2.0"><channel><title>informati.cc</title><link>${origin}/blog</link>
<description>Technical notes and tutorials by Hirusha Adikari</description>
${posts.map(p => `<item><title>${escape(p.title)}</title><link>${link(p)}</link><guid>${link(p)}</guid>
<pubDate>${new Date(p.date).toUTCString()}</pubDate><description>${escape(p.excerpt)}</description></item>`).join('\n')}
</channel></rss>`)
  write('blog/atom.xml', `${xml}
<feed xmlns="http://www.w3.org/2005/Atom"><title>informati.cc</title><id>${origin}/blog</id>
<link href="${origin}/blog/atom.xml" rel="self"/><link href="${origin}/blog"/>
<updated>${new Date(posts[0]?.date ?? Date.now()).toISOString()}</updated>
${posts.map(p => `<entry><title>${escape(p.title)}</title><link href="${link(p)}"/><id>${link(p)}</id>
<updated>${new Date(p.date).toISOString()}</updated>
${p.authors.map(key => `<author><name>${escape(authors[key].name)}</name></author>`).join('')}
<summary>${escape(p.excerpt)}</summary></entry>`).join('\n')}
</feed>`)
  write('sitemap.xml', `${xml}
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Array.from(urls, path => `<url><loc>${origin}${path}</loc></url>`).join('\n')}
</urlset>`)
}

// Build from a clean tree so unpublishing a post removes its page and media.
rmSync(output, { recursive: true, force: true })
cpSync(join(root, 'public'), output, { recursive: true })
copyFileSync(join(root, 'node_modules/lucide-static/LICENSE'), join(output, 'lucide-license.txt'))
mkdirSync(join(output, 'fonts'))
for (const family of ['geist', 'geist-mono']) {
  const dir = join(root, 'node_modules/@fontsource-variable', family)
  copyFileSync(join(dir, `files/${family}-latin-wght-normal.woff2`), join(output, 'fonts', family + '.woff2'))
  copyFileSync(join(dir, 'LICENSE'), join(output, 'fonts', family + '-license.txt'))
}
posts.forEach((post, index) => {
  // Leave unreferenced files (including commented-out screenshots) out of the site.
  for (const name of readdirSync(post.directory, { recursive: true })) {
    if (!post.images.has(name.replaceAll('\\', '/'))) continue
    const dest = join(output, post.assetBase, name)
    mkdirSync(dirname(dest), { recursive: true })
    copyFileSync(join(post.directory, name), dest)
  }
  page(post.url, post.title, 'Blog', article(post, posts[index - 1], posts[index + 1]), post.excerpt)
})
collection('/blog', posts)
collection('/blog/featured', featured)
page('/blog/archive', 'Archive', 'Archive', archive(posts))
page('/blog/tags', 'Tags', 'Tags', tagIndex(allTags))
for (const [tag, items] of tagged) collection(tagUrl(tag), items, { tag })
for (const key of Object.keys(authors)) {
  collection('/blog/authors/' + key, posts.filter(p => p.authors.includes(key)), { author: key })
}
redirect('/blog/authors', '/blog/authors/hirusha')
redirect('/blog/2025/10/2024-12-06-custom-systemd-services', '/blog/2024/12/06/custom-systemd-services')
for (const item of pages) {
  page(item.url, item.title, '', reader({ ...item, headings: item.headings.slice(1) }))
}
redirect('/docs', '/docs/intro')
page('/search', 'Search', '', searchPage())
write('search.json', JSON.stringify([...posts, ...pages.filter(p => p.url.startsWith('/docs/'))]
  .map(({ url, title, date, tags, text }) => ({ url, title, date, tags, text }))))
write('404.html', layout({ site, url: '/404', title: 'Page not found', body: notFound() }))
feeds()
console.log(`Built ${posts.length} posts, ${allTags.length} tags and ${pages.length} pages.`)
