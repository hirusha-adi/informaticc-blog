// Show the result while dragging but record a single undoable edit on release.
export function bindResize(images, commit) {
  if (!images.length) return
  const doc = images[0].ownerDocument
  const win = doc.defaultView
  const handle = doc.createElement('div')
  handle.id = 'resize-image'
  handle.title = 'Drag to resize'
  handle.hidden = true
  doc.body.append(handle)
  let image, drag

  function place() {
    const rect = image.getBoundingClientRect()
    const edge = image.dataset.align === 'right' ? rect.left : rect.right
    handle.style.left = edge + win.scrollX + 'px'
    handle.style.top = rect.bottom + win.scrollY + 'px'
  }
  function hide() {
    if (drag) return
    handle.hidden = true
    image.classList.remove('resizing')
  }
  function finish(event) {
    if (!drag) return
    const { original } = drag
    drag = null
    delete handle.dataset.value
    hide()
    if (event.type === 'pointercancel') image.style.width = original
    else if (image.style.width !== original) commit(image, image.style.width)
  }

  for (const picture of images) {
    picture.addEventListener('pointerenter', () => {
      if (drag) return
      image = picture
      image.classList.add('resizing')
      handle.hidden = false
      place()
    })
    picture.addEventListener('pointerleave', event => {
      if (event.relatedTarget !== handle) hide()
    })
  }
  handle.addEventListener('pointerleave', event => {
    if (event.relatedTarget !== image) hide()
  })
  handle.addEventListener('pointerdown', event => {
    if (event.button !== 0) return
    event.preventDefault()
    handle.setPointerCapture(event.pointerId)
    const align = image.dataset.align
    drag = {
      x: event.clientX, width: image.getBoundingClientRect().width,
      column: image.parentElement.clientWidth || image.closest('.prose').clientWidth,
      factor: align === 'right' ? -1 : align === 'center' ? 2 : 1,
      original: image.style.width,
    }
    handle.dataset.value = Math.round(drag.width / drag.column * 100) + '%'
  })
  handle.addEventListener('pointermove', event => {
    if (!drag) return
    const pixels = drag.width + (event.clientX - drag.x) * drag.factor
    const percent = Math.max(1, Math.min(100, Math.round(pixels / drag.column * 100)))
    image.style.width = handle.dataset.value = percent + '%'
    place()
  })
  handle.addEventListener('pointerup', finish)
  handle.addEventListener('pointercancel', finish)
}
