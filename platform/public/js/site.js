const root = document.documentElement
const select = selector => document.querySelector(selector)
const menu = select('.menu')
const filter = select('.tag-filter')

function save(key, value) {
  root.dataset[key] = value
  try { localStorage.setItem(key, value) } catch { /* Session-only preferences. */ }
}
select('.theme').addEventListener('click', () => {
  save('theme', root.dataset.theme === 'light' ? 'dark' : 'light')
})

const buttons = document.querySelectorAll('.switch button')
function syncView() {
  for (const button of buttons) {
    button.setAttribute('aria-pressed', button.dataset.view === root.dataset.view)
  }
}
syncView()
for (const button of buttons) {
  button.addEventListener('click', () => {
    save('view', button.dataset.view)
    syncView()
  })
}

function closeMenus() {
  if (filter) filter.open = false
  menu.setAttribute('aria-expanded', 'false')
}
menu.addEventListener('click', () => {
  menu.setAttribute('aria-expanded', menu.getAttribute('aria-expanded') !== 'true')
})
document.addEventListener('click', event => {
  if (filter && !filter.contains(event.target)) filter.open = false
  if (!event.target.closest('.menu, #navigation')) menu.setAttribute('aria-expanded', 'false')
})

if (filter) {
  const search = filter.querySelector('input')
  const tags = [...filter.querySelectorAll('.tag-options a')]
  const empty = filter.querySelector('[role=status]')
  function filterTags() {
    const query = search.value.toLowerCase().trim().replace(/^#/, '')
    for (const tag of tags) tag.hidden = !(tag.dataset.name ?? '').toLowerCase().includes(query)
    empty.hidden = tags.some(tag => !tag.hidden)
  }
  filter.addEventListener('toggle', () => {
    search.value = ''
    filterTags()
    if (filter.open) search.focus({ preventScroll: true })
  })
  search.addEventListener('input', filterTags)
  filter.addEventListener('keydown', event => {
    if (!filter.open) return
    const visible = tags.filter(tag => !tag.hidden)
    const i = visible.indexOf(event.target)
    if (event.key === 'Enter' && event.target === search) visible[0]?.click()
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const next = event.key === 'ArrowDown' ? visible[i + 1] : visible.at(i < 0 ? -1 : i - 1)
      if (next && !(event.key === 'ArrowUp' && i === 0)) next.focus()
      else search.focus()
    }
    if (event.key === 'Escape') filter.querySelector('summary').focus()
  })
  filter.addEventListener('focusout', event => {
    if (event.relatedTarget && !filter.contains(event.relatedTarget)) filter.open = false
  })
}

// Only fetch the full-text index on the first search.
const dialog = select('.search-dialog')
const input = select('.search-bar input')
const results = select('.results')
const statusLine = select('.search-status')
let entries

function updateSearch() {
  if (!entries) return
  const query = input.value.trim().toLowerCase()
  const terms = query.split(/\s+/)
  const matches = query ? entries.filter(item => terms.every(term => item.content.includes(term)))
    .sort((a, b) => Number(b.headline.includes(query)) - Number(a.headline.includes(query))) : entries.slice(0, 5)
  statusLine.textContent = !query ? 'Recent posts' : matches.length
    ? `${matches.length} result${matches.length === 1 ? '' : 's'}` : 'No results. Try a different title or tag.'
  results.replaceChildren(...matches.map(item => {
    const a = document.createElement('a')
    a.href = item.url
    a.append(select('#result-icon').content.cloneNode(true), item.title)
    const label = document.createElement('span')
    label.textContent = item.date?.slice(0, 4) ?? 'Docs'
    a.append(label)
    return a
  }))
  results.scrollTop = 0
}

async function openSearch() {
  closeMenus()
  if (dialog && !dialog.open) dialog.showModal()
  input.focus()
  if (!entries) {
    statusLine.textContent = 'Loading…'
    try {
      const response = await fetch('/search.json')
      const data = await response.json()
      entries = data.map(({ title, url, date, tags, text }) => ({
        title, url, date, headline: title.toLowerCase(),
        content: [title, ...(tags ?? []).map(tag => '#' + tag), text].join(' ').toLowerCase(),
      }))
    } catch {
      statusLine.textContent = 'Search could not load. Please try again.'
      return
    }
  }
  updateSearch()
}
select('.search-trigger').addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return
  event.preventDefault()
  openSearch()
})
if (dialog) {
  select('.close').addEventListener('click', () => dialog.close())
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close() })
} else {
  const params = new URLSearchParams(location.search)
  input.value = params.get('q') ?? params.get('query') ?? ''
  openSearch()
}
input.addEventListener('input', updateSearch)
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeMenus()
  if (((event.metaKey || event.ctrlKey) && event.key === 'k')
      || (event.key === '/' && !event.target.matches('input, textarea, [contenteditable]'))) {
    event.preventDefault()
    openSearch()
  }
  if (event.target !== input && !results.contains(event.target)) return
  if (event.key === 'Enter' && event.target === input) results.firstElementChild?.click()
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    const next = event.target === input ? results.firstElementChild : event.target.nextElementSibling
    const prev = event.target === input ? results.lastElementChild : event.target.previousElementSibling
    const target = event.key === 'ArrowDown' ? next : prev
    if (target) target.focus()
    else input.focus()
  }
})

// Article enhancements leave the source text selectable without JavaScript.
function copyButton(button, value) {
  const original = button.textContent
  const icons = select('#copy-icons').content
  function state(name, label) {
    button.replaceChildren(icons.querySelector('.lucide-' + name).cloneNode(true), label)
  }
  button.setAttribute('aria-live', 'polite')
  state('copy', original)
  let timer
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(value())
      state('check', 'Copied!')
    } catch {
      state('circle-alert', 'Copy failed')
    }
    clearTimeout(timer)
    timer = setTimeout(() => state('copy', original), 1800)
  })
}
for (const pre of document.querySelectorAll('.prose pre')) {
  const frame = document.createElement('div')
  frame.className = 'code-block'
  const toolbar = document.createElement('div')
  toolbar.className = 'code-bar'
  const lang = document.createElement('span')
  lang.textContent = pre.querySelector('code')?.className.match(/language-(\S+)/)?.[1] || 'text'
  const button = document.createElement('button')
  button.className = 'btn ghost'
  button.type = 'button'
  button.textContent = 'Copy'
  pre.replaceWith(frame)
  toolbar.append(lang, button)
  frame.append(toolbar, pre)
  copyButton(button, () => pre.innerText)
}
for (const picker of document.querySelectorAll('.package-picker')) {
  const command = picker.querySelector('textarea')
  function update() {
    const packages = [...picker.querySelectorAll(':checked')].map(item => item.value)
    command.value = picker.dataset.baseCommand + packages.join(' ')
  }
  update()
  picker.addEventListener('change', update)
  copyButton(picker.querySelector('button'), () => command.value)
}
