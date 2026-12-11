import './atlas.css'
import {
  SCENARIO_HANDOFF_CODE,
  RELEASE_SOURCE,
  buildHandoffEntryUrl,
  ensureHandoffSeed,
} from './src/handoff/handoff.ts'

// 图册与工作台共享同一份路线交接单台账（同源 localStorage）。
ensureHandoffSeed()

const button = document.querySelector('#open')
const profile = document.querySelector('#profile')
const carry = document.querySelector('#handoff-carry')
const carryLink = document.querySelector('#carry-link')
const carryText = document.querySelector('#carry-text')
const carryNote = document.querySelector('#carry-note')
const releaseBadge = document.querySelector('#atlas-release')
const codeEl = document.querySelector('#atlas-code')

if (codeEl) codeEl.textContent = SCENARIO_HANDOFF_CODE

// 同一份图册源码分别构建为旧根发布（/）与分站发布（/ranger/），
// 携单时携带各自发布来源对应的版本，避免新旧材料混在一次确认上。
const isRanger = RELEASE_SOURCE === 'ranger'
const entryVersion = isRanger ? 'v2' : 'v1'
const entrySource = RELEASE_SOURCE

if (releaseBadge) {
  releaseBadge.textContent = isRanger
    ? '分站发布 · 子路径 /ranger/'
    : '旧根发布 · 根路径 /'
  releaseBadge.dataset.release = RELEASE_SOURCE
}

if (carryLink) {
  carryLink.href = buildHandoffEntryUrl(SCENARIO_HANDOFF_CODE, entryVersion, entrySource, {
    from: 'atlas',
  })
}
if (carryText) {
  carryText.textContent = isRanger
    ? `交接单 ${SCENARIO_HANDOFF_CODE}：已显示北坡、山脊、东谷原三段剖面，现将分站核验过的新路线版本 v2 随单带回 /ranger/ 工作台，可重领更正后续办。`
    : `交接单 ${SCENARIO_HANDOFF_CODE}：已显示北坡、山脊、东谷原三段剖面，现将旧时点已受理的原版本 v1 随单带回旧书签工作台，可凭原编号核对来源并结案。`
}
if (carryNote) {
  carryNote.textContent = isRanger
    ? '兼容约定：原已受理版本仍由旧根窗口结案；分站仅重领并确认核验更正版，两边不会产生两份确认。'
    : '兼容约定：旧根发布材料与分站 /ranger/ 核验材料分开确认；本入口只办理已受理的原版本。'
}

button.addEventListener('click', async () => {
  button.disabled = true
  try {
    // 剖面渲染脚本保持独立 chunk：首屏不加载，点击后才动态导入。
    const { renderProfile } = await import('./profile.js')
    renderProfile(profile)
    if (carry) carry.hidden = false
  } catch (error) {
    profile.replaceChildren()
    const message = document.createElement('p')
    message.className = 'atlas-error'
    message.textContent = `沿线剖面脚本加载失败：${error instanceof Error ? error.message : String(error)}`
    profile.append(message)
  } finally {
    button.disabled = false
  }
})
