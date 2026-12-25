import { parseDocument, stringify } from 'yaml'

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

export function formFields({ fields }, post) {
  return {
    title: fields.title || '',
    tags: fields.tags?.join(', ') || '',
    authors: fields.authors?.join(', ') || '',
    date: fields.date || post.id.replace(/^hidden-/, '').slice(0, 10),
    status: fields.draft ? 'draft' : 'published',
  }
}

// Patch only edited values, leaving unrelated YAML, comments and body bytes alone.
export function changeFields(parsed, before, next) {
  const { doc, header } = parsed
  const changes = []
  const additions = []
  for (const key of Object.keys(before)) {
    if (before[key] === next[key]) continue
    const name = key === 'status' ? 'draft' : key
    let value = key === 'status' ? next.status === 'draft' : next[key].trim()
    if (['tags', 'authors'].includes(key)) value = asList(value)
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
