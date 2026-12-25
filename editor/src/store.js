import { createHash, randomUUID } from 'node:crypto'
import { lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse, stringify } from 'yaml'
import { isFeatured } from '../../platform/src/featured.js'

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n/
const postId = /^(hidden-)?(\d{4}-\d{2}-\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)$/
const nonempty = value => typeof value === 'string' && value.trim().length > 0
const stat = path => lstatSync(path, { throwIfNoEntry: false })

function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value)
}

function metadata(source) {
  const header = source.match(frontmatter)
  if (!header) throw new HttpError(400, 'Start the post with YAML between two --- lines.')
  let data
  try {
    data = parse(header[1])
  } catch (error) {
    throw new HttpError(400, `Invalid YAML. ${error.message}`)
  }
  if (!nonempty(data?.title)) throw new HttpError(400, 'Add a title to the front matter.')
  for (const key of ['authors', 'tags']) {
    if (key in data && (!Array.isArray(data[key]) || !data[key].every(nonempty))) {
      throw new HttpError(400, `${key} must be a list of names.`)
    }
  }
  for (const key of ['draft', 'hidden', 'featured']) {
    if (key in data && typeof data[key] !== 'boolean') throw new HttpError(400, `${key} must be true or false.`)
  }
  if ('date' in data && !validDate(data.date)) throw new HttpError(400, 'Use a valid YYYY-MM-DD date.')
  return data
}

// Replace the original only after the new contents are fully written.
function write(directory, filename, source) {
  const target = join(directory, filename)
  const temp = join(directory, `.${randomUUID()}.tmp`)
  try {
    writeFileSync(temp, source, { flag: 'wx', mode: stat(target)?.mode })
    renameSync(temp, target)
  } finally {
    rmSync(temp, { force: true })
  }
}

export function createStore(root) {
  function read(id, includeSource = false) {
    const match = typeof id === 'string' && id.match(postId)
    if (!match || !validDate(match[2])) return
    const [, hidden, date, slug] = match
    const directory = join(root, id)
    if (!stat(directory)?.isDirectory()) return
    const filename = ['index.md', 'index.mdx'].find(name => stat(join(directory, name))?.isFile())
    if (!filename) return
    const source = readFileSync(join(directory, filename), 'utf8')
    const empty = !source.trim()
    let invalid = false
    let data = {}
    try {
      if (!empty) data = metadata(source)
    } catch (error) {
      // Keep broken posts accessible so their raw source can be repaired.
      if (!(error instanceof HttpError)) throw error
      invalid = true
    }
    return {
      id, title: data.title ?? slug, slug, date: data.date ?? date, filename,
      tags: data.tags ?? [], authors: data.authors ?? [], draft: Boolean(data.draft),
      hidden: Boolean(hidden || data.hidden), featured: isFeatured(slug, data), empty, invalid,
      version: createHash('sha256').update(source).digest('hex'),
      url: `/blog/${date.replaceAll('-', '/')}/${slug}`,
      ...(includeSource && { source }),
    }
  }

  function list() {
    return readdirSync(root).map(id => read(id)).filter(Boolean)
      .sort((a, b) => b.date.localeCompare(a.date) || b.slug.localeCompare(a.slug))
  }

  function get(id) {
    const post = read(id, true)
    if (!post) throw new HttpError(404, 'Post not found.')
    return post
  }

  function create(input) {
    const { title, date, slug } = input ?? {}
    if (!nonempty(title)) throw new HttpError(400, 'Enter a post title.')
    if (!validDate(date)) throw new HttpError(400, 'Use a valid YYYY-MM-DD date.')
    if (!nonempty(slug) || slug.length > 237 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new HttpError(400, 'Use lowercase letters, numbers and single hyphens for the slug.')
    }
    const id = `${date}-${slug}`
    const directory = join(root, id)
    const conflict = new HttpError(409, 'A post with this date and slug already exists.')
    if (read('hidden-' + id)) throw conflict
    try {
      mkdirSync(directory)
    } catch (error) {
      throw error.code === 'EEXIST' ? conflict : error
    }
    const header = stringify({ title: title.trim() }, { lineWidth: 0 })
    write(directory, 'index.md', `---\n${header}authors: [hirusha]\ntags: []\ndraft: true\n---\n\n`)
    return get(id)
  }

  function save(id, input, validate) {
    const current = get(id)
    const conflict = new HttpError(409, 'This post changed on disk. Reload it before saving.')
    if (current.version !== input?.version) throw conflict
    if (typeof input.source !== 'string') throw new HttpError(400, 'Expected Markdown source.')
    // A browser textarea converts CRLF to LF. Restore the file's own convention.
    if (input.source.replaceAll('\r\n', '\n') === current.source.replaceAll('\r\n', '\n')) return current
    const eol = current.source.match(/\r?\n/)?.[0] ?? '\n'
    const source = input.source.replace(/\r?\n/g, eol)
    const data = metadata(source)
    validate?.(id, source, data)
    // A separate editor may have written changes while the preview rendered.
    if (get(id).version !== current.version) throw conflict
    write(join(root, id), current.filename, source)
    return get(id)
  }

  return { list, get, create, save }
}
