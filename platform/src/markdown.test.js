import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { load } from 'cheerio/slim'
import { renderMarkdown } from './markdown.js'

test('extracts text, preserves anchors and resolves only local assets', () => {
  const { html, excerpt, headings, text } = renderMarkdown(`
![Picture](<./Photo 1.jpg>)

The **first** paragraph.

## A (title)
## A (title)
[Jump](#a-title) [Other](https://example.org/)
  `, { assetBase: '/pictures' })
  const $ = load(html)
  assert.equal($('img').attr('src'), '/pictures/Photo%201.jpg')
  assert.equal($('a').first().attr('href'), '#a-title')
  assert.equal($('a').last().attr('href'), 'https://example.org/')
  assert.equal(excerpt, 'The first paragraph.')
  assert.match(text, /A \(title\)/)
  assert.deepEqual(headings.map(h => h.id), ['a-title', 'a-title-1'])
})

test('the viewer counts remote and repeated images while preserving explicit links', () => {
  const src = 'https://example.org/photo.jpg'
  const { html, images, imageCount } = renderMarkdown(`
![First](${src})

[![Second](${src})](https://example.org/)
  `, { directory: import.meta.dirname, assetBase: '/pictures' })
  const $ = load(html)
  assert.equal(imageCount, 2)
  assert.equal(images.size, 0)
  assert.equal($('a.full-size').attr('href'), src)
  assert.equal($('a').length, 2)
  assert.equal($('a').last().attr('href'), 'https://example.org/')
})

test('renders admonitions, collapsible details and escaped code', () => {
  const { html } = renderMarkdown(`
:::warning Note
**Important**
:::

<details>
<summary>More</summary>

~~~bash
echo "<test>"
~~~

</details>
  `)
  const $ = load(html)
  assert.equal($('.admonition-warning > strong').text(), 'Note')
  assert.equal($('.admonition-warning p strong').text(), 'Important')
  assert.equal($('details pre code').text().trim(), 'echo "<test>"')
  assert.ok($('code span').length)
})

test('both original MDX package pickers render without importing JSX', () => {
  for (const folder of ['2023-06-22-common-ubuntu-packages', '2023-06-25-arch-linux-aur-guide']) {
    const directory = fileURLToPath(new URL(`../../blog/${folder}/`, import.meta.url))
    const source = readFileSync(directory + 'index.mdx', 'utf8')
    const { html } = renderMarkdown(source, { directory, assetBase: '/pictures' })
    const $ = load(html)
    assert.doesNotMatch(html, /ManualSetup/i)
    assert.equal($('.package-picker').length, 1)
    assert.ok($('fieldset input[type=checkbox]').length > 0)
    assert.equal($('textarea').text(), $('.package-picker').attr('data-base-command'))
  }
})
