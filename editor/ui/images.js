import { formatImageLabel } from '../../platform/src/image-layout.js'
import { changeImage, imageRanges } from './image-source.js'
import { bindResize } from './resize.js'

const $ = selector => document.querySelector(selector)
const unescapeAlt = text => text.replace(/\\([\\[\]|])/g, '$1')

export function setupImages({ source, current, request, handleForm, showDialog }) {
  const form = $('#images')
  const sample = $('#image-sample img')
  const width = $('#width')
  const unit = $('#unit')
  const scale = $('#scale')
  const alignments = form.querySelectorAll('[data-align]')
  let editing, imageName, upload, objectURL, align, contentWidth

  const size = () => width.value ? width.value + unit.value : ''
  function layout() {
    const value = Number(width.value)
    const percent = unit.value === '%' ? value : value / contentWidth * 100
    const natural = sample.naturalWidth || contentWidth
    scale.value = value ? percent : natural / contentWidth * 100
    sample.style.width = Math.min(100, value ? percent : natural / contentWidth * 100) + '%'
    sample.dataset.align = align
    for (const button of alignments) button.setAttribute('aria-pressed', button.dataset.align === align)
  }
  function setWidth(value, suffix = '%') {
    unit.value = suffix
    width.max = suffix === '%' ? '100' : ''
    width.value = value
    layout()
  }
  for (const button of alignments) {
    button.onclick = () => {
      align = button.dataset.align
      layout()
    }
  }
  $('#natural').onclick = () => setWidth('')
  scale.oninput = () => setWidth(scale.value)
  width.oninput = () => {
    if (unit.value === '%' && width.valueAsNumber > 100) width.value = 100
    layout()
  }
  unit.onchange = () => {
    const factor = unit.value === '%' ? 100 / contentWidth : contentWidth / 100
    const value = Math.max(1, Math.round(width.value * factor))
    setWidth(width.value ? unit.value === '%' ? Math.min(100, value) : value : '', unit.value)
  }
  sample.onload = layout

  function clearSample() {
    if (objectURL) URL.revokeObjectURL(objectURL)
    objectURL = null
    sample.removeAttribute('src')
    $('#image-sample').hidden = true
  }
  $('#image-dialog').onclose = clearSample

  function selectImage(name, file, url) {
    imageName = name
    upload = file
    $('#insert').disabled = !editing && !name
    $('#insert').textContent = editing ? 'Apply changes' : file ? 'Upload and insert' : 'Insert image'
    $('.upload span').textContent = file ? name : 'Choose an image'
    $('#image-info').textContent = editing ? 'Auto uses the original size up to the content width.'
      : file ? 'Uploading writes a new image to this post folder. Save the post to keep the Markdown link.'
      : name || 'Select an image from this post or choose a file to upload.'
    for (const button of form.querySelectorAll('#image-list button')) {
      button.setAttribute('aria-pressed', !file && name === button.title)
    }
    clearSample()
    if (file) objectURL = URL.createObjectURL(file)
    const src = objectURL || url
    if (src && new URL(src, location.href).origin === location.origin) {
      sample.src = src
      $('#image-sample').hidden = false
    }
  }

  function show(range, file, image) {
    form.reset()
    editing = range
    $('#image-list').replaceChildren()
    $('#choose-image').hidden = !!range
    $('#images h2').textContent = range ? 'Edit image' : 'Insert image'
    form.elements.alt.value = unescapeAlt(range?.alt || '')
    align = range?.align || 'center'
    const prose = $('#preview').contentDocument.querySelector('.prose')
    contentWidth = image?.parentElement.clientWidth || prose?.clientWidth || 676
    const pixels = range?.width.endsWith('px')
    setWidth(range?.width ? parseFloat(range.width) : '', pixels ? 'px' : '%')
    selectImage(file?.name, file, image?.src)
    showDialog('#image-dialog')
  }

  async function open(file) {
    if (!file) {
      const { from, to } = source.view.state.selection.main
      const range = imageRanges(source.view.state).find(r => from >= r.start && from < r.end && to <= r.end)
      if (range) return show(range, null, previewImage(range))
    }
    show(null, file)
    const id = current().id
    try {
      const names = await request('/api/posts/' + id + '/images')
      if (id !== current().id || editing || !$('#image-dialog').open) return
      $('#image-list').replaceChildren(...names.map(name => {
        const button = document.createElement('button')
        button.type = 'button'
        button.title = name
        const image = new Image()
        image.alt = name
        image.loading = 'lazy'
        image.src = '/media/' + id + '/' + encodeURIComponent(name)
        button.onclick = () => selectImage(name, null, image.src)
        button.append(image)
        return button
      }))
    } catch (error) {
      $('#images [role=alert]').textContent = error.message
    }
  }

  form.elements.upload.onchange = event => {
    const file = event.target.files[0]
    if (file) selectImage(file.name, file)
  }
  handleForm('#images', async data => {
    if (upload) {
      const url = '/api/posts/' + current().id + '/images?name=' + encodeURIComponent(upload.name)
      imageName = (await request(url, 'POST', upload)).name
    }
    const alt = editing && unescapeAlt(editing.alt) === data.alt ? editing.alt : data.alt.replace(/[\\[\]|]/g, '\\$&')
    const options = { alt, width: size(), align }
    if (editing) {
      changeImage(source.view, editing, options)
    } else {
      const path = encodeURIComponent(imageName).replaceAll('(', '%28').replaceAll(')', '%29')
      source.insert('![' + formatImageLabel(options) + '](' + path + ')')
    }
    requestAnimationFrame(() => source.view.focus())
  })
  for (const type of ['paste', 'drop']) {
    $('#source').addEventListener(type, event => {
      const file = (event.clipboardData || event.dataTransfer)?.files[0]
      if (!current() || !file?.type.startsWith('image/')) return
      event.preventDefault()
      event.stopPropagation()
      open(file)
    }, true)
  }

  let previewImage = () => null
  function bindPreview(prose, snapshot) {
    const images = [...prose.querySelectorAll('img[data-align]')]
    const ranges = imageRanges(source.view.state)
    const currentSource = () => source.text() === snapshot
    prose.ownerDocument.querySelector('body > #resize-image')?.remove()
    // Never write through a stale preview or guess the source location.
    previewImage = () => null
    if (images.length !== ranges.length || !currentSource()) return
    previewImage = range => currentSource() && images[ranges.findIndex(r => r.from === range.from)]
    images.forEach((image, i) => {
      const range = ranges[i]
      const edit = () => { if (currentSource()) show(range, null, image) }
      image.classList.add('editable')
      image.title = 'Edit image or drag the corner to resize'
      image.addEventListener('click', edit)
      image.tabIndex = 0
      image.addEventListener('keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        edit()
      })
    })
    bindResize(images, (image, width) => {
      if (currentSource()) changeImage(source.view, ranges[images.indexOf(image)], { width })
    })
  }

  return { open, bindPreview }
}
