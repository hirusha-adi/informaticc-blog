import {
  createIcons, Plus, Search, PanelLeft, FileText, ChevronRight, Sun, Moon, ExternalLink,
  SlidersHorizontal, Save, CircleAlert, X, Undo2, Redo2, Heading2, Bold, Italic, Strikethrough,
  Link2, ImagePlus, Code, SquareCode, TextQuote, List, ListOrdered, Pencil, Columns2,
  Eye, RefreshCw, ArrowUpRight, AlignLeft, AlignCenter, AlignRight, RotateCcw, ChevronDown, Zap,
} from 'lucide'
import { createSource } from './source.js'
import { changeFields, formFields, publishingFields, readFields, starter } from './metadata.js'
import { setupImages } from './images.js'
import { createPreview } from './preview.js'

createIcons({ icons: {
  Plus, Search, PanelLeft, FileText, ChevronRight, Sun, Moon, ExternalLink,
  SlidersHorizontal, Save, CircleAlert, X, Undo2, Redo2, Heading2, Bold, Italic, Strikethrough,
  Link2, ImagePlus, Code, SquareCode, TextQuote, List, ListOrdered, Pencil, Columns2,
  Eye, RefreshCw, ArrowUpRight, AlignLeft, AlignCenter, AlignRight, RotateCcw, ChevronDown, Zap,
}, attrs: { 'aria-hidden': 'true' } })

const $ = selector => document.querySelector(selector)
const root = document.documentElement
const mobile = matchMedia('(max-width: 800px)')
const narrow = matchMedia('(max-width: 1050px)')
const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })
let posts = []
let post
let filter = 'all'
let dirty = false
let saving = false
let opening = false
let saved = ''
let preferredMode = localStorage.editorMode || 'split'

const source = createSource($('#source'), {
  onChange: update, onImage: () => images.open(), onSave: save,
  onPosition(line, column) { $('#position').textContent = `Ln ${line}, Col ${column}` },
})

const images = setupImages({ source, current: () => post, request, handleForm, showDialog })
const preview = createPreview($('#preview'), request, warn, images.bindPreview)

async function request(url, method = 'GET', data) {
  const file = data instanceof File
  const response = await fetch(url, {
    method,
    headers: { 'X-Editor': '1', 'Content-Type': file ? data.type : 'application/json' },
    body: file ? data : JSON.stringify(data),
  })
  const result = await response.json()
  if (!response.ok) throw Object.assign(new Error(result.error), { status: response.status })
  return result
}

function warn(message = '', reload = false) {
  $('#notice').hidden = !message
  $('#notice span').textContent = message
  $('#reload').hidden = !reload
}
$('#dismiss').onclick = () => warn()

function setTheme(theme) {
  localStorage.editorTheme = root.dataset.theme = theme
  preview.theme()
}
setTheme(localStorage.editorTheme || 'light')
$('#theme').onclick = () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark')

function setMode(mode) {
  root.dataset.mode = mode === 'split' && mobile.matches ? 'write' : mode
  for (const button of document.querySelectorAll('#modes button')) {
    button.setAttribute('aria-pressed', button.dataset.mode === root.dataset.mode)
  }
  source.view.requestMeasure()
}
setMode(preferredMode)
mobile.addEventListener('change', () => setMode(preferredMode))
for (const button of document.querySelectorAll('#modes button')) {
  button.onclick = () => {
    localStorage.editorMode = preferredMode = button.dataset.mode
    setMode(preferredMode)
  }
}
for (const button of document.querySelectorAll('#format button')) {
  button.setAttribute('aria-label', button.title)
  button.onmousedown = e => e.preventDefault()
  button.onclick = () => { if (post) source.command(button.dataset.cmd) }
}

const divider = $('#divider')
let ratio = 50
function resize(percent) {
  ratio = Math.min(70, Math.max(30, percent))
  root.style.setProperty('--split', ratio + '%')
  divider.setAttribute('aria-valuenow', Math.round(ratio))
}
divider.onpointerdown = e => divider.setPointerCapture(e.pointerId)
divider.onpointermove = e => {
  if (!divider.hasPointerCapture(e.pointerId)) return
  const rect = $('main').getBoundingClientRect()
  resize((e.clientX - rect.left) / rect.width * 100)
}
divider.ondblclick = () => resize(50)
divider.onkeydown = e => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    resize(ratio + (e.key === 'ArrowLeft' ? -5 : 5))
  }
}

function library(show) {
  root.classList.toggle('library-open', show)
  $('#library').inert = !show
  $('#workspace').inert = show && narrow.matches
  if (show && narrow.matches) $('#query').focus()
}
library(!narrow.matches)
narrow.addEventListener('change', () => library(!narrow.matches))
for (const button of document.querySelectorAll('[data-library]')) {
  button.onclick = () => library(!root.classList.contains('library-open'))
}

function unpublished(item) {
  return item.empty || item.invalid || item.hidden || item.draft
}

function list() {
  const query = $('#query').value.trim().toLowerCase()
  const shown = posts.filter(p => {
    if (filter === 'draft' && !unpublished(p)) return false
    if (filter === 'published' && unpublished(p)) return false
    if (filter === 'featured' && (!p.featured || unpublished(p))) return false
    return [p.title, p.slug, ...p.tags].some(value => value.toLowerCase().includes(query))
  })
  $('#count').textContent = shown.length
  $('#posts').replaceChildren(...shown.map(item => {
    const button = document.createElement('button')
    button.className = 'entry'
    button.title = item.title
    button.dataset.id = item.id
    if (item.id === post?.id) button.setAttribute('aria-current', 'true')
    button.innerHTML = '<span class="thumb"></span><span class="entry-text"><strong></strong><small></small></span>'
    if (item.cover) {
      const image = new Image()
      image.loading = 'lazy'
      image.alt = ''
      image.src = item.cover
      button.firstChild.append(image)
    } else {
      button.firstChild.append($('.path svg').cloneNode(true))
    }
    button.querySelector('strong').textContent = item.title
    const date = button.querySelector('small')
    date.textContent = dateFormat.format(new Date(item.date))
    if (unpublished(item)) {
      const label = document.createElement('b')
      label.textContent = item.hidden ? 'Hidden' : item.invalid ? 'Invalid' : 'Draft'
      date.append(label)
    } else if (item.featured) {
      const label = document.createElement('b')
      label.className = 'featured'
      label.append($('#feature svg').cloneNode(true), 'Featured')
      date.append(label)
    }
    button.onclick = () => open(item.id)
    return button
  }))
  $('#no-results').hidden = shown.length > 0
  if (!shown.length) {
    const types = { all: 'posts', draft: 'drafts', published: 'published posts', featured: 'featured posts' }
    $('#no-results p').textContent = query ? 'No ' + types[filter] + ' match your search.' : 'No ' + types[filter] + ' yet.'
    $('#reset-filters').hidden = !query && filter === 'all'
  }
}

function setFilter(next) {
  filter = next
  for (const button of document.querySelectorAll('#filters button')) {
    button.setAttribute('aria-pressed', button.dataset.filter === filter)
  }
  list()
  $('#posts').scrollTop = 0
}
$('#query').oninput = list
$('#reset-filters').onclick = () => {
  $('#query').value = ''
  setFilter('all')
  $('#query').focus()
}
for (const button of document.querySelectorAll('#filters button')) {
  button.onclick = () => setFilter(button.dataset.filter)
}

function saveState() {
  let message = 'Unsaved changes'
  if (post && !$('#visibility').disabled) {
    const draft = $('#visibility').value === 'draft'
    if (draft !== unpublished(post)) message = draft ? 'Save to hide post' : 'Save to publish'
    else if ($('#feature').getAttribute('aria-pressed') !== String(post.featured)) message = 'Save to update featured status'
  }
  $('#state').textContent = saving ? 'Saving…' : dirty ? message : 'Saved locally'
  $('#state').classList.toggle('dirty', dirty)
  $('#save').disabled = !post || saving || !dirty
  $('#refresh').disabled = saving
}

function publication(fields) {
  const { status, featured } = publishingFields(fields || {}, post)
  const archived = post.id.startsWith('hidden-')
  const live = fields && status === 'published'
  $('#status').hidden = false
  $('#status span').textContent = !fields ? 'Invalid YAML' : archived ? 'Hidden' : live ? 'Published' : 'Draft'
  $('#status').classList.toggle('live', !!live)
  $('#visibility').disabled = !fields || archived
  $('#visibility').value = status
  $('#feature').disabled = !fields
  $('#feature').setAttribute('aria-pressed', featured)
  $('#feature span').textContent = featured ? 'Featured' : 'Feature'
  $('#feature').title = featured ? 'Remove from featured' : 'Feature this post'
  $('#feature').setAttribute('aria-label', $('#feature').title)
}

function changePublication(patch) {
  try {
    const parsed = readFields(source.text())
    const current = publishingFields(parsed.fields, post)
    const next = changeFields(parsed, current, patch)
    if (next !== parsed.header) source.replaceHeader(parsed.header.length, next)
  } catch (error) {
    warn(error.message)
  }
}
$('#visibility').onchange = event => changePublication({ status: event.target.value })
$('#feature').onclick = () => changePublication({ featured: $('#feature').getAttribute('aria-pressed') !== 'true' })

function update(text) {
  if (!post) return
  dirty = saved !== text
  let fields, error
  try {
    fields = readFields(text).fields
  } catch (e) {
    error = e.message
  }
  publication(fields)
  saveState()
  const prose = text.replace(/^---\n[\s\S]*?\n---[ \t]*\n/, '')
  const count = prose.match(/\S+/g)?.length || 0
  const minutes = Math.max(1, Math.ceil(count / 220))
  $('#words').textContent = count.toLocaleString() + (count === 1 ? ' word' : ' words')
  $('#minutes').textContent = minutes + ' min read'
  preview.render(post, text, fields, error, minutes)
}

function remember(item) {
  const { source: ignored, ...entry } = item
  posts = [entry, ...posts.filter(p => p.id !== entry.id)].sort((a, b) =>
    b.date.localeCompare(a.date) || b.slug.localeCompare(a.slug))
  post = item
  saved = item.source.replaceAll('\r\n', '\n')
  document.title = item.title + ' · Editor'
  $('#slug').textContent = item.slug
  $('.path').title = 'blog/' + item.id + '/' + item.filename
  $('#filename').textContent = item.filename
  $('#details').disabled = false
  $('#open-post').hidden = unpublished(item)
  $('#open-post').href = 'http://localhost:3000' + item.url
  localStorage.editorPost = item.id
  list()
}

function display(item) {
  preview.reset()
  warn()
  remember(item)
  if (narrow.matches) library(false)
  const text = item.empty ? starter(item) : saved
  source.load(text)
  update(text)
  $('#posts [aria-current]')?.scrollIntoView({ block: 'nearest' })
}

async function save() {
  if (!post || saving || !dirty) return !dirty
  saving = true
  saveState()
  warn()
  try {
    const result = await request('/api/posts/' + post.id, 'PUT', { source: source.text(), version: post.version })
    remember(result)
    dirty = source.text() !== saved
    return !dirty
  } catch (error) {
    warn(error.message, error.status === 409)
    return false
  } finally {
    saving = false
    saveState()
  }
}

async function mayLeave() {
  if (saving) return false
  if (!dirty) return true
  const dialog = $('#leave-dialog')
  dialog.returnValue = 'cancel'
  dialog.showModal()
  const answer = await new Promise(resolve => dialog.onclose = () => resolve(dialog.returnValue))
  return answer === 'discard' || (answer === 'save' && await save())
}

async function open(id, reload = false) {
  if (opening || saving) return
  if (post?.id === id && !reload) {
    if (narrow.matches) library(false)
    return
  }
  opening = true
  try {
    if (!await mayLeave()) return
    const previous = source.text()
    const item = await request('/api/posts/' + id)
    if (previous === source.text()) display(item)
  } catch (error) {
    warn(error.message)
  } finally {
    opening = false
  }
}
$('#save').onclick = save
$('#reload').onclick = $('#refresh').onclick = () => { if (post) open(post.id, true) }
window.addEventListener('beforeunload', event => {
  if (dirty) {
    event.preventDefault()
    event.returnValue = true
  }
})
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || $('dialog[open]')) return
  if (event.key === 'Escape' && narrow.matches) library(false)
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault()
    save()
  }
})

for (const button of document.querySelectorAll('[data-close]')) {
  button.onclick = () => button.closest('dialog').close()
}
function handleForm(id, submit) {
  const form = $(id)
  form.onsubmit = async event => {
    event.preventDefault()
    const button = form.querySelector('.green')
    button.disabled = true
    try {
      await submit(Object.fromEntries(new FormData(form)))
      form.closest('dialog').close()
    } catch (error) {
      form.querySelector('[role=alert]').textContent = error.message
    } finally {
      button.disabled = false
    }
  }
}
function showDialog(id) {
  const dialog = $(id)
  dialog.querySelector('[role=alert]').textContent = ''
  dialog.showModal()
}

const draft = $('#create').elements
let customSlug
$('#new').onclick = async () => {
  if (!await mayLeave()) return
  $('#create').reset()
  customSlug = false
  const today = new Date()
  draft.date.value = new Date(today - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  showDialog('#new-dialog')
}
draft.slug.oninput = () => { customSlug = Boolean(draft.slug.value) }
draft.title.oninput = () => {
  if (!customSlug) draft.slug.value = draft.title.value.normalize('NFKD').toLowerCase()
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 237).replace(/^-|-$/g, '')
}
handleForm('#create', async data => {
  const item = await request('/api/posts', 'POST', data)
  $('#query').value = ''
  setFilter('all')
  display(item)
  if (root.dataset.mode === 'preview') setMode('write')
  source.view.dispatch({ selection: { anchor: source.text().length } })
  requestAnimationFrame(() => source.view.focus())
})

let parsed, before
$('#details').onclick = () => {
  try {
    parsed = readFields(source.text())
    before = formFields(parsed, post)
    const controls = $('#metadata').elements
    for (const [key, value] of Object.entries(before)) {
      if (controls[key].type === 'checkbox') controls[key].checked = value
      else controls[key].value = value
    }
    controls.status.disabled = post.id.startsWith('hidden-')
    showDialog('#details-dialog')
  } catch (error) {
    warn(error.message)
  }
}
handleForm('#metadata', data => {
  if (!data.title.trim()) throw new Error('Enter a title.')
  const next = changeFields(parsed, before, { ...data, featured: data.featured === 'true' })
  if (next !== parsed.header) source.replaceHeader(parsed.header.length, next)
})

try {
  posts = await request('/api/posts')
  list()
  const initial = posts.find(p => p.id === localStorage.editorPost) || posts.find(p => !unpublished(p)) || posts[0]
  if (initial) await open(initial.id)
  else library(true)
} catch (error) {
  warn(error.message)
}
