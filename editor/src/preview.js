import { constants, lstatSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { imageSize } from 'image-size'
import { renderMarkdown } from '../../platform/src/markdown.js'
import { frontmatter, HttpError } from './store.js'

// Post IDs are checked by the store. Only regular files directly in that post
// folder can be referenced here, including existing photos with spaces.
const imageName = /^[^./\\\0][^/\\\0]*\.(png|jpe?g|gif|webp|avif)$/i
const stat = path => lstatSync(path, { throwIfNoEntry: false })

function checkDirectory(directory) {
  if (!stat(directory)?.isDirectory()) throw new HttpError(404, 'Post folder not found.')
}

function readLocal(directory, name) {
  checkDirectory(directory)
  const path = join(directory, name)
  if (!stat(path)?.isFile()) throw new HttpError(404, `Missing post file: ${name}`)
  return readFileSync(path, { flag: constants.O_RDONLY | constants.O_NOFOLLOW })
}

function checkName(name) {
  if (typeof name !== 'string' || !imageName.test(name)) {
    throw new HttpError(400, 'Use a PNG, JPG, GIF, WebP or AVIF file in this post folder.')
  }
}

function checkImage(name, buffer) {
  const expected = extname(name).slice(1).toLowerCase().replace('jpeg', 'jpg')
  let info
  try { info = imageSize(buffer) } catch { /* Unrecognized or incomplete file. */ }
  if (!info?.width || !info.height || info.type !== expected) {
    throw new HttpError(400, `Invalid image or incorrect extension: ${name}`)
  }
}

export function listImages(directory) {
  checkDirectory(directory)
  return readdirSync(directory, { withFileTypes: true })
    .filter(entry => entry.isFile() && imageName.test(entry.name))
    .map(entry => entry.name)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
}

export function readImage(directory, name) {
  checkName(name)
  const data = readLocal(directory, name)
  checkImage(name, data)
  return data
}

export function addImage(directory, filename, buffer) {
  checkDirectory(directory)
  checkName(filename)
  checkImage(filename, buffer)
  const ext = extname(filename).toLowerCase()
  const stem = filename.slice(0, -ext.length).replace(/[^\w-]+/g, '-')
    .slice(0, 100).replace(/^-+|-+$/g, '') || 'image'
  for (let n = 1; ; n++) {
    const name = stem + (n === 1 ? '' : '-' + n) + ext
    try {
      writeFileSync(join(directory, name), buffer, { flag: 'wx' })
      return name
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
    }
  }
}

export function renderPreview(directory, source, { strict = false } = {}) {
  const warnings = new Set()
  const checked = new Set()
  function readAsset(name, kind) {
    try {
      if (kind === 'manual' && /^\w+_manual\.js$/.test(name)) return readLocal(directory, name)
      checked.add(name)
      return readImage(directory, name)
    } catch (error) {
      if (!(error instanceof HttpError)) throw error
      if (strict) throw new HttpError(400, error.message)
      warnings.add(error.message)
    }
  }
  const body = source.replace(frontmatter, '')
  const assetBase = '/media/' + basename(directory)
  try {
    const { html, images } = renderMarkdown(body, { directory, assetBase, readAsset })
    // The platform also publishes local images linked without an inline preview.
    for (const name of images) if (!checked.has(name)) readAsset(name, 'image')
    return { html, warnings: [...warnings] }
  } catch (error) {
    if (error instanceof HttpError || error.code) throw error
    const message = error instanceof URIError ? 'Check URL encoding in links and images.' : error.message
    if (strict) throw new HttpError(400, message)
    // Keep the text visible while repairing malformed URLs or picker data.
    const { html } = renderMarkdown(body, { readAsset: () => null })
    return { html, warnings: [...warnings, message] }
  }
}
