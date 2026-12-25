function normalizeWidth(value) {
  const match = String(value).trim().match(/^(\d+(?:\.\d+)?)(px|%)?$/i)
  if (!match) return ''
  const size = Number(match[1])
  if (!Number.isFinite(size) || size <= 0) return ''
  return match[2] === '%' ? Math.min(size, 100) + '%' : size + 'px'
}

// Only consume recognized suffixes. A pipe in the description is still text.
export function parseImageLabel(label) {
  let alt = label, width = '', align = ''
  while (true) {
    const separator = alt.lastIndexOf('|')
    if (separator < 0 || alt[separator - 1] === '\\') break
    const part = alt.slice(separator + 1).trim().toLowerCase()
    const size = normalizeWidth(part)
    if (!align && ['left', 'center', 'right'].includes(part)) align = part
    else if (!width && size) width = size
    else break
    alt = alt.slice(0, separator)
  }
  return { alt, width, align: align || 'center' }
}

export function formatImageLabel({ alt = '', width, align }) {
  const parts = [alt]
  const size = normalizeWidth(width)
  if (size) parts.push(size.replace(/px$/, ''))
  if (align === 'left' || align === 'right') parts.push(align)
  return parts.join('|')
}
