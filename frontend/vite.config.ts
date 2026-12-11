import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'

// 各页面从本地数据服务读取记录，入口位于 src/api/local-service.ts。
//
// 生产发布迁移到分站子路径 /ranger/：
// - 旧根发布构建使用 VITE_BASE=/（默认），产物在 dist/，保留 / 与 /desk.html 旧书签；
// - 分站发布构建使用 VITE_BASE=/ranger/、VITE_RELEASE_SOURCE=ranger，
//   产物由 scripts/build-site.mjs 装配到 dist/ranger/ 与 deploy/ranger/。
const base = process.env.VITE_BASE || '/'
const outDir = process.env.VITE_OUT_DIR || 'dist'

const STATIC_MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}

/**
 * 开发服务器兜底：默认 base=/ 时，/ranger/* 原本会落到 Vite 的 SPA 回退（返回根 index.html）。
 * 若已经执行过 `npm run build`（装配出 dist/ranger），这里直接托管分站生产构建，
 * 让 `npm run dev` / 基于 dev 的容器也能按 /ranger/ 子路径验收；文件不存在则放行给 Vite。
 * 仅影响 dev server，不参与生产构建。
 */
function serveRangerAssemblyInDev(): Plugin {
  const rangerDir = fileURLToPath(new URL('./dist/ranger', import.meta.url))
  return {
    name: 'eco-ranger-assembly-dev',
    configureServer(server) {
      if (base !== '/') return
      server.middlewares.use((req, res, next) => {
        try {
          const requestUrl = new URL(req.url ?? '/', 'http://localhost')
          if (requestUrl.pathname !== '/ranger' && !requestUrl.pathname.startsWith('/ranger/')) {
            next()
            return
          }
          const relative =
            requestUrl.pathname === '/ranger' || requestUrl.pathname === '/ranger/'
              ? 'index.html'
              : requestUrl.pathname.slice('/ranger/'.length)
          const filePath = normalize(join(rangerDir, relative))
          if (!filePath.startsWith(rangerDir)) {
            next()
            return
          }
          let info
          try {
            info = statSync(filePath)
          } catch {
            next()
            return
          }
          const target = info.isDirectory() ? join(filePath, 'index.html') : filePath
          if (!existsSync(target)) {
            next()
            return
          }
          res.setHeader('Content-Type', STATIC_MIME[extname(target)] ?? 'application/octet-stream')
          res.setHeader('Cache-Control', 'no-cache')
          res.end(readFileSync(target))
        } catch {
          next()
        }
      })
    },
  }
}

export default defineConfig({
  // 子路径部署时所有构建资源 URL 都带此前缀，避免请求落到未发布的根路径 /assets。
  base,
  plugins: [vue(), serveRangerAssemblyInDev()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    // 关掉自动打开页面：起服务时只打印地址，不拉起浏览器
    open: false,
    strictPort: false,
  },
  build: {
    outDir,
    rollupOptions: { input: { app: 'index.html', desk: 'desk.html' } },
    sourcemap: false,
  },
})
