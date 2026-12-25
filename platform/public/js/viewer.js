const viewer = document.querySelector('.image-viewer')
const pictures = [...document.querySelectorAll('.reader .prose img[src]')]
const stage = viewer.querySelector('.viewer-stage')
const image = stage.querySelector('img')
const loading = stage.querySelector('span')
const error = stage.querySelector('p')
const count = viewer.querySelector('.viewer-count')
const zoom = viewer.querySelector('.viewer-zoom')
const original = viewer.querySelector('.viewer-original')
const rail = viewer.querySelector('.viewer-thumbs')
let current = 0

// Only request previews that scroll into view, even in screenshot-heavy guides.
function buildThumbnails() {
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue
      target.src = target.dataset.src
      observer.unobserve(target)
    }
  }, { root: rail })

  pictures.forEach((picture, index) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.tabIndex = -1
    button.setAttribute('aria-label', 'View image ' + (index + 1))
    button.addEventListener('click', () => show(index))
    const preview = new Image()
    preview.alt = ''
    preview.dataset.src = picture.src
    preview.addEventListener('error', () => { button.textContent = index + 1 })
    button.append(preview)
    rail.append(button)
    observer.observe(preview)
  })
}

function show(index) {
  current = (index + pictures.length) % pictures.length
  const picture = pictures[current]
  setZoom(false)
  count.textContent = `Image ${current + 1} of ${pictures.length}`
  image.hidden = error.hidden = true
  loading.hidden = false
  zoom.ariaDisabled = 'true'
  image.alt = picture.alt || count.textContent
  image.src = picture.src
  original.href = picture.src

  if (!rail) return
  if (!rail.childElementCount) buildThumbnails()
  const previous = rail.querySelector('[aria-current]')
  if (previous) {
    previous.removeAttribute('aria-current')
    previous.tabIndex = -1
  }
  const active = rail.children[current]
  active.setAttribute('aria-current', 'true')
  active.tabIndex = 0
  if (rail.contains(document.activeElement)) active.focus({ preventScroll: true })
  rail.scrollLeft = active.offsetLeft - (rail.clientWidth - active.offsetWidth) / 2
}

image.addEventListener('load', () => {
  loading.hidden = true
  image.hidden = false
  zoom.ariaDisabled = 'false'
})
image.addEventListener('error', () => {
  loading.hidden = true
  error.hidden = false
})

pictures.forEach((picture, index) => {
  const link = picture.closest('a.full-size')
  if (link) {
    link.setAttribute('aria-haspopup', 'dialog')
    link.setAttribute('aria-label', `View image ${index + 1} of ${pictures.length}`)
  }
  const trigger = link || picture
  trigger.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    viewer.showModal()
    show(index)
  })
})

viewer.querySelector('.viewer-close').addEventListener('click', () => viewer.close())
viewer.addEventListener('click', event => {
  if (event.target === viewer || event.target === stage) viewer.close()
})
viewer.querySelector('.viewer-prev')?.addEventListener('click', () => show(current - 1))
viewer.querySelector('.viewer-next')?.addEventListener('click', () => show(current + 1))
viewer.addEventListener('keydown', event => {
  // Keep the site's search and navigation shortcuts out of the modal.
  event.stopPropagation()
  if (!rail || event.ctrlKey || event.metaKey || event.altKey) return
  const keys = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: pictures.length - 1 }
  if (!Object.hasOwn(keys, event.key)) return
  event.preventDefault()
  show(keys[event.key])
})

function setZoom(enlarge, x = 0.5, y = 0.5) {
  if (enlarge === stage.classList.contains('zoomed')) return
  const width = enlarge ? Math.max(image.naturalWidth, image.clientWidth * 2) : 0
  stage.classList.toggle('zoomed', enlarge)
  zoom.title = enlarge ? 'Zoom out' : 'Zoom in'
  zoom.setAttribute('aria-label', zoom.title)
  image.style.width = enlarge ? width + 'px' : ''
  if (enlarge) {
    stage.scrollLeft = x * image.clientWidth - stage.clientWidth / 2
    stage.scrollTop = y * image.clientHeight - stage.clientHeight / 2
  }
}

zoom.addEventListener('click', () => {
  if (!image.hidden) setZoom(!stage.classList.contains('zoomed'))
})

// A click zooms toward the cursor. Dragging pans the enlarged image instead.
let dragged = false
image.addEventListener('pointerdown', event => {
  dragged = false
  if (event.pointerType === 'mouse' && event.button === 0 && stage.classList.contains('zoomed')) {
    image.setPointerCapture(event.pointerId)
  }
})
image.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || !image.hasPointerCapture(event.pointerId)) return
  dragged = true
  stage.scrollBy(-event.movementX, -event.movementY)
})
image.addEventListener('click', event => {
  if (dragged) return
  setZoom(!stage.classList.contains('zoomed'), event.offsetX / image.clientWidth, event.offsetY / image.clientHeight)
})

// Leave pinch zoom and scrolling a magnified screenshot to the browser.
let start
stage.addEventListener('touchstart', event => {
  start = rail && event.touches.length === 1 && !stage.classList.contains('zoomed') ? event.touches[0] : null
}, { passive: true })
stage.addEventListener('touchmove', event => {
  if (start && event.cancelable) event.preventDefault()
}, { passive: false })
stage.addEventListener('touchend', event => {
  if (!start) return
  const dx = event.changedTouches[0].clientX - start.clientX
  const dy = event.changedTouches[0].clientY - start.clientY
  start = null
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    event.preventDefault()
    show(current + (dx < 0 ? 1 : -1))
  }
})
