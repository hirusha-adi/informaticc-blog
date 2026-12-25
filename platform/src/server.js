import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { watch } from 'chokidar'
import sirv from 'sirv'

const args = process.argv.slice(2)
const { values: { host, port, preview } } = parseArgs({
  args: args.map((arg, i) =>
    arg === '--host' && !args[i + 1]?.match(/^[^-]/) ? '--host=0.0.0.0' : arg),
  options: {
    host: { type: 'string', default: '127.0.0.1' },
    port: { type: 'string', default: process.env.PORT || '3000' },
    preview: { type: 'boolean' },
  },
})

const root = join(import.meta.dirname, '..')
const output = join(root, preview ? 'build' : '.dev')
const clients = new Set()

// Serialize builds so browsers never read a partially regenerated page.
function rebuild() {
  const result = spawnSync(process.execPath, ['src/build.js'], {
    cwd: root,
    env: { ...process.env, INFORMATICC_DEV: '1' },
    stdio: 'inherit',
  })
  if (result.error) throw result.error
  if (result.status !== 0) return false
  for (const client of clients) client.write('data: reload\n\n')
  return true
}

if (preview) {
  if (!existsSync(join(output, 'index.html'))) {
    console.error('Run npm run build before previewing the site.')
    process.exit(1)
  }
} else {
  if (!rebuild()) process.exit(1)
  let timer
  watch(['../blog', 'src', 'public', 'pages'], { cwd: root, ignoreInitial: true }).on('all', () => {
    clearTimeout(timer)
    timer = setTimeout(rebuild, 100)
  })
}

const serve = sirv(output, { dev: !preview })
const server = createServer((req, res) => {
  if (!preview && req.url === '/__reload') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
    res.write(': connected\n\n')
    clients.add(res)
    res.on('close', () => clients.delete(res))
    return
  }
  serve(req, res, () => {
    const page = join(output, '404.html')
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(existsSync(page) ? readFileSync(page) : 'Page not found')
  })
})

server.listen(Number(port), host, () => {
  const name = host === '127.0.0.1' ? 'localhost' : host.includes(':') ? `[${host}]` : host
  console.log(`informati.cc ${preview ? 'preview' : 'dev'} server at http://${name}:${server.address().port}`)
})
