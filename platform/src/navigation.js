import { authors, tagUrl } from './content.js'
import { brand, cover, escape, icon } from './icons.js'

const authorUrl = '/blog/authors/hirusha'
const links = { Home: '/blog', Tags: '/blog/tags', Archive: '/blog/archive', 'Study resources': '/blog/high-school-study-resources', About: authorUrl }
const topicNames = { linux: 'Linux', nvidia: 'NVIDIA', sysadmin: 'Sysadmin', 'self-hosting': 'Self-hosting', api: 'API', ssh: 'SSH', vmware: 'VMware', al: 'A/L', ol: 'O/L', ltsc: 'LTSC', aur: 'AUR' }
const topics = ['linux', 'windows', 'tutorial', 'sysadmin', 'security', 'self-hosting', 'customization', 'hacking', 'python', 'study', 'news', 'health']
const colors = ['#f28513', '#3578ef', '#139da9', '#8b5cf6', '#e74286', '#0fb985', '#b351db', '#ea523a', '#2699cc', '#ce9518', '#6e6ee1', '#2da447']

export function topicName(tag) {
  return escape(topicNames[tag] || tag[0].toUpperCase() + tag.slice(1).replaceAll('-', ' '))
}

export function topicColor(tag) {
  const index = topics.indexOf(tag)
  const fallback = [...tag].reduce((sum, c) => sum + c.charCodeAt(0), 0)
  return `style="--topic: ${colors[index < 0 ? fallback % colors.length : index]}"`
}

export function avatar(author, size) {
  const src = authors[author].image_url
  return src ? `<img class="avatar" src="${escape(src)}" width="${size}" height="${size}" alt="">` : ''
}

export function header() {
  return `<header class="site-header">
    <div class="wrap bar">
      <div class="brand">
        <button type="button" class="btn ghost icon-button menu" aria-controls="navigation" aria-expanded="false" aria-label="Menu">${icon('panel-left')}</button>
        <a class="wordmark" href="/" aria-label="informati.cc home">
          <img src="/img/logo.png" width="1170" height="145" alt="informati.cc">
        </a>
      </div>
      <a href="/search" class="btn search-trigger" aria-label="Search posts" aria-keyshortcuts="/ Meta+k Control+k">
        ${icon('search')}<span>Search</span><kbd>/</kbd>
      </a>
      <div class="tools">
        <a href="/blog/rss.xml" class="btn subscribe" data-subscribe>Subscribe</a>
        <button type="button" class="btn ghost icon-button theme" aria-label="Toggle color theme" title="Toggle color theme">
          ${icon('sun')}${icon('moon')}
        </button>
      </div>
    </div>
  </header>`
}

export function subscribeDialog() {
  return `<dialog class="subscribe-dialog popover" closedby="any" aria-labelledby="subscribe-title">
    <form method="dialog"><button class="btn ghost icon-button" aria-label="Close">${icon('x')}</button></form>
    <h2 id="subscribe-title">${icon('rss')} Subscribe to informati.cc</h2>
    <p>Paste this feed URL into your RSS reader to get new posts.</p>
    <div class="feed-url">
      <input aria-label="RSS feed URL" readonly>
      <button class="btn primary" type="button" data-copy-feed>${icon('copy')} Copy</button>
    </div>
    <a href="/blog/rss.xml">Open RSS feed ${icon('arrow-up-right')}</a>
    <a href="/blog/atom.xml">Atom feed ${icon('arrow-up-right')}</a>
    <p role="status"></p>
  </dialog>`
}

export function sidebar({ posts, allTags }, url, active) {
  const years = Object.groupBy(posts, post => post.date.slice(0, 4))
  const available = new Set(allTags.map(([tag]) => tag))
  const current = url === links['Study resources'] ? 'Study resources' : active === 'Blog' ? 'Home' : active
  return `<aside id="navigation" class="sidebar">
    <div class="drawer-head">Menu<button type="button" class="btn ghost icon-button" aria-label="Close menu">${icon('x')}</button></div>
    <nav class="side-links" aria-label="Main">
      ${Object.entries(links).map(([label, href]) =>
        `<a href="${href}"${current === label ? ' aria-current="page"' : ''}>${label}</a>`).join('')}
    </nav>
    <details class="side-section" open>
      <summary>Topics ${icon('chevron-down')}</summary>
      <nav class="topic-links" aria-label="Topics">
        ${topics.filter(tag => available.has(tag)).map(tag =>
          `<a href="${tagUrl(tag)}" ${topicColor(tag)}${url === tagUrl(tag) ? ' aria-current="page"' : ''}>${topicName(tag)}</a>`).join('')}
      </nav>
    </details>
    <details class="side-section" open>
      <summary>By year ${icon('chevron-down')}</summary>
      <nav class="years" aria-label="Archive by year">
        ${Object.entries(years).reverse().map(([year, items]) =>
          `<a href="/blog/archive#year-${year}">${year}<span>${items.length}</span></a>`).join('')}
      </nav>
    </details>
    ${footLinks()}
  </aside>
  <dialog class="drawer" aria-label="Navigation"></dialog>`
}

export function footLinks() {
  return `<nav class="foot-links" aria-label="More links"><a href="/legal">Legal</a><a href="/blog/rss.xml">RSS</a>
    <a href="https://github.com/hirusha-adi/informaticc-blog">GitHub ${icon('arrow-up-right')}</a></nav>`
}

export function authorLink() {
  const { name, title } = authors.hirusha
  return `<a class="mini-profile" href="${authorUrl}">
    ${avatar('hirusha', 48)}<span>${escape(name)}<small>${escape(title)}</small></span>${icon('arrow-up-right')}
  </a>`
}

function follow() {
  const { socials, email } = authors.hirusha
  return `<div class="follow">
      <h2>Follow</h2>
      <a href="mailto:${escape(email)}" title="Email" aria-label="Email">${icon('mail')}</a>
      <a href="https://www.linkedin.com/in/${socials.linkedin}/" title="LinkedIn" aria-label="LinkedIn">${brand('linkedin')}</a>
      <a href="https://github.com/${socials.github}" title="GitHub" aria-label="GitHub">${brand('github')}</a>
      <a href="/blog/rss.xml" title="RSS feed" aria-label="RSS feed">${icon('rss')}</a>
    </div>`
}

export function context({ featured, posts }, url) {
  const recommended = featured.filter(post => post.url !== url).slice(0, 3)
  const resources = posts.filter(post => post.tags.includes('study') || post.tags.includes('study-resources'))
  return `<aside class="context" aria-label="More from informati.cc">
    ${url.startsWith(authorUrl) ? '' : authorLink() + follow()}
    ${recommended.length ? `<section class="picks">
      <h2><a href="/blog/featured">Recommended ${icon('arrow-up-right')}</a></h2>
      ${recommended.map(post => `<a href="${post.url}">${cover(post)}<span>${escape(post.title)}</span></a>`).join('')}
    </section>` : ''}
    ${resources.length ? `<section class="resources"><h2>Study resources</h2>
      ${resources.map(post => `<a href="${post.url}">${icon('book-open')}<span>${escape(post.title)}</span></a>`).join('')}
    </section>` : ''}
    <small class="copyright">© ${new Date().getFullYear()} informati.cc</small>
  </aside>`
}
