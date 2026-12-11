#!/usr/bin/env node
/**
 * 零依赖生产静态服务器，托管 build-site.mjs 装配出的站点根。
 *
 *   npm run serve                      # 托管 frontend/dist，127.0.0.1:8000
 *   node scripts/serve-site.mjs --root deploy --port 8000
 *
 * 特性：
 * - 正确的 ESM/CSS MIME；
 * - 目录自动索引 index.html；
 * - 无扩展名的前端路由路径回退到对应 index.html（/ranger/* 回退 dist/ranger/index.html）；
 * - 带扩展名但文件不存在的请求如实返回 404（例如分站页面误请求未发布的根 /assets 资源）；
 * - 禁止路径穿越。
 */
import http from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'

function parseArgs(argv) {
  const args = { root: 'dist', port: 8000, host: '127.0.0.1' }
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--root' && argv[i + 1]) args.root = argv[++i]
    else if (argv[i] === '--port' && argv[i + 1]) args.port = Number(argv[++i])
    else if (argv[i] === '--host' && argv[i + 1]) args.host = argv[++i]
  }
  return args
}

const options = parseArgs(process.argv.slice(2))
const siteRoot = resolve(process.cwd(), options.root)

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
}

function resolveInside(rootDir, pathname) {
  const decoded = decodeURIComponent(pathname.split('?')[0] || '/')
  const target = normalize(join(rootDir, decoded))
  if (target !== rootDir && !target.startsWith(rootDir + sep())) return null
  return target
}

function sep() {
  return process.platform === 'win32' ? '\\' : '/'
}

function sendFile(res, filePath, status = 200) {
  const type = MIME[extname(filePath).toLowerCase()] ?? 'application/octet-stream'
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': extname(filePath) === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
  })
  const stream = createReadStream(filePath)
  stream.on('error', () => {
    if (!res.headersSent) res.writeHead(500)
    res.end('internal error')
  })
  stream.pipe(res)
}

const server = http.createServer(async (req, res) => {
  const started = Date.now()
  let url
  try {
    url = new URL(req.url ?? '/', `http://${req.headers.host ?? `${options.host}:${options.port}`}`)
  } catch {
    res.writeHead(400).end('bad request')
    return
  }
  const pathname = url.pathname

  try {
    let filePath = resolveInside(siteRoot, pathname)
    if (!filePath) {
      res.writeHead(403).end('forbidden')
      return
    }

    const info = await stat(filePath).catch(() => null)
    if (info && info.isDirectory()) {
      filePath = join(filePath, 'index.html')
    }

    const fileInfo = await stat(filePath).catch(() => null)
    if (fileInfo && fileInfo.isFile()) {
      sendFile(res, filePath)
      console.log(`${req.method} ${pathname} -> 200 ${filePath.replace(siteRoot, '.')} ${Date.now() - started}ms`)
      return
    }

    // 无扩展名的前端路由/目录路径：按发布边界回退到对应 index.html。
    if (!extname(pathname)) {
      const isRanger = pathname.startsWith('/ranger/') || pathname === '/ranger'
      const fallback = isRanger ? join(siteRoot, 'ranger', 'index.html') : join(siteRoot, 'index.html')
      const fallbackInfo = await stat(fallback).catch(() => null)
      if (fallbackInfo && fallbackInfo.isFile()) {
        sendFile(res, fallback)
        console.log(`${req.method} ${pathname} -> 200 (SPA fallback) ${fallback.replace(siteRoot, '.')}`)
        return
      }
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end(`404 Not Found: ${pathname}`)
    console.log(`${req.method} ${pathname} -> 404`)
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end(`500: ${error instanceof Error ? error.message : String(error)}`)
  }
})

server.listen(options.port, options.host, () => {
  console.log(`[serve-site] 站点根: ${siteRoot}`)
  console.log(`[serve-site] 旧根发布: http://${options.host}:${options.port}/`)
  console.log(`[serve-site] 分站子路径: http://${options.host}:${options.port}/ranger/`)
  console.log(`[serve-site] 图册:       http://${options.host}:${options.port}/ranger/desk.html`)
})
