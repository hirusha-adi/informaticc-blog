for (const nav of document.querySelectorAll('.toc nav')) {
  const sections = [...nav.querySelectorAll('a[href^="#"]')].map(link => ({
    link, heading: document.getElementById(decodeURIComponent(link.hash.slice(1))),
  })).filter(({ heading }) => heading?.matches('.reader .prose :is(h1,h2,h3,h4,h5,h6)'))
  if (!sections.length) continue

  const mobile = matchMedia('(max-width: 960px)')
  const details = nav.closest('details')
  const label = nav.closest('.toc').querySelector('.current-section')
  let active, frame, pinnedAt
  let followHash = true

  function update() {
    frame = null
    const offset = parseFloat(getComputedStyle(sections[0].heading).scrollMarginTop)
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 1
    // Several final headings may share the same scroll destination. Respect an
    // explicit jump there until the reader scrolls away from the bottom.
    if (pinnedAt != null && !atEnd && scrollY !== pinnedAt) followHash = false
    const pinned = followHash && (atEnd || pinnedAt === scrollY) && sections.find(({ heading }) => {
      if (!heading.matches(':target')) return false
      const top = heading.getBoundingClientRect().top
      return top >= offset - 1 && top < innerHeight
    })
    pinnedAt = pinned ? scrollY : null
    const next = pinned || (atEnd && scrollY > 0 ? sections.at(-1) :
      sections.findLast(({ heading }) => heading.getBoundingClientRect().top <= offset + 1)) || sections[0]
    if (active !== next) {
      active?.link.removeAttribute('aria-current')
      active = next
      active.link.setAttribute('aria-current', 'location')
      if (label) label.textContent = active.heading.textContent
    }

    // Scroll just the navigation, never the page containing it.
    if (nav.scrollHeight <= nav.clientHeight || !nav.clientHeight) return
    const item = active.link.getBoundingClientRect()
    const bounds = nav.getBoundingClientRect()
    if (item.top < bounds.top) nav.scrollTop += item.top - bounds.top - 12
    else if (item.bottom > bounds.bottom) nav.scrollTop += item.bottom - bounds.bottom + 12
  }

  function schedule() {
    frame ??= requestAnimationFrame(update)
  }
  function follow() {
    followHash = true
    pinnedAt = null
    schedule()
  }
  function setLayout() {
    if (details) details.open = !mobile.matches
    schedule()
  }

  document.addEventListener('click', event => {
    const anchor = event.target.closest('a[href^="#"]')
    if (details && mobile.matches && (anchor || !details.contains(event.target))) details.open = false
    if (anchor && !event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.shiftKey) follow()
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && mobile.matches && details?.open) {
      details.open = false
      details.querySelector('summary')?.focus({ preventScroll: true })
    }
  })
  details?.addEventListener('toggle', schedule)
  mobile.addEventListener('change', setLayout)
  for (const event of ['hashchange', 'popstate', 'pageshow']) addEventListener(event, follow)
  addEventListener('scroll', schedule, { passive: true })
  addEventListener('resize', schedule)
  document.fonts.ready.then(schedule)
  new ResizeObserver(schedule).observe(document.body)
  setLayout()
}
