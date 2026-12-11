/**
 * 路线交接单领域层。
 *
 * 迁移背景：生态监测台生产发布从根路径（旧根发布）迁到分站子路径 /ranger/（分站发布）。
 * 同一张路线交接单（同一个原编号）在切换期存在两个在途入口：
 *   - 旧书签 -> 旧根发布（source = 'root'）：旧时点送达的原版本 v1，已经受理；
 *   - 分站图册 -> /ranger/（source = 'ranger'）：分站随后发来并核验过的更正版本 v2。
 *
 * 兼容约定：
 *   1. 旧窗口可以办理已经受理的原版本（核对原领用、结案）；
 *   2. 分站可以重领核验过的更正版并继续办理；
 *   3. 一次确认只能包含同一个发布来源的一份材料，新旧根/分站材料不得混签；
 *   4. 同一版本的同一凭证只允许产生一次确认（幂等），两处入口重做原领用也不能产生两份确认。
 *
 * 数据保存在浏览器 localStorage（同源的 / 与 /ranger/ 共享），Node 测试环境回退到内存。
 */

export type ReleaseSource = 'root' | 'ranger'
export type VersionId = 'v1' | 'v2'

export interface RouteSegment {
  name: string
  start: number
  finish: number
}

export type VersionStatus = '已受理' | '已结案' | '已核验' | '已重领' | '已确认'

export interface ConfirmationVoucher {
  /** 凭证号：同一版本同一动作只有一个，重复操作返回原凭证而不是新凭证。 */
  id: string
  code: string
  versionId: VersionId
  source: ReleaseSource
  kind: '受理' | '结案' | '重领' | '确认'
  at: string
  operator: string
  /** 本次确认所依据的材料快照：只含单一发布来源的一个版本。 */
  materials: {
    versionId: VersionId
    versionLabel: string
    source: ReleaseSource
    sourceLabel: string
    segments: RouteSegment[]
  }
}

export interface HandoffVersion {
  id: VersionId
  label: string
  source: ReleaseSource
  sourceLabel: string
  /** 该版本材料所属发布的挂载路径。 */
  mountPath: string
  segments: RouteSegment[]
  status: VersionStatus
  receivedAt: string
  note?: string
  acceptedAt?: string
  acceptedBy?: string
  verifiedAt?: string
  verifiedBy?: string
  reclaimedAt?: string
  reclaimedBy?: string
  confirmedAt?: string
  confirmedBy?: string
  closedAt?: string
  closedBy?: string
  voucherIds: string[]
}

export interface HandoffEvent {
  at: string
  text: string
  kind: '开立' | '送达' | '受理' | '核验' | '重领' | '确认' | '结案' | '提示'
}

export interface HandoffOrder {
  code: string
  title: string
  team: string
  station: string
  route: string
  createdAt: string
  versions: HandoffVersion[]
  events: HandoffEvent[]
  vouchers: ConfirmationVoucher[]
}

export interface HandoffActionResult {
  ok: boolean
  message: string
  duplicated?: boolean
  order?: HandoffOrder
  voucher?: ConfirmationVoucher
}

export const HANDOFF_STORAGE_KEY = 'eco-monitor:route-handoffs:v1'

/** 北岭班组同号交接单的原编号（场景固定编号，页面与链接均围绕它组织）。 */
export const SCENARIO_HANDOFF_CODE = 'BL-LX-2026-001'

export const RELEASE_SOURCE_LABEL: Record<ReleaseSource, string> = {
  root: '旧根发布（根路径 /）',
  ranger: '分站发布（/ranger/）',
}

/**
 * 当前构建对应的发布来源。同一套源码分别以 VITE_RELEASE_SOURCE=root / ranger
 * 构建两次；旧根构建只办理 v1 原版本，分站构建只办理 v2 更正版。
 */
export const RELEASE_SOURCE: ReleaseSource =
  typeof import.meta !== 'undefined' &&
  (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_RELEASE_SOURCE === 'ranger'
    ? 'ranger'
    : 'root'

/** 当前构建的子路径前缀，保证图册返回工作台的链接在 / 与 /ranger/ 下都正确。 */
export function siteBase(): string {
  const raw =
    typeof import.meta !== 'undefined'
      ? ((import.meta as { env?: Record<string, string | undefined> }).env?.BASE_URL as string | undefined)
      : undefined
  const base = raw && raw.length > 0 ? raw : '/'
  return base.endsWith('/') ? base : `${base}/`
}

export function sourceOfBuild(): ReleaseSource {
  return RELEASE_SOURCE
}

/** 图册剖面渲染使用的原三段（与 profile.js 保持一致）。 */
export const ORIGINAL_SEGMENTS: RouteSegment[] = [
  { name: '北坡', start: 116, finish: 238 },
  { name: '山脊', start: 238, finish: 351 },
  { name: '东谷', start: 351, finish: 127 },
]

/** 分站核验后送达的新路线版本：线位仍是北坡/山脊/东谷三段，里程经复核校正并保持衔接。 */
export const VERIFIED_SEGMENTS: RouteSegment[] = [
  { name: '北坡', start: 118, finish: 241 },
  { name: '山脊', start: 241, finish: 354 },
  { name: '东谷', start: 354, finish: 124 },
]

function voucherId(code: string, versionId: VersionId, kind: ConfirmationVoucher['kind']): string {
  return `VCH-${code}-${versionId}-${kind}`
}

function seedOrder(): HandoffOrder {
  const code = SCENARIO_HANDOFF_CODE
  const v1: HandoffVersion = {
    id: 'v1',
    label: '原路线版本（旧时点原资料）',
    source: 'root',
    sourceLabel: RELEASE_SOURCE_LABEL.root,
    mountPath: '/',
    segments: ORIGINAL_SEGMENTS.map((s) => ({ ...s })),
    status: '已受理',
    receivedAt: '2026-11-28 08:42',
    acceptedAt: '2026-11-28 09:06',
    acceptedBy: '北岭班组·旧根工作台值班受理',
    voucherIds: [voucherId(code, 'v1', '受理')],
    note: '切换前由旧书签（根路径 / 工作台与 /desk.html 图册）领用受理的原资料。',
  }
  const v2: HandoffVersion = {
    id: 'v2',
    label: '核验更正版（分站随后送达）',
    source: 'ranger',
    sourceLabel: RELEASE_SOURCE_LABEL.ranger,
    mountPath: '/ranger/',
    segments: VERIFIED_SEGMENTS.map((s) => ({ ...s })),
    status: '已核验',
    receivedAt: '2026-12-09 15:30',
    verifiedAt: '2026-12-09 15:32',
    verifiedBy: '北岭监测分站·路线核验员',
    voucherIds: [],
    note: '北岭分站对同号交接单复核后的更正路线，三段线位不变，里程已校正并核验。',
  }

  const acceptVoucher: ConfirmationVoucher = {
    id: voucherId(code, 'v1', '受理'),
    code,
    versionId: 'v1',
    source: 'root',
    kind: '受理',
    at: '2026-11-28 09:06',
    operator: v1.acceptedBy ?? '旧根工作台',
    materials: {
      versionId: 'v1',
      versionLabel: v1.label,
      source: 'root',
      sourceLabel: v1.sourceLabel,
      segments: v1.segments.map((s) => ({ ...s })),
    },
  }

  return {
    code,
    title: '北岭步道沿线剖面路线交接单',
    team: '北岭班组',
    station: '北岭监测分站',
    route: '北岭步道',
    createdAt: '2026-11-27 16:20',
    versions: [v1, v2],
    events: [
      { at: '2026-11-27 16:20', kind: '开立', text: `北岭班组开立路线交接单 ${code}：北岭步道三段观察路线，同号两个在途入口。` },
      { at: '2026-11-28 08:42', kind: '送达', text: '旧根发布（/）送达原路线资料 v1：北坡 116–238、山脊 238–351、东谷 351–127 米。' },
      { at: '2026-11-28 09:06', kind: '受理', text: `原资料经旧书签工作台受理，确认凭证 ${acceptVoucher.id}，原领用成立。` },
      { at: '2026-12-09 15:30', kind: '送达', text: '北岭监测分站经分站子路径 /ranger/ 发来同号核验更正版 v2。' },
      { at: '2026-12-09 15:32', kind: '核验', text: '分站核验通过：北坡/山脊/东谷三段线位不变，里程校正（118–241 / 241–354 / 354–124 米）。' },
    ],
    vouchers: [acceptVoucher],
  }
}

/* ---------------- 存储适配（浏览器 localStorage，Node 内存回退） ---------------- */

interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

function memoryStorage(): StorageLike {
  const map = new Map<string, string>()
  return {
    getItem: (key) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  }
}

function resolveStorage(): StorageLike | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage as unknown as StorageLike
    }
  } catch {
    /* 某些受限环境访问 localStorage 会抛异常，落到内存 */
  }
  return null
}

const storage: StorageLike = resolveStorage() ?? memoryStorage()

let memoryCache: HandoffOrder[] | null = null

function cloneOrders(orders: HandoffOrder[]): HandoffOrder[] {
  return JSON.parse(JSON.stringify(orders)) as HandoffOrder[]
}

function cloneOrder(order: HandoffOrder): HandoffOrder {
  return JSON.parse(JSON.stringify(order)) as HandoffOrder
}

function readOrders(): HandoffOrder[] {
  const raw = storage.getItem(HANDOFF_STORAGE_KEY)
  if (!raw) {
    const seeded = [seedOrder()]
    writeOrders(seeded)
    memoryCache = cloneOrders(seeded)
    return cloneOrders(seeded)
  }
  try {
    const parsed = JSON.parse(raw) as HandoffOrder[]
    if (!Array.isArray(parsed) || parsed.length === 0) throw new Error('empty')
    memoryCache = parsed
    return cloneOrders(parsed)
  } catch {
    const seeded = [seedOrder()]
    writeOrders(seeded)
    memoryCache = cloneOrders(seeded)
    return cloneOrders(seeded)
  }
}

function writeOrders(orders: HandoffOrder[]): void {
  memoryCache = cloneOrders(orders)
  storage.setItem(HANDOFF_STORAGE_KEY, JSON.stringify(orders))
}

/** 首次访问时确保场景交接单已播种（幂等）。 */
export function ensureHandoffSeed(): HandoffOrder[] {
  return readOrders()
}

export function listHandoffOrders(): HandoffOrder[] {
  return readOrders()
}

export function getHandoffOrder(code: string): HandoffOrder | undefined {
  return readOrders().find((order) => order.code === code)
}

/** 测试/演示用：清掉交接单台账并重新播种。 */
export function resetHandoffLedger(): HandoffOrder[] {
  storage.removeItem(HANDOFF_STORAGE_KEY)
  memoryCache = null
  return readOrders()
}

/** 跨标签页/页面同步：同源另一页面写入后，当前页面刷新台账。 */
export function subscribeHandoffChange(listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => undefined
  }
  const handler = (event: StorageEvent) => {
    if (event.key === HANDOFF_STORAGE_KEY) listener()
  }
  window.addEventListener('storage', handler)
  return () => window.removeEventListener('storage', handler)
}

/* ---------------- 查询与展示辅助 ---------------- */

export function findVersion(order: HandoffOrder, versionId: VersionId): HandoffVersion {
  const version = order.versions.find((item) => item.id === versionId)
  if (!version) throw new Error(`交接单 ${order.code} 没有版本 ${versionId}`)
  return version
}

export function formatSegments(segments: RouteSegment[]): string {
  return segments.map((segment) => `${segment.name}：${segment.start} 至 ${segment.finish} 米`).join('；')
}

/** 生成图册 -> 工作台的携单链接（带原编号、版本与来源，工作台据此定位同号办理）。 */
export function buildHandoffEntryUrl(
  code: string,
  versionId: VersionId,
  source: ReleaseSource,
  extra: Record<string, string> = {},
): string {
  const params = new URLSearchParams({ handoff: code, version: versionId, source, ...extra })
  return `${siteBase()}?${params.toString()}`
}

function nowText(): string {
  const date = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function appendEvent(order: HandoffOrder, kind: HandoffEvent['kind'], text: string, at = nowText()): void {
  order.events.push({ at, kind, text })
}

function makeVoucher(order: HandoffOrder, version: HandoffVersion, kind: ConfirmationVoucher['kind'], operator: string): ConfirmationVoucher {
  const voucher: ConfirmationVoucher = {
    id: voucherId(order.code, version.id, kind),
    code: order.code,
    versionId: version.id,
    source: version.source,
    kind,
    at: nowText(),
    operator,
    materials: {
      versionId: version.id,
      versionLabel: version.label,
      source: version.source,
      sourceLabel: version.sourceLabel,
      segments: version.segments.map((segment) => ({ ...segment })),
    },
  }
  order.vouchers.push(voucher)
  version.voucherIds.push(voucher.id)
  return voucher
}

function sourceMismatch(order: HandoffOrder, version: HandoffVersion, source: ReleaseSource): HandoffActionResult | null {
  if (version.source !== source) {
    return {
      ok: false,
      message:
        `来源不匹配，禁止混签：${version.label} 属于「${version.sourceLabel}」，` +
        `当前入口是「${RELEASE_SOURCE_LABEL[source]}」。请从对应发布入口办理该版本。`,
    }
  }
  return null
}

function persist(order: HandoffOrder): HandoffOrder {
  const orders = readOrders()
  const index = orders.findIndex((item) => item.code === order.code)
  if (index >= 0) orders[index] = order
  else orders.push(order)
  writeOrders(orders)
  return cloneOrder(order)
}

/* ---------------- 业务动作（全部幂等、按来源隔离） ---------------- */

/**
 * 核对原领用（旧书签窗口）。
 * 旧时点原资料已经受理，凭证已在台账中；重做原领用只回原凭证，绝不产生第二份确认。
 */
export function reviewOriginalClaim(
  code: string = SCENARIO_HANDOFF_CODE,
  source: ReleaseSource = RELEASE_SOURCE,
  operator = '接班员（旧书签窗口）',
): HandoffActionResult {
  const order = getHandoffOrder(code)
  if (!order) return { ok: false, message: `找不到编号为 ${code} 的路线交接单` }
  const version = findVersion(order, 'v1')
  const mismatch = sourceMismatch(order, version, source)
  if (mismatch) return mismatch

  const existing = order.vouchers.find((voucher) => voucher.id === voucherId(code, 'v1', '受理'))
  if (existing) {
    return {
      ok: true,
      duplicated: true,
      order: cloneOrder(order),
      voucher: cloneVoucher(existing),
      message: `原领用已于 ${existing.at} 受理，凭证 ${existing.id}；按兼容约定不重复产生确认。`,
    }
  }
  const voucher = makeVoucher(order, version, '受理', operator)
  version.status = '已受理'
  version.acceptedAt = voucher.at
  version.acceptedBy = operator
  appendEvent(order, '受理', `旧书签窗口重做原领用核对，补登受理凭证 ${voucher.id}。`)
  return { ok: true, order: persist(order), voucher: cloneVoucher(voucher), message: `原领用核对完成，凭证 ${voucher.id}` }
}

/**
 * 结案原已受理版本（旧根窗口）。
 * 仅 v1 且状态为已受理可结案；重复结案返回已有结案凭证，不新增记录。
 */
export function closeOriginalVersion(
  code: string = SCENARIO_HANDOFF_CODE,
  source: ReleaseSource = RELEASE_SOURCE,
  operator = '接班员（旧书签窗口）',
): HandoffActionResult {
  const order = getHandoffOrder(code)
  if (!order) return { ok: false, message: `找不到编号为 ${code} 的路线交接单` }
  const version = findVersion(order, 'v1')
  const mismatch = sourceMismatch(order, version, source)
  if (mismatch) return mismatch

  const closeId = voucherId(code, 'v1', '结案')
  const existingClose = order.vouchers.find((voucher) => voucher.id === closeId)
  if (existingClose || version.status === '已结案') {
    return {
      ok: false,
      duplicated: true,
      order: cloneOrder(order),
      voucher: existingClose ? cloneVoucher(existingClose) : undefined,
      message: `原已受理版本已结案（凭证 ${closeId}），同一交接单原版本不能重复结案或重复确认。`,
    }
  }
  if (version.status !== '已受理') {
    return { ok: false, order: cloneOrder(order), message: `原版本当前状态为「${version.status}」，只有已受理的原版本可以结案。` }
  }

  const voucher = makeVoucher(order, version, '结案', operator)
  version.status = '已结案'
  version.closedAt = voucher.at
  version.closedBy = operator
  appendEvent(order, '结案', `旧根发布窗口对原已受理版本执行结案，结案凭证 ${voucher.id}；原路线来源仍可凭原编号 ${code} 核对。`)
  return { ok: true, order: persist(order), voucher: cloneVoucher(voucher), message: `原已受理版本已结案，结案凭证 ${voucher.id}` }
}

/**
 * 从分站重领核验更正版（/ranger/ 窗口）。
 * v2 必须处于已核验；重领凭证每版本唯一，重复重领被拦截。
 */
export function reclaimCorrectedVersion(
  code: string = SCENARIO_HANDOFF_CODE,
  source: ReleaseSource = RELEASE_SOURCE,
  operator = '接班员（分站工作台）',
): HandoffActionResult {
  const order = getHandoffOrder(code)
  if (!order) return { ok: false, message: `找不到编号为 ${code} 的路线交接单` }
  const version = findVersion(order, 'v2')
  const mismatch = sourceMismatch(order, version, source)
  if (mismatch) return mismatch

  const claimId = voucherId(code, 'v2', '重领')
  const existingClaim = order.vouchers.find((voucher) => voucher.id === claimId)
  if (existingClaim || version.status === '已重领' || version.status === '已确认') {
    return {
      ok: false,
      duplicated: true,
      order: cloneOrder(order),
      voucher: existingClaim ? cloneVoucher(existingClaim) : undefined,
      message: `核验更正版已重领（凭证 ${claimId}），请继续确认办理；不能重复重领。`,
    }
  }
  if (version.status !== '已核验') {
    return { ok: false, order: cloneOrder(order), message: `更正版当前状态为「${version.status}」，只有分站核验过的新版本可以重领。` }
  }

  const voucher = makeVoucher(order, version, '重领', operator)
  version.status = '已重领'
  version.reclaimedAt = voucher.at
  version.reclaimedBy = operator
  appendEvent(order, '重领', `接班员从分站 /ranger/ 图册携单进入工作台，重领核验更正版 v2，重领凭证 ${voucher.id}。`)
  return { ok: true, order: persist(order), voucher: cloneVoucher(voucher), message: `已重领分站核验更正版，重领凭证 ${voucher.id}` }
}

/**
 * 确认办理核验更正版（分站窗口）。
 * 必须先重领；确认凭证每版本唯一，重复确认返回原凭证，杜绝两处产生两份确认。
 */
export function confirmCorrectedVersion(
  code: string = SCENARIO_HANDOFF_CODE,
  source: ReleaseSource = RELEASE_SOURCE,
  operator = '接班员（分站工作台）',
): HandoffActionResult {
  const order = getHandoffOrder(code)
  if (!order) return { ok: false, message: `找不到编号为 ${code} 的路线交接单` }
  const version = findVersion(order, 'v2')
  const mismatch = sourceMismatch(order, version, source)
  if (mismatch) return mismatch

  const confirmId = voucherId(code, 'v2', '确认')
  const existingConfirm = order.vouchers.find((voucher) => voucher.id === confirmId)
  if (existingConfirm || version.status === '已确认') {
    return {
      ok: true,
      duplicated: true,
      order: cloneOrder(order),
      voucher: cloneVoucher(existingConfirm ?? (order.vouchers.find((v) => v.id === confirmId) as ConfirmationVoucher)),
      message: `更正版已确认办理，确认凭证 ${confirmId}；重复提交不会产生第二份确认。`,
    }
  }
  if (version.status !== '已重领') {
    return { ok: false, order: cloneOrder(order), message: '请先「重领核验更正版」，再执行确认办理。' }
  }

  const voucher = makeVoucher(order, version, '确认', operator)
  version.status = '已确认'
  version.confirmedAt = voucher.at
  version.confirmedBy = operator
  appendEvent(order, '确认', `分站工作台确认办理核验更正版 v2，确认凭证 ${voucher.id}；本次确认材料仅含分站发布 v2，未混入旧根发布材料。`)
  return { ok: true, order: persist(order), voucher: cloneVoucher(voucher), message: `更正版已确认办理，确认凭证 ${voucher.id}` }
}

function cloneVoucher(voucher: ConfirmationVoucher): ConfirmationVoucher {
  return JSON.parse(JSON.stringify(voucher)) as ConfirmationVoucher
}

/** 台账中某交接单的全部确认凭证（供界面核对“只有一份”）。 */
export function vouchersOf(code: string): ConfirmationVoucher[] {
  return getHandoffOrder(code)?.vouchers.map(cloneVoucher) ?? []
}
