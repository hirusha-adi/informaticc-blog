import { createServer } from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { parse } from 'yaml'
import { createStore, HttpError } from './store.js'
import { addImage, listImages, readImage, renderPreview } from './preview.js'

const ui = resolve(import.meta.dirname, '../ui')
const platform = resolve(ui, '../../platform')
const blog = resolve(platform, '../blog')
const covers = join(platform, 'public/img/covers')
function summary(post) {
  const cover = ['jpg', 'webp', 'png', 'jpeg'].map(ext => post.slug + '.' + ext)
    .find(name => existsSync(join(covers, name)))
  return { ...post, cover: cover ? '/covers/' + cover : null }
}
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif',
}

// Only the editor UI and the platform's reading styles, fonts and branding are public.
const files = new Map([
  ['/', join(ui, 'index.html')], ['/editor.css', join(ui, 'editor.css')],
  ['/preview.html', join(ui, 'preview.html')],
  ...['style.css', 'prose.css', 'img/logo.png', 'img/icon.png', 'img/hirusha.jpg']
    .map(path => ['/' + path, join(platform, 'public', path)]),
  ...['geist', 'geist-mono'].map(font => [
    '/fonts/' + font + '.woff2', join(platform, 'node_modules/@fontsource-variable', font, 'files', font + '-latin-wght-normal.woff2'),
  ]),
])

async function body(req, binary = false) {
  const limit = (binary ? 20 : 4) * 1024 * 1024
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw new HttpError(413, binary ? 'Choose an image under 20 MB.' : 'Post exceeds 4 MB.')
    chunks.push(chunk)
  }
  const buffer = Buffer.concat(chunks)
  if (binary) return buffer
  try {
    return JSON.parse(buffer.toString())
  } catch {
    throw new HttpError(400, 'Expected a JSON request.')
  }
}

function send(res, data, status = 200, type) {
  res.writeHead(status, { 'Content-Type': type ?? 'application/json; charset=utf-8' })
  res.end(type ? data : JSON.stringify(data))
}

function checkRequest(req) {
  const host = req.headers.host
  const port = req.socket.localPort
  const { origin } = req.headers
  if (![ `localhost:${port}`, `127.0.0.1:${port}` ].includes(host)
      || (origin && origin !== 'http://' + host)
      || (req.method !== 'GET' && req.headers['x-editor'] !== '1')) {
    throw new HttpError(403, 'Open the editor on localhost.')
  }
}

export async function createEditor(directory = blog) {
  const store = createStore(directory)
  const bundle = await build({
    entryPoints: [join(ui, 'app.js')], bundle: true, format: 'esm', minify: true, write: false,
  })
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    try {
      checkRequest(req)
      const { pathname, searchParams } = new URL(req.url, 'http://localhost')
      const method = req.method
      const preview = pathname === '/preview.html'
      res.setHeader('Content-Security-Policy', [
        "default-src 'none'", "base-uri 'none'", "object-src 'none'", "style-src 'self' 'unsafe-inline'", "font-src 'self'",
        preview ? "frame-ancestors 'self'; img-src 'self' https: data:; form-action 'none'" :
          "frame-ancestors 'none'; script-src 'self'; img-src 'self' blob:; connect-src 'self'; frame-src 'self'",
      ].join('; '))

      if (method === 'GET') {
        if (pathname === '/app.js') return send(res, bundle.outputFiles[0].contents, 200, types['.js'])
        const file = files.get(pathname)
        if (file) return send(res, readFileSync(file), 200, types[extname(file)])
        if (/^\/covers\/[a-z0-9-]+\.(jpe?g|webp|png)$/.test(pathname)) {
          const path = join(covers, pathname.slice('/covers/'.length))
          if (!existsSync(path)) throw new HttpError(404, 'Cover not found.')
          return send(res, readFileSync(path), 200, types[extname(path)])
        }
        const media = pathname.match(/^\/media\/([^/]+)\/([^/]+)$/)
        if (media) {
          const { id } = store.get(media[1])
          let name
          try { name = decodeURIComponent(media[2]) } catch { throw new HttpError(400, 'Invalid filename.') }
          const image = readImage(join(directory, id), name)
          return send(res, image, 200, types[extname(name).toLowerCase()])
        }
      }

      if (pathname === '/api/posts') {
        if (method === 'GET') return send(res, store.list().map(summary))
        if (method === 'POST') return send(res, summary(store.create(await body(req))), 201)
      }

      const match = pathname.match(/^\/api\/posts\/([^/]+)(?:\/(preview|images))?$/)
      if (!match) throw new HttpError(404, 'Not found.')
      const [, id, action] = match
      const post = store.get(id)
      const folder = join(directory, id)
      if (!action && method === 'GET') return send(res, summary(post))
      if (!action && method === 'PUT') {
        const saved = store.save(id, await body(req), (_, source, meta) => {
          if (meta.authors?.length) {
            const authors = parse(readFileSync(join(directory, 'authors.yml'), 'utf8'))
            for (const key of meta.authors) {
              if (!Object.hasOwn(authors, key)) throw new HttpError(400, `Unknown author "${key}". Check blog/authors.yml.`)
            }
          }
          renderPreview(folder, source, { strict: true })
        })
        return send(res, summary(saved))
      }
      if (action === 'preview' && method === 'POST') {
        const input = await body(req)
        if (typeof input?.source !== 'string') throw new HttpError(400, 'Expected Markdown source.')
        return send(res, renderPreview(folder, input.source))
      }
      if (action === 'images') {
        if (method === 'GET') return send(res, listImages(folder))
        if (method === 'POST') {
          const name = addImage(folder, searchParams.get('name'), await body(req, true))
          return send(res, { name }, 201)
        }
      }
      throw new HttpError(405, 'Method not allowed.')
    } catch (error) {
      if (error instanceof HttpError) return send(res, { error: error.message }, error.status)
      console.error(error)
      send(res, { error: 'Failed to process this request. Check the editor terminal.' }, 500)
    }
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = await createEditor()
  server.on('error', error => {
    console.error(error.code === 'EADDRINUSE' ? 'Port 3001 is already in use.' : error.message)
    process.exitCode = 1
  })
  server.listen(3001, '127.0.0.1', () => console.log('informati.cc editor at http://localhost:3001'))
}
