import { readdirSync, readFileSync } from 'node:fs'
import { icons as brands } from '@iconify-json/simple-icons'

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const escape = value => String(value).replace(/[&<>"']/g, char => entities[char])

const icons = new Map()
export function icon(name) {
  if (!icons.has(name)) {
    const file = new URL(`../node_modules/lucide-static/icons/${name}.svg`, import.meta.url)
    const svg = readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/, '')
    icons.set(name, svg.replace('<svg', '<svg aria-hidden="true"'))
  }
  return icons.get(name)
}

export function brand(name) {
  const { body, width = brands.width, height = brands.height } = brands.icons[name]
  return `<svg aria-hidden="true" viewBox="0 0 ${width} ${height}">${body}</svg>`
}

// Cover photos are presentation assets, separate from the post's image gallery.
const covers = new Map(readdirSync(new URL('../public/img/covers/', import.meta.url))
  .filter(name => /\.(webp|jpe?g|png)$/i.test(name))
  .map(name => [name.slice(0, name.lastIndexOf('.')), name]))

export function cover(post) {
  const filename = covers.get(post.slug)
  const src = filename ? '/img/covers/' + encodeURIComponent(filename) : post.previewImage
  if (!src) return ''
  return `<img class="cover" src="${escape(src)}" width="320" height="180" loading="lazy" alt="">`
}
