import { createReadStream, realpathSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, sep } from 'node:path'
import { pipeline } from 'node:stream'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { api } from './api.mjs'

const types = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
}

function findFile(root, req) {
  try {
    let path = decodeURIComponent(req.url.split('?')[0])
    if (!path.startsWith('/') || path.includes('\\') || path.split('/').some((part) => part.startsWith('.')))
      return
    if (path === '/' || (!extname(path) && req.headers.accept?.includes('text/html'))) path = '/index.html'
    const file = realpathSync(join(root, path))
    if (file.startsWith(root + sep) && statSync(file).isFile()) return file
  } catch {
    // Missing files, bad encodings and invalid paths all return 404.
  }
}

export function labServer(dist = fileURLToPath(new URL('../dist/', import.meta.url)), middleware = api) {
  const root = realpathSync(dist)
  return createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'same-origin')
    middleware(req, res, () => {
      const file = (req.method === 'GET' || req.method === 'HEAD') && findFile(root, req)
      if (!file) {
        res.writeHead(404)
        return res.end('Not found')
      }
      res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream')
      res.setHeader('Cache-Control', 'no-cache')
      if (req.method === 'HEAD') return res.end()
      pipeline(createReadStream(file), res, () => {})
    })
  })
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const host = process.env.HOST || '0.0.0.0'
  const port = Number(process.env.PORT || 3000)
  labServer().listen(port, host, () => console.log(`Control Lab http://${host}:${port}`))
}
