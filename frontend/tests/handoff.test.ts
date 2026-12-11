import { describe, it, expect, beforeEach } from 'vitest'
import {
  SCENARIO_HANDOFF_CODE,
  ORIGINAL_SEGMENTS,
  resetHandoffLedger,
  getHandoffOrder,
  reviewOriginalClaim,
  closeOriginalVersion,
  reclaimCorrectedVersion,
  confirmCorrectedVersion,
  vouchersOf,
} from '@/handoff/handoff'

// 路线交接单：发布来源隔离与单一确认约束
describe('路线交接单兼容约定', () => {
  beforeEach(() => {
    resetHandoffLedger()
  })

  it('播种北岭班组同号交接单：旧根原版本已受理，分站核验更正版在途', () => {
    const order = getHandoffOrder(SCENARIO_HANDOFF_CODE)
    expect(order).toBeDefined()
    expect(order?.team).toBe('北岭班组')
    expect(order?.route).toBe('北岭步道')

    const v1 = order?.versions.find((v) => v.id === 'v1')
    const v2 = order?.versions.find((v) => v.id === 'v2')
    expect(v1?.source).toBe('root')
    expect(v1?.status).toBe('已受理')
    expect(v1?.segments).toEqual(ORIGINAL_SEGMENTS)
    expect(v1?.segments.map((s) => s.name)).toEqual(['北坡', '山脊', '东谷'])

    expect(v2?.source).toBe('ranger')
    expect(v2?.status).toBe('已核验')
    expect(v2?.segments.map((s) => s.name)).toEqual(['北坡', '山脊', '东谷'])

    // 旧时点的原领用受理凭证已经存在。
    const accepts = vouchersOf(SCENARIO_HANDOFF_CODE).filter((v) => v.kind === '受理' && v.versionId === 'v1')
    expect(accepts).toHaveLength(1)
  })

  it('重做原领用只回原凭证，两处入口不能产生两份确认', () => {
    const first = reviewOriginalClaim(SCENARIO_HANDOFF_CODE, 'root')
    const second = reviewOriginalClaim(SCENARIO_HANDOFF_CODE, 'root')
    expect(first.ok).toBe(true)
    expect(second.duplicated).toBe(true)
    expect(second.voucher?.id).toBe(first.voucher?.id)

    const accepts = vouchersOf(SCENARIO_HANDOFF_CODE).filter((v) => v.kind === '受理' && v.versionId === 'v1')
    expect(accepts).toHaveLength(1)
  })

  it('来源隔离：root 入口不能确认分站 v2，ranger 入口不能结案根发布 v1', () => {
    const confirmV2FromRoot = confirmCorrectedVersion(SCENARIO_HANDOFF_CODE, 'root')
    expect(confirmV2FromRoot.ok).toBe(false)
    expect(confirmV2FromRoot.message).toContain('来源不匹配')

    const closeV1FromRanger = closeOriginalVersion(SCENARIO_HANDOFF_CODE, 'ranger')
    expect(closeV1FromRanger.ok).toBe(false)
    expect(closeV1FromRanger.message).toContain('来源不匹配')

    const reclaimV2FromRoot = reclaimCorrectedVersion(SCENARIO_HANDOFF_CODE, 'root')
    expect(reclaimV2FromRoot.ok).toBe(false)
  })

  it('旧书签窗口结案原已受理版本，重复结案不新增凭证', () => {
    const closed = closeOriginalVersion(SCENARIO_HANDOFF_CODE, 'root', '接班员（旧书签）')
    expect(closed.ok).toBe(true)
    expect(closed.order?.versions.find((v) => v.id === 'v1')?.status).toBe('已结案')
    expect(closed.voucher?.kind).toBe('结案')

    const again = closeOriginalVersion(SCENARIO_HANDOFF_CODE, 'root')
    expect(again.ok).toBe(false)
    expect(again.duplicated).toBe(true)

    const closures = vouchersOf(SCENARIO_HANDOFF_CODE).filter((v) => v.kind === '结案' && v.versionId === 'v1')
    expect(closures).toHaveLength(1)
  })

  it('分站窗口先重领再确认核验更正版，重复确认返回同一凭证', () => {
    const tooEarly = confirmCorrectedVersion(SCENARIO_HANDOFF_CODE, 'ranger')
    expect(tooEarly.ok).toBe(false)
    expect(tooEarly.message).toContain('重领')

    const reclaimed = reclaimCorrectedVersion(SCENARIO_HANDOFF_CODE, 'ranger', '接班员（分站）')
    expect(reclaimed.ok).toBe(true)
    expect(reclaimed.order?.versions.find((v) => v.id === 'v2')?.status).toBe('已重领')
    expect(reclaimed.voucher?.kind).toBe('重领')

    const confirmed = confirmCorrectedVersion(SCENARIO_HANDOFF_CODE, 'ranger', '接班员（分站）')
    expect(confirmed.ok).toBe(true)
    expect(confirmed.order?.versions.find((v) => v.id === 'v2')?.status).toBe('已确认')
    const confirmId = confirmed.voucher?.id

    const repeat = confirmCorrectedVersion(SCENARIO_HANDOFF_CODE, 'ranger')
    expect(repeat.duplicated).toBe(true)
    expect(repeat.voucher?.id).toBe(confirmId)

    const confirms = vouchersOf(SCENARIO_HANDOFF_CODE).filter((v) => v.kind === '确认' && v.versionId === 'v2')
    expect(confirms).toHaveLength(1)
  })

  it('每份凭证的材料快照只含单一来源的一个版本，不混签', () => {
    closeOriginalVersion(SCENARIO_HANDOFF_CODE, 'root')
    reclaimCorrectedVersion(SCENARIO_HANDOFF_CODE, 'ranger')
    confirmCorrectedVersion(SCENARIO_HANDOFF_CODE, 'ranger')

    const vouchers = vouchersOf(SCENARIO_HANDOFF_CODE)
    for (const voucher of vouchers) {
      expect(voucher.materials.source).toBe(voucher.source)
      expect(voucher.materials.versionId).toBe(voucher.versionId)
      expect(voucher.materials.segments.length).toBe(3)
      const order = getHandoffOrder(SCENARIO_HANDOFF_CODE)
      const version = order?.versions.find((v) => v.id === voucher.versionId)
      expect(version?.source).toBe(voucher.source)
      expect(voucher.materials.segments).toEqual(version?.segments)
    }
  })
})
