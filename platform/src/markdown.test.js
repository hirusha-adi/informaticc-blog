import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { load } from 'cheerio/slim'
import { formatImageLabel, parseImageLabel } from './image-layout.js'
import { renderMarkdown } from './markdown.js'

test('image layout suffixes round trip without consuming other pipes', () => {
  for (const [label, alt, width, align, formatted = label] of [
    ['A | B', 'A | B', '', 'center'],
    ['A|B|60%|right', 'A|B', '60%', 'right'],
    ['Photo|320', 'Photo', '320px', 'center'],
    ['Photo|left', 'Photo', '', 'left'],
    ['Photo|right|320px', 'Photo', '320px', 'right', 'Photo|320|right'],
    ['|52.5%|center', '', '52.5%', 'center', '|52.5%'],
    ['Photo|120%', 'Photo', '100%', 'center', 'Photo|100%'],
    ['Photo|0', 'Photo|0', '', 'center'],
    ['Photo|foo|bar', 'Photo|foo|bar', '', 'center'],
  ]) {
    const parsed = parseImageLabel(label)
    assert.deepEqual(parsed, { alt, width, align })
    assert.equal(formatImageLabel(parsed), formatted)
  }
})

test('sized images keep intrinsic dimensions, lazy loading and original gallery links', () => {
  const { html, images, imageCount } = renderMarkdown(`
![A *diagram*\\|left|60%|right](photo.png "Caption")

[![Logo|320px](https://example.org/logo.png)](https://example.org)

![Original](photo.png)
  `, {
    directory: import.meta.dirname, assetBase: '/media/post',
    readAsset: () => readFileSync(new URL('../public/img/icon.png', import.meta.url)),
  })
  const $ = load(html)
  assert.equal(imageCount, 3)
  assert.deepEqual([...images], ['photo.png'])
  const diagram = $('a.full-size > img').first()
  assert.equal(diagram.attr('alt'), 'A diagram|left')
  assert.equal(diagram.attr('title'), 'Caption')
  assert.equal(diagram.attr('data-align'), 'right')
  assert.equal(diagram.attr('style'), 'width: 60%')
  assert.equal(diagram.parent().attr('href'), '/media/post/photo.png')
  assert.equal(diagram.attr('loading'), 'lazy')
  assert.ok(diagram.attr('width') && diagram.attr('height'))
  assert.equal($('a[href="https://example.org"] img').attr('style'), 'width: 320px')
  assert.equal($('img').last().attr('style'), undefined)
  assert.equal($('img').last().attr('data-align'), 'center')
})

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
