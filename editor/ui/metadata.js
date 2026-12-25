import { parseDocument, stringify } from 'yaml'
import { isFeatured } from '../../platform/src/featured.js'

const headerRE = /^---\n([\s\S]*?)\n---[ \t]*\n/
const asList = text => text.split(',').map(item => item.trim()).filter(Boolean)

export function readFields(source) {
  const match = source.match(headerRE)
  if (!match) throw new Error('Add YAML front matter between two --- lines.')
  const doc = parseDocument(match[1])
  if (doc.errors.length) throw doc.errors[0]
  const fields = doc.toJS()
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) throw new Error('Expected YAML fields.')
  return { header: match[0], fields, doc }
}

export function publishingFields(fields, post) {
  return {
    status: fields.draft || fields.hidden || post.id.startsWith('hidden-') ? 'draft' : 'published',
    featured: isFeatured(post.slug, fields),
  }
}

export function formFields({ fields }, post) {
  return {
    title: fields.title || '',
    tags: fields.tags?.join(', ') || '',
    authors: fields.authors?.join(', ') || '',
    date: fields.date || post.id.replace(/^hidden-/, '').slice(0, 10),
    ...publishingFields(fields, post),
  }
}

// Patch only edited values, leaving unrelated YAML, comments and body bytes alone.
export function changeFields(parsed, before, next) {
  const { doc, header } = parsed
  const changes = []
  const additions = []
  const values = {}
  for (const [key, value] of Object.entries(next)) {
    if (before[key] === value) continue
    if (key === 'status') {
      values.draft = value === 'draft'
      // Older posts can also have an explicit hidden flag.
      if (!values.draft && parsed.fields.hidden) values.hidden = false
    } else if (key === 'featured') values.featured = value
    else if (['tags', 'authors'].includes(key)) values[key] = asList(value)
    else values[key] = value.trim()
  }
  for (const [name, value] of Object.entries(values)) {
    const yaml = stringify(value, { collectionStyle: 'flow', lineWidth: 0 }).trimEnd()
    const node = doc.get(name, true)
    if (node?.range) {
      const [from, to] = node.range.map(offset => offset + 4)
      let text = yaml
      // Unlike block lists, flow lists on the next line must be indented.
      if (header[from - 1] === '\n') text = '  ' + text
      if (header[to - 1] === '\n') text += '\n'
      // Empty values can touch their colon or the following comment.
      if (from === to && header[from - 1] === ':') text = ' ' + text
      if (from === to && header[to] === '#') text += ' '
      changes.push({ from, to, text })
    } else additions.push(name + ': ' + yaml)
  }
  let result = header
  for (const { from, to, text } of changes.sort((a, b) => b.from - a.from)) {
    result = result.slice(0, from) + text + result.slice(to)
  }
  if (additions.length) result = result.replace(/---[ \t]*\n$/, end => additions.join('\n') + '\n' + end)
  readFields(result)
  return result
}

export function starter(post) {
  const title = post.slug.replaceAll('-', ' ').replace(/^./, c => c.toUpperCase())
  return '---\ntitle: ' + JSON.stringify(title) + '\nauthors: [hirusha]\ntags: []\ndraft: true\n---\n\n'
}
