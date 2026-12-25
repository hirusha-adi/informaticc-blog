import { authors, origin, tagUrl } from './content.js'
import { brand, cover, escape, icon } from './icons.js'
import { authorLink, avatar, context, footLinks, header, sidebar, subscribeDialog, topicColor, topicName } from './navigation.js'
export { escape }

const dateFormat = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const date = value => `<time datetime="${value}">${dateFormat.format(new Date(value))}</time>`

function searchBox(modal) {
  return `<div class="search-box">
    <div class="search-bar">
      ${icon('search')}
      <input type="search" placeholder="Search posts…" aria-label="Search posts" autocomplete="off" autofocus>
      ${modal ? '<button type="button" class="close" aria-label="Close search">Esc</button>' : ''}
    </div>
    <p class="search-status" role="status"></p>
    <div class="results"></div>
    <template id="result-icon">${icon('file-text')}</template>
    <div class="search-hints" aria-hidden="true">
      <kbd>${icon('arrow-up')}</kbd><kbd>${icon('arrow-down')}</kbd> Navigate
      <kbd>${icon('corner-down-left')}</kbd> Open
    </div>
  </div>`
}

export function layout({ title, url, active, description, body, site }) {
  const siteTitle = escape(title ? title + ' · informati.cc' : 'informati.cc')
  const summary = escape(description?.slice(0, 180) || 'Technical notes and tutorials by Hirusha Adikari on Linux, self-hosting, security and more.')
  return `<!doctype html>
<html lang="en" data-theme="light" data-view="list">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${siteTitle}</title>
  <meta name="description" content="${summary}">
  <meta property="og:title" content="${siteTitle}">
  <meta property="og:description" content="${summary}">
  <meta property="og:url" content="${origin}${url}">
  <link rel="canonical" href="${origin}${url}">
  <link rel="alternate" type="application/rss+xml" href="/blog/rss.xml" title="informati.cc">
  <link rel="alternate" type="application/atom+xml" href="/blog/atom.xml" title="informati.cc">
  <link rel="icon" href="/img/icon.png" type="image/png">
  <link rel="preload" href="/fonts/geist.woff2" as="font" type="font/woff2" crossorigin>
  <script>
    try {
      if (localStorage.theme === 'dark') document.documentElement.dataset.theme = 'dark'
      if (['grid', 'compact'].includes(localStorage.view)) document.documentElement.dataset.view = localStorage.view
    } catch {}
  </script>
  <link rel="stylesheet" href="/style.css">
  <link rel="stylesheet" href="/prose.css">
  <script defer src="/js/site.js"></script>
  ${process.env.INFORMATICC_DEV ? `<script>new EventSource('/__reload').onmessage = () => location.reload()</script>`
    : `<script defer src="https://cdn.jsdelivr.net/gh/Swetrix/swetrix-js@latest/dist/swetrix.js"></script>
  <script defer src="/js/setupswetrix.js"></script>`}
</head>
<body>
  <a class="skip-link btn primary" href="#main">Skip to content</a>
  ${header()}
  <div class="wrap shell">
    ${sidebar(site.posts, active)}
    <main id="main"${body.content ? ` class="reader${body.toc ? ' with-toc' : ''}"` : ''}>
      ${body.toc || ''}${body.content ?? body}
    </main>
    ${body.toc ? '' : context(site, url)}
  </div>
  <footer class="site-footer">${footLinks()} <small>© ${new Date().getFullYear()} informati.cc</small></footer>
  ${subscribeDialog()}
  <div class="notice" role="status" hidden></div>
  ${url !== '/search' ? `<dialog class="search-dialog" aria-label="Search posts">${searchBox(true)}</dialog>` : ''}
</body>
</html>`
}

function pagination(urls, page) {
  if (urls.length < 2) return ''
  return `<nav class="pagination" aria-label="Pagination">
    ${page ? `<a class="btn ghost" href="${urls[page - 1]}" aria-label="Previous page">${icon('chevron-left')}<span>Previous</span></a>` : ''}
    ${urls.map((url, i) => `<a class="btn icon-button ${i === page ? 'outline' : 'ghost'}" href="${url}"${i === page ? ' aria-current="page"' : ''}>${i + 1}</a>`).join('')}
    ${page + 1 < urls.length ? `<a class="btn ghost" href="${urls[page + 1]}" aria-label="Next page"><span>Next</span>${icon('chevron-right')}</a>` : ''}
  </nav>`
}

function tagLink(tag) {
  return `<a class="topic" href="${tagUrl(tag)}" ${topicColor(tag)}>${topicName(tag)}</a>`
}

function byline(post, full = false) {
  return `<div class="byline">
    ${date(post.date)}
    <span class="duration">${post.minutes} min read</span>
    ${post.tags.slice(0, full ? undefined : 1).map(tagLink).join('')}
  </div>`
}

function copyLink(post) {
  return `<button class="btn ghost icon-button share" data-url="${post.url}" type="button" aria-label="Copy post link" title="Copy post link">
    ${icon('link-2')}${icon('check')}
  </button>`
}

function preview(post, featured) {
  return `<article class="post">
    ${cover(post)}
    <div class="post-copy">
      <h2><a href="${post.url}">${featured ? `<span title="Featured">${icon('zap')}</span>` : ''}${escape(post.title)}</a></h2>
      <p>${escape(post.excerpt)}</p>
      ${byline(post)}
    </div>
    ${copyLink(post)}
  </article>`
}

function tagFilter(allTags, selected) {
  return `<details class="tag-filter">
    <summary class="btn outline" aria-label="Filter by tag">${icon('list-filter')}</summary>
    <div class="popover">
      <label class="tag-search">${icon('search')}<input type="search" placeholder="Find a tag…" aria-label="Find a tag"></label>
      <div class="tag-options">
        <a href="/blog"${selected ? '' : ' aria-current="page"'}>All tags${selected ? '' : icon('check')}</a>
        ${allTags.map(([tag, count]) => `<a href="${tagUrl(tag)}" data-name="${escape(tag)}"${selected === tag ? ' aria-current="page"' : ''}>
          ${topicName(tag)}<span>${count}</span></a>`).join('')}
        <p hidden role="status">No tags found.</p>
      </div>
    </div>
  </details>`
}

const layouts = { list: ['list', 'List'], compact: ['rows-3', 'Compact'], grid: ['layout-grid', 'Cards'] }
function layoutPicker() {
  return `<details class="switch">
    <summary class="btn outline" aria-label="Post layout" title="Post layout">
      ${Object.values(layouts).map(([symbol]) => icon(symbol)).join('')}${icon('chevron-down')}
    </summary>
    <div class="popover">
      ${Object.entries(layouts).map(([view, [symbol, label]]) =>
        `<button class="btn ghost" type="button" data-view="${view}">${icon(symbol)}${label}${icon('check')}</button>`).join('')}
    </div>
  </details>`
}

function feedTabs(path, allTags, featured) {
  const tabs = { Latest: '/blog' }
  if (featured.length || path === '/blog/featured') tabs.Featured = '/blog/featured'
  if (allTags.some(([tag]) => tag === 'tutorial')) tabs.Tutorials = tagUrl('tutorial')
  tabs.Tags = '/blog/tags'
  return `<nav class="feed-tabs" aria-label="Browse posts">
    ${Object.entries(tabs).map(([name, href]) =>
      `<a href="${href}"${path === href ? ' aria-current="page"' : ''}>${name}</a>`).join('')}
  </nav>`
}

function intro() {
  return `<section class="intro">
    <h1>Hello <em>Stranger!</em></h1>
    <p>Welcome to my blog! I write about IT stuff I work on, stumble across, or just think is cool.</p>
    <div>
      <a class="btn primary" href="/blog/authors/hirusha">About me ${icon('arrow-up-right')}</a>
      <a class="btn outline" href="/blog/archive">${icon('archive')} Browse archive</a>
    </div>
  </section>`
}

export function listing({ posts, tag, allTags, urls, page, author, count, featured }) {
  const isHome = !tag && !author
  const empty = urls[0] === '/blog/featured' ? 'No featured posts yet.' : 'No published posts yet.'
  const heading = author ? profile(author) : tag ? `<header class="tag-head">
      <h1 ${topicColor(tag)}>${topicName(tag)}</h1>
      <p>${count} ${count === 1 ? 'post' : 'posts'}</p>
    </header>` : page === 0 ? intro() : `<h1 class="page-title">Posts · Page ${page + 1}</h1>`
  return `${heading}
    <div class="listing-head">
      ${isHome || tag === 'tutorial' ? feedTabs(urls[0], allTags, featured) : `<a href="/blog">${icon('arrow-left')} All posts</a>`}
      ${posts.length ? `<div class="controls">${tagFilter(allTags, tag)}${layoutPicker()}</div>` : ''}
    </div>
    ${posts.length ? `<div class="posts">${posts.map(post => preview(post, featured.includes(post))).join('')}</div>`
      : `<p class="empty">${empty}</p>`}
    ${pagination(urls, page)}`
}

function profile(author) {
  const { name, title, email, socials } = authors[author]
  return `<section class="profile">
    <div>
      <h1>${escape(name)}</h1><p>${escape(title)}</p>
      <div class="social">
        ${email ? `<a class="btn primary" href="mailto:${escape(email)}">${icon('mail')} ${escape(email)}</a>` : ''}
        <a class="btn outline" href="https://www.linkedin.com/in/${socials.linkedin}/">${brand('linkedin')} LinkedIn</a>
        <a class="btn outline" href="https://github.com/${socials.github}">${brand('github')} GitHub</a>
      </div>
    </div>
    ${avatar(author, 104)}
  </section>`
}

export function tagIndex(allTags) {
  return `<header class="page-title"><h1>Tags</h1><p>Browse by topic</p></header>
    <div class="tag-index">${allTags.map(([tag, count]) =>
      `<a ${topicColor(tag)} href="${tagUrl(tag)}">${topicName(tag)} ${icon('arrow-up-right')}
        <span>${count} ${count === 1 ? 'post' : 'posts'}</span></a>`).join('')}</div>`
}

export function archive(posts) {
  return `<header class="page-title"><h1>Archive</h1><p>${posts.length} posts</p></header>
    ${Object.entries(Object.groupBy(posts, p => p.date.slice(0, 4))).reverse()
    .map(([year, entries]) => `<section class="archive" id="year-${year}">
      <h2>${year} <span class="badge">${entries.length}</span></h2>
      ${entries.map(p => `<a href="${p.url}">${date(p.date)}<strong>${escape(p.title)}</strong>${icon('arrow-up-right')}</a>`).join('')}
    </section>`).join('')}`
}

function adjacent(post, direction) {
  if (!post) return '<span></span>'
  const label = direction === 'newer'
    ? `${icon('arrow-left')} Newer post`
    : `Older post ${icon('arrow-right')}`
  return `<a class="card" href="${post.url}"><span>${label}</span>${escape(post.title)}</a>`
}

export function reader({ headings, html }, header = '', footer = '', viewer = '') {
  const items = headings.filter(h => h.level <= 3 && h.id && h.text)
  const level = Math.min(...items.map(h => h.level))
  const toc = items.length >= 2 ? `<aside class="toc">
    ${authorLink()}
    <details open>
      <summary>${icon('list-tree')}<span>On this page</span><span class="current-section"></span>${icon('chevron-down')}</summary>
      <nav aria-label="On this page">
        ${items.map(h => `<a href="#${escape(h.id)}"${h.level > level ? ' class="nested"' : ''}>${escape(h.text)}</a>`).join('')}
      </nav>
    </details>
    <script defer src="/js/toc.js"></script>
  </aside>` : ''
  const content = `<article>${header}<div class="prose">${html}</div>${footer}</article>
    <template id="copy-icons">${icon('copy')}${icon('check')}${icon('circle-alert')}</template>
    ${viewer}`
  return { toc, content }
}

function imageViewer({ title, imageCount }) {
  if (!imageCount) return ''
  return `<dialog class="image-viewer" aria-label="Image viewer">
    <div class="viewer-bar">
      ${icon('images')}<span class="viewer-count" role="status"></span>
      <span class="viewer-title">${escape(title)}</span>
      <button class="btn ghost icon-button viewer-zoom" type="button" aria-label="Zoom in" title="Zoom in">
        ${icon('zoom-in')}${icon('zoom-out')}
      </button>
      <a class="btn ghost icon-button viewer-original" target="_blank" rel="noopener" aria-label="Open original in new tab" title="Open original in new tab">${icon('external-link')}</a>
      <button class="btn ghost icon-button viewer-close" type="button" aria-label="Close image viewer" title="Close (Esc)" autofocus>${icon('x')}</button>
    </div>
    <div class="viewer-stage">
      <img alt="" draggable="false">
      <span role="status">${icon('loader-circle')} Loading image…</span>
      <p role="status" hidden>${icon('image-off')} This image couldn’t load.</p>
    </div>
    ${imageCount > 1 ? `
      <button class="btn outline icon-button viewer-prev" type="button" aria-label="Previous image" aria-keyshortcuts="ArrowLeft" title="Previous image (Left arrow)">${icon('chevron-left')}</button>
      <button class="btn outline icon-button viewer-next" type="button" aria-label="Next image" aria-keyshortcuts="ArrowRight" title="Next image (Right arrow)">${icon('chevron-right')}</button>
      <div class="viewer-thumbs" role="group" aria-label="Images in this post"></div>` : ''}
  </dialog>
  <script type="module" src="/js/viewer.js"></script>`
}

export function article(post, newer, older) {
  const header = `<header class="article-head">
    <h1>${escape(post.title)}</h1>
    ${byline(post, true)}
    ${copyLink(post)}
  </header>`
  const footer = `<nav class="adjacent" aria-label="Other posts">${adjacent(newer, 'newer')}${adjacent(older, 'older')}</nav>`
  return reader(post, header, footer, imageViewer(post))
}

export function searchPage() {
  return `<section class="search-page"><h1>Search</h1>${searchBox(false)}</section>`
}

export function notFound() {
  return `<section class="empty">
    <span class="badge">404</span><h1>Page not found</h1>
    <a class="btn primary" href="/blog">${icon('arrow-left')} Return to all posts</a>
  </section>`
}
