#!/usr/bin/env node
/**
 * 生产发布装配脚本。
 *
 * 一次 `npm run build` 产出同一站点根下的两套发布：
 *
 *   dist/                         站点根（可用任意静态服务器直接托管）
 *     index.html                  旧根发布工作台（base=/，保留旧书签 /）
 *     desk.html                   旧根发布图册（旧书签 /desk.html）
 *     assets/                     旧根发布构建资源（根路径）
 *     ranger/                     分站子路径发布（base=/ranger/）
 *       index.html                分站工作台  -> /ranger/
 *       desk.html                 分站图册    -> /ranger/desk.html
 *       assets/                   仅分站构建所需资源，所有引用均为 /ranger/assets/...
 *
 *   deploy/ranger/                分站独立部署目录：只含该站需要的构建资源，
 *                                 可由网关把 /ranger/ 映射到该目录（或整体放进站点根的 ranger/）。
 *
 * 两套构建使用同一份源码，仅通过 VITE_BASE 与 VITE_RELEASE_SOURCE 区分发布边界，
 * 路线交接单台账按来源隔离确认，避免新旧根/分站材料混签。
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const frontendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const viteBin = resolve(frontendRoot, 'node_modules', 'vite', 'bin', 'vite.js')

/** 递归拷贝目录（用 copyFileSync 逐文件复制，兼容受限沙箱与各类 CI）。 */
function copyDirRecursive(source, target) {
  mkdirSync(target, { recursive: true })
  for (const entry of readdirSync(source, { withFileTypes: true })) {
    const sourcePath = join(source, entry.name)
    const targetPath = join(target, entry.name)
    if (entry.isDirectory()) {
      copyDirRecursive(sourcePath, targetPath)
    } else if (entry.isFile()) {
      copyFileSync(sourcePath, targetPath)
    }
  }
}

function runVite(label, env) {
  process.stdout.write(`\n[build-site] === ${label} ===\n`)
  const result = spawnSync(process.execPath, [viteBin, 'build'], {
    cwd: frontendRoot,
    env: { ...process.env, ...env },
    stdio: 'inherit',
  })
  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }
}

const distDir = resolve(frontendRoot, 'dist')
const rangerTmp = resolve(frontendRoot, 'dist-ranger')
const distRanger = resolve(distDir, 'ranger')
const stationDeploy = resolve(frontendRoot, 'deploy', 'ranger')

// 0. 清理旧产物（dist 整体重建，保证根目录只来自旧根发布构建）。
rmSync(distDir, { recursive: true, force: true })
rmSync(rangerTmp, { recursive: true, force: true })
rmSync(stationDeploy, { recursive: true, force: true })

// 1. 旧根发布：base=/，输出到 dist/，旧书签 / 与 /desk.html 继续可用。
runVite('旧根发布 root（base=/，产物 dist/）', {
  VITE_BASE: '/',
  VITE_OUT_DIR: 'dist',
  VITE_RELEASE_SOURCE: 'root',
})

// 2. 分站发布：base=/ranger/，先输出到临时目录。
runVite('分站发布 ranger（base=/ranger/，临时产物 dist-ranger/）', {
  VITE_BASE: '/ranger/',
  VITE_OUT_DIR: 'dist-ranger',
  VITE_RELEASE_SOURCE: 'ranger',
})

// 3. 装配到站点根的 /ranger/ 子路径。
copyDirRecursive(rangerTmp, distRanger)

// 4. 分站独立部署目录只放该站构建资源。
copyDirRecursive(rangerTmp, stationDeploy)

// 5. 清理临时目录。
rmSync(rangerTmp, { recursive: true, force: true })

process.stdout.write('\n[build-site] 发布装配完成：\n')
process.stdout.write('  旧根发布（旧书签）: dist/index.html  -> http://host/ \n')
process.stdout.write('                      dist/desk.html  -> http://host/desk.html\n')
process.stdout.write('  分站子路径发布:     dist/ranger/      -> http://host/ranger/ \n')
process.stdout.write('                      dist/ranger/desk.html -> http://host/ranger/desk.html\n')
process.stdout.write('  分站独立部署资源:   deploy/ranger/    （仅分站构建资源）\n')
process.stdout.write('  本地验收服务:       npm run serve  （默认托管 dist/，端口 8000）\n')
