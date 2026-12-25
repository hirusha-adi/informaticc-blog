import { authors, origin, tagUrl } from './content.js'
import { brand, cover, icon } from './icons.js'

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const escape = value => String(value).replace(/[&<>"']/g, char => entities[char])
const dateFormat = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const date = value => `<time datetime="${value}">${dateFormat.format(new Date(value))}</time>`
const nav = { Blog: '/blog', Tags: '/blog/tags', Archive: '/blog/archive', About: '/blog/authors/hirusha' }
const repository = 'https://github.com/hirusha-adi/informaticc-blog'

function header(active) {
  return `<header class="site-header">
    <div class="wrap bar">
      <a class="wordmark" href="/" aria-label="informati.cc home">
        <img src="/img/logo.png" width="1170" height="145" alt="informati.cc">
      </a>
      <nav id="navigation" aria-label="Main">
        ${Object.entries(nav).map(([name, href]) =>
          `<a class="btn ghost" href="${href}"${active === name ? ' aria-current="page"' : ''}>${name}</a>`).join('')}
      </nav>
      <div class="tools">
        <a href="/search" class="btn outline search-trigger" aria-label="Search posts" aria-keyshortcuts="/ Meta+k Control+k">
          ${icon('search')}<span>Search posts…</span><kbd>/</kbd>
        </a>
        <a href="/blog/rss.xml" aria-label="RSS feed" title="RSS feed" class="btn ghost icon-button rss">${icon('rss')}</a>
        <button type="button" class="btn ghost icon-button theme" aria-label="Toggle color theme" title="Toggle color theme">
          ${icon('sun')}${icon('moon')}
        </button>
        <button type="button" class="btn ghost icon-button menu" aria-controls="navigation" aria-expanded="false" aria-label="Menu">
          ${icon('menu')}${icon('x')}
        </button>
      </div>
    </div>
  </header>`
}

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

export function layout({ title, url, active, description, body }) {
  const siteTitle = escape(title ? title + ' · informati.cc' : 'informati.cc')
  const summary = escape(description?.slice(0, 180) || 'Technical notes and tutorials by Hirusha Adikari on Linux, self-hosting, security and more.')
  return `<!doctype html>
<html lang="en" data-view="grid">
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
      if (localStorage.theme === 'light') document.documentElement.dataset.theme = 'light'
      if (localStorage.view === 'list') document.documentElement.dataset.view = 'list'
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
  ${header(active)}
  <main id="main" class="wrap">${body}</main>
  <footer class="site-footer">
    <div class="wrap">
      <span>© 2020–${new Date().getFullYear()} informati.cc</span>
      <nav aria-label="Footer"><a href="/legal">Legal</a><a href="/blog/rss.xml">RSS</a>
      <a href="${repository}">GitHub ${icon('arrow-up-right')}</a></nav>
    </div>
  </footer>
  ${url !== '/search' ? `<dialog class="search-dialog" aria-label="Search posts">${searchBox(true)}</dialog>` : ''}
</body>
</html>`
}

function metadata(post) {
  return `<div class="meta"><span>${icon('calendar-days')}${date(post.date)}</span>
    <span>${icon('clock')}${post.minutes} min read</span></div>`
}

function tagLabel(tag) {
  return icon('hash') + escape(tag)
}

function tags(post) {
  return `<div class="tags">${post.tags.map(tag =>
    `<a class="badge" href="${tagUrl(tag)}">${tagLabel(tag)}</a>`).join('')}</div>`
}

function preview(post) {
  return `<article class="post card">
    ${cover(post)}
    <div class="post-copy">
      ${metadata(post)}
      <h2><a href="${post.url}">${escape(post.title)}</a></h2>
      <p>${escape(post.excerpt)}</p>
      ${tags(post)}
    </div>
  </article>`
}

function controls(allTags, selected) {
  return `<div class="controls">
    <details class="tag-filter">
      <summary class="btn outline">${icon('list-filter')}<span>${escape(selected || 'All tags')}</span>${icon('chevron-down')}</summary>
      <div class="popover">
        <label class="tag-search">${icon('search')}<input type="search" placeholder="Find a tag…" aria-label="Find a tag"></label>
        <div class="tag-options">
          <a href="/blog"${selected ? '' : ' aria-current="page"'}>All tags${selected ? '' : icon('check')}</a>
          ${allTags.map(([tag, count]) => `<a href="${tagUrl(tag)}" data-name="${escape(tag)}"${selected === tag ? ' aria-current="page"' : ''}>
            ${escape(tag)}<span>${selected === tag ? icon('check') : count}</span></a>`).join('')}
          <p hidden role="status">No tags found.</p>
        </div>
      </div>
    </details>
    <div class="switch" role="group" aria-label="Post layout">
      ${['grid', 'list'].map(view => `<button class="btn ghost icon-button" type="button" title="${view === 'list' ? 'List' : 'Grid'} view" data-view="${view}" aria-label="${view} view">${icon(view === 'list' ? 'list' : 'layout-grid')}</button>`).join('')}
    </div>
  </div>`
}

function pagination(urls, page) {
  if (urls.length < 2) return ''
  return `<nav class="pagination" aria-label="Pagination">
    ${page ? `<a class="btn ghost" href="${urls[page - 1]}" aria-label="Previous page">${icon('chevron-left')}<span>Previous</span></a>` : ''}
    ${urls.map((url, i) => `<a class="btn icon-button ${i === page ? 'outline' : 'ghost'}" href="${url}"${i === page ? ' aria-current="page"' : ''}>${i + 1}</a>`).join('')}
    ${page + 1 < urls.length ? `<a class="btn ghost" href="${urls[page + 1]}" aria-label="Next page"><span>Next</span>${icon('chevron-right')}</a>` : ''}
  </nav>`
}

export function listing({ posts, tag, allTags, urls, page, author }) {
  const heading = tag ? tagLabel(tag) : page ? 'All posts' : 'Latest posts'
  return `${author ? profile(author) : ''}
    <div class="listing-head">
      ${author ? `<h2>${heading}</h2>` : `<h1>${heading}</h1>`}
      ${controls(allTags, tag)}
    </div>
    <div class="posts">${posts.map(preview).join('')}</div>
    ${pagination(urls, page)}`
}

function avatar(author, size) {
  const src = authors[author].image_url
  return src ? `<img class="avatar" src="${escape(src)}" width="${size}" height="${size}" alt="">` : ''
}

function profile(author) {
  const { name, title, email, socials } = authors[author]
  return `<section class="profile">
    ${avatar(author, 100)}
    <div>
      <h1>${escape(name)}</h1><p>${escape(title)}</p>
      <div class="social">
        ${email ? `<a class="btn primary" href="mailto:${escape(email)}">${icon('mail')} ${escape(email)}</a>` : ''}
        <a class="btn outline" href="https://www.linkedin.com/in/${socials.linkedin}/">${brand('linkedin')} LinkedIn</a>
        <a class="btn outline" href="https://github.com/${socials.github}">${brand('github')} GitHub</a>
      </div>
    </div>
  </section>`
}

export function tagIndex(allTags) {
  return `<h1>Tags</h1><div class="tag-index">${allTags.map(([tag, count]) =>
    `<a class="card" href="${tagUrl(tag)}">${tagLabel(tag)} <span class="badge">${count}</span></a>`).join('')}</div>`
}

export function archive(posts) {
  return `<h1>Archive</h1>${Object.entries(Object.groupBy(posts, p => p.date.slice(0, 4))).reverse()
    .map(([year, entries]) => `<section class="archive">
      <h2>${year} <span class="badge">${entries.length}</span></h2>
      <div class="card">${entries.map(p => `<a href="${p.url}">${date(p.date)}<strong>${escape(p.title)}</strong>${icon('chevron-right')}</a>`).join('')}</div>
    </section>`).join('')}`
}

function adjacent(post, direction) {
  if (!post) return '<span></span>'
  const label = direction === 'newer'
    ? `${icon('arrow-left')} Newer post`
    : `Older post ${icon('arrow-right')}`
  return `<a class="card" href="${post.url}"><span>${label}</span>${escape(post.title)}</a>`
}

export function reader({ headings, html }, header = '', footer = '') {
  const items = headings.filter(h => h.level <= 3 && h.id && h.text)
  const level = Math.min(...items.map(h => h.level))
  const toc = items.length >= 2 ? `<aside class="toc">
    <details open>
      <summary>${icon('list-tree')}<span>On this page</span><span class="current-section"></span>${icon('chevron-down')}</summary>
      <nav aria-label="On this page">
        ${items.map(h => `<a href="#${escape(h.id)}"${h.level > level ? ' class="nested"' : ''}>${escape(h.text)}</a>`).join('')}
      </nav>
    </details>
    <script defer src="/js/toc.js"></script>
  </aside>` : ''
  return `<div class="reader${toc ? ' with-toc' : ''}">
    ${toc}
    <article>${header}<div class="prose">${html}</div>${footer}</article>
    <template id="copy-icons">${icon('copy')}${icon('check')}${icon('circle-alert')}</template>
  </div>`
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
    <a class="back btn ghost" href="/blog">${icon('arrow-left')} All posts</a>
    <h1>${escape(post.title)}</h1>
    <div class="byline">
      ${post.authors.map(key => `<a href="/blog/authors/${key}">${avatar(key, 30)}${escape(authors[key].name)}</a>`).join('')}
      ${metadata(post)}
    </div>
    ${tags(post)}
  </header>`
  const footer = `<nav class="adjacent" aria-label="Other posts">${adjacent(newer, 'newer')}${adjacent(older, 'older')}</nav>`
  return reader(post, header, footer) + imageViewer(post)
}

export function searchPage() {
  return `<section class="reader"><h1>Search</h1>${searchBox(false)}</section>`
}

export function notFound() {
  return `<section class="empty">
    <span class="badge">404</span><h1>Page not found</h1>
    <a class="btn primary" href="/blog">${icon('arrow-left')} Return to all posts</a>
  </section>`
}
