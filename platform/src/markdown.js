import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { load } from 'cheerio/slim'
import hljs from 'highlight.js'
import { imageSize } from 'image-size'
import JSON5 from 'json5'
import MarkdownIt from 'markdown-it'
import anchor from 'markdown-it-anchor'
import container from 'markdown-it-container'
import { icon } from './icons.js'
import { parseImageLabel } from './image-layout.js'

const md = new MarkdownIt({
  html: true, // Posts are trusted, version-controlled content, including details and video embeds.
  linkify: true,
  highlight(code, language) {
    return hljs.getLanguage(language) ? hljs.highlight(code, { language }).value : ''
  },
}).use(anchor, {
  slugify: title => title.trim().toLowerCase().replace(/[^\p{L}\p{N}\p{M}_\s-]/gu, '').replace(/\s/g, '-') || 'section',
})

const { escapeHtml } = md.utils

md.renderer.rules.image = (tokens, index, options, env, renderer) => {
  const image = tokens[index]
  // Parse the raw label first so escaped pipes stay part of the description.
  const { alt, width, align } = parseImageLabel(image.content)
  const description = md.parseInline(alt, env)[0].children
  image.attrSet('alt', renderer.renderInlineAsText(description, options, env))
  image.attrSet('data-align', align)
  if (width) image.attrSet('style', 'width: ' + width)
  return renderer.renderToken(tokens, index, options)
}

const admonitions = {
  note: 'notebook-pen', info: 'info', tip: 'lightbulb', warning: 'triangle-alert',
  warn: 'triangle-alert', caution: 'circle-alert', danger: 'octagon-alert',
}
for (const [kind, symbol] of Object.entries(admonitions)) {
  md.use(container, kind, {
    render(tokens, index) {
      const token = tokens[index]
      if (token.nesting < 0) return '</aside>\n'
      const type = kind === 'warn' ? 'warning' : kind
      const title = token.info.trim().slice(kind.length).trim() || type
      return `<aside class="admonition admonition-${type}">${icon(symbol)}<strong>${md.renderInline(title)}</strong>\n`
    },
  })
}

// The two package guides import JSX components. Read only their data literals,
// so rendering a post never imports or executes the JavaScript beside it.
function renderPackagePickers($, readAsset) {
  $.root().children('p').each((_, paragraph) => {
    const statement = $(paragraph).text().match(/^import (\w+ManualSetup) from ['"]\.\/(\w+_manual)['"];?$/)
    if (!statement) return
    const [, component, filename] = statement
    const source = readAsset(filename + '.js', 'manual')?.toString('utf8')
    if (source == null) return
    const baseCommand = source.match(/const baseCommand\s*=\s*(.+?);/)?.[1]
    const softwareData = source.match(/const softwareData\s*=\s*(\[.*?\]);/s)?.[1]
    if (!baseCommand || !softwareData) throw new Error(`Missing package data in ${filename}.js`)
    const base = JSON5.parse(baseCommand)
    const groups = JSON5.parse(softwareData)
    $(paragraph).remove()
    $(component.toLowerCase()).replaceWith(`
      <div class="package-picker" data-base-command="${escapeHtml(base)}">
        ${groups.map(({ category, items }) => `
          <fieldset><legend>${escapeHtml(category)}</legend>
            ${items.map(({ command, name }) => `
              <label><span class="checkbox"><input type="checkbox" value="${escapeHtml(command)}">${icon('check')}</span> ${escapeHtml(name)}</label>
            `).join('')}
          </fieldset>
        `).join('')}
        <textarea readonly aria-label="Install command" rows="3">${escapeHtml(base)}</textarea>
        <button type="button" class="btn primary" data-copy-command>Copy command</button>
      </div>`)
  })
}

function resolveLinks($, assetBase, directory, images, readAsset) {
  $('img, iframe').attr('loading', 'lazy')
  $('img[src], a[href]').each((_, element) => {
    const attr = element.name === 'img' ? 'src' : 'href'
    const path = $(element).attr(attr)
    if (/^(?:[a-z][\w+.-]*:|[/?#])/i.test(path)) return
    if (/\.zip$/i.test(path)) {
      // One post links to an infected archive. Keep its text without a download.
      $(element).replaceWith($(element).contents())
      return
    }
    const relative = path.replace(/^\.\//, '').replace(/\.mdx?(?=#|$)/, '')
    $(element).attr(attr, `${assetBase}/${relative}`)
    const file = decodeURIComponent(relative.split(/[?#]/)[0])
    if (directory && /\.(png|jpe?g|gif|webp|avif)$/i.test(file)) {
      images.add(file)
    }
    if (directory && element.name === 'img') {
      const image = readAsset(file, 'image')
      if (!image) {
        $(element).removeAttr('src')
        return
      }
      const { width, height } = imageSize(image)
      $(element).attr({ width, height })
    }
  })
}

const plain = text => text.replace(/\s+/g, ' ').trim()

export function renderMarkdown(source, { directory, assetBase, isDraftLink,
  readAsset = file => readFileSync(join(directory, file)) } = {}) {
  const $ = load(md.render(source), { recognizeSelfClosing: true, encodeEntities: 'utf8' })
  const images = new Set()
  $('table').wrap('<div class="table-scroll"></div>')
  $('details > summary').append(icon('chevron-down'))
  if (source.includes('ManualSetup')) renderPackagePickers($, readAsset)
  if (assetBase) resolveLinks($, assetBase, directory, images, readAsset)
  // Keep the text of a link to a draft. Republishing restores the link automatically.
  if (isDraftLink) $('a[href]').each((_, link) => {
    if (isDraftLink($(link).attr('href'))) $(link).replaceWith($(link).contents())
  })
  // Keep full-size links usable without the viewer, including for remote images.
  const pictures = $('img[src]')
  if (directory) pictures.each((_, element) => {
    const img = $(element)
    if (!img.parents('a').length) {
      img.wrap('<a class="full-size"></a>').parent().attr('href', img.attr('src'))
    }
  })
  const headings = $('h1,h2,h3,h4,h5,h6').toArray().map(element => ({
    level: Number(element.name[1]),
    id: $(element).attr('id'),
    text: plain($(element).text()),
  }))
  const excerpt = $.root().children('p').toArray().map(p => plain($(p).text())).find(Boolean) || ''
  const previewImage = pictures.filter('[src^="/media/"]').first().attr('src')
  return { html: $.html(), headings, text: plain($.root().text()), excerpt, images, imageCount: pictures.length, previewImage }
}
