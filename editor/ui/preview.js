const dates = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })

export function createPreview(frame, request, warn, bindImages) {
  // The frame has the blog's typography but cannot execute post scripts.
  const ready = frame.contentDocument?.querySelector('.prose') ? Promise.resolve() :
    new Promise(resolve => frame.addEventListener('load', resolve, { once: true }))
  const theme = () => { frame.contentDocument.documentElement.dataset.theme = document.documentElement.dataset.theme }
  ready.then(() => {
    theme()
    frame.contentDocument.addEventListener('click', e => {
      if (e.target.closest('a')) e.preventDefault()
    })
  })
  let timer, revision = 0, priorWarning = ''
  function warning(text) {
    if (text || (priorWarning && document.querySelector('#notice span').textContent === priorWarning)) warn(text)
    priorWarning = text
  }
  function reset() {
    revision++
    clearTimeout(timer)
    priorWarning = ''
    frame.contentWindow.scrollTo(0, 0)
    const prose = frame.contentDocument.querySelector('.prose')
    if (prose) prose.replaceChildren()
    frame.contentDocument.querySelector('body > #resize-image')?.remove()
  }

  function render(post, source, fields, error, minutes) {
    const id = ++revision
    clearTimeout(timer)
    timer = setTimeout(async () => {
      try {
        const [{ html, warnings }] = await Promise.all([
          request('/api/posts/' + post.id + '/preview', 'POST', { source }), ready,
        ])
        if (revision !== id) return
        const doc = frame.contentDocument
        const heading = doc.querySelector('.article-head')
        heading.hidden = false
        heading.querySelector('h1').textContent = fields?.title || post.title
        const date = new Date(fields?.date || post.date)
        const labels = [Number.isNaN(+date) ? 'Invalid date' : dates.format(date), minutes + ' min read']
        const tags = Array.isArray(fields?.tags) ? fields.tags : []
        const colors = ['#16a34a', '#1874cf', '#a855f7', '#d97706']
        heading.querySelector('.byline').replaceChildren(...[...labels, ...tags].map((value, i) => {
          const span = doc.createElement('span')
          span.textContent = value
          if (i >= 2) {
            span.className = 'topic'
            span.style.setProperty('--topic', colors[(i - 2) % colors.length])
          }
          return span
        }))

        const fragment = doc.createElement('template')
        fragment.innerHTML = html
        fragment.content.querySelectorAll('script,style,link,meta,base,object,embed').forEach(el => el.remove())
        fragment.content.querySelectorAll('iframe').forEach(el => el.replaceWith('Embedded video · available on the blog'))
        const prose = doc.querySelector('.prose')
        const y = frame.contentWindow.scrollY
        prose.replaceChildren(fragment.content)
        bindImages(prose, source)
        if (!prose.childElementCount) {
          const placeholder = doc.createElement('p')
          placeholder.className = 'placeholder'
          placeholder.textContent = 'Start writing to see your post here.'
          prose.append(placeholder)
        }
        frame.contentWindow.scrollTo(0, y)
        warning(error || warnings[0] || '')
      } catch (error) {
        if (revision === id) warning(error.message)
      }
    }, 240)
  }
  return { render, reset, theme }
}
