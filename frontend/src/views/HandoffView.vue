<template>
  <section class="ho-page" data-testid="handoff-page" :data-release="releaseSource">
    <header class="ho-head">
      <div>
        <h2>路线交接单</h2>
        <p class="ho-sub">北岭班组 · 北岭步道沿线剖面 · 切换期同号办理与实际路线来源核对</p>
      </div>
      <div class="ho-release-badge" data-testid="release-badge" :data-release="releaseSource">
        当前工作台入口：<strong>{{ releaseLabel }}</strong>
      </div>
    </header>

    <div v-if="carryBanner" class="ho-carry-banner" data-testid="carry-banner" role="status">
      <span class="ho-carry-dot" aria-hidden="true">↳</span>
      {{ carryBanner }}
    </div>

    <form class="ho-lookup" @submit.prevent="lookupByCode">
      <label class="ho-lookup-field">
        <span>按原编号核对</span>
        <input
          v-model="codeInput"
          data-testid="handoff-code-input"
          placeholder="例如 BL-LX-2026-001"
          autocomplete="off"
        />
      </label>
      <button class="btn primary" data-testid="handoff-lookup" type="submit">按原编号核对</button>
      <button class="btn ghost" data-testid="handoff-open-scenario" type="button" @click="openScenarioOrder">
        打开北岭班组同号交接单
      </button>
    </form>

    <p
      v-if="errorMessage"
      class="ho-message ho-message--error"
      data-testid="handoff-message"
      role="alert"
    >
      {{ errorMessage }}
    </p>
    <p
      v-else-if="noticeMessage"
      class="ho-message ho-message--notice"
      data-testid="handoff-message"
      role="status"
    >
      {{ noticeMessage }}
    </p>

    <article v-if="order" class="ho-sheet" data-testid="handoff-sheet" :data-code="order.code">
      <header class="ho-sheet-head">
        <div class="ho-sheet-title">
          <h3 data-testid="handoff-title">{{ order.title }}</h3>
          <dl class="ho-meta">
            <div class="ho-meta-item">
              <dt>交接单原编号</dt>
              <dd><strong class="ho-code" data-testid="handoff-code">{{ order.code }}</strong></dd>
            </div>
            <div class="ho-meta-item">
              <dt>交接班组</dt>
              <dd data-testid="handoff-team">{{ order.team }}</dd>
            </div>
            <div class="ho-meta-item">
              <dt>所属分站</dt>
              <dd>{{ order.station }}</dd>
            </div>
            <div class="ho-meta-item">
              <dt>观察路线</dt>
              <dd>{{ order.route }} · 三段剖面</dd>
            </div>
            <div class="ho-meta-item">
              <dt>开立时间</dt>
              <dd>{{ order.createdAt }}</dd>
            </div>
          </dl>
        </div>
        <button class="btn ghost ho-back" type="button" data-testid="handoff-back-overview" @click="backToOverview">
          返回运营概览
        </button>
      </header>

      <p class="ho-convention" data-testid="compatibility-convention">
        站点兼容约定：旧窗口可办理<strong>已经受理的原版本</strong>；分站可<strong>重领核验过的有效更正版</strong>后续办；
        每次确认只包含单一发布来源的一份材料，<strong>旧根发布与分站发布的材料不得混在一次确认上，两边不能重复签认</strong>。
      </p>

      <div class="ho-versions">
        <article
          v-for="version in order.versions"
          :key="version.id"
          class="ho-version"
          :class="[`ho-version--${version.source}`, { 'ho-version-focus': focusVersion === version.id }]"
          :data-testid="`handoff-version-${version.id}`"
          :data-source="version.source"
          :data-status="version.status"
        >
          <header class="ho-version-head">
            <div>
              <h4>
                <span class="ho-source-tag" :data-testid="`version-source-${version.id}`">{{ version.sourceLabel }}</span>
                {{ version.label }}
              </h4>
              <p class="ho-version-note">{{ version.note }}</p>
            </div>
            <span class="ho-status" :class="`ho-status--${version.status}`" :data-testid="`version-status-${version.id}`">
              {{ version.status }}
            </span>
          </header>

          <ol class="ho-segments" :data-testid="`segments-${version.id}`">
            <li v-for="segment in version.segments" :key="`${segment.name}-${segment.start}-${segment.finish}`">
              <span class="ho-seg-name">{{ segment.name }}</span>
              <span class="ho-seg-range">{{ segment.start }} 至 {{ segment.finish }} 米</span>
            </li>
          </ol>

          <dl class="ho-version-meta">
            <div><dt>送达时间</dt><dd>{{ version.receivedAt }}</dd></div>
            <div v-if="version.acceptedAt">
              <dt>受理</dt><dd>{{ version.acceptedAt }}（{{ version.acceptedBy }}）</dd>
            </div>
            <div v-if="version.verifiedAt">
              <dt>核验</dt><dd>{{ version.verifiedAt }}（{{ version.verifiedBy }}）</dd>
            </div>
            <div v-if="version.reclaimedAt">
              <dt>重领</dt><dd>{{ version.reclaimedAt }}（{{ version.reclaimedBy }}）</dd>
            </div>
            <div v-if="version.confirmedAt">
              <dt>确认</dt><dd>{{ version.confirmedAt }}（{{ version.confirmedBy }}）</dd>
            </div>
            <div v-if="version.closedAt">
              <dt>结案</dt><dd>{{ version.closedAt }}（{{ version.closedBy }}）</dd>
            </div>
          </dl>

          <div class="ho-actions">
            <template v-if="version.id === 'v1'">
              <button
                class="btn"
                data-testid="handoff-review-v1"
                type="button"
                :disabled="!rootEntry || busy"
                @click="onReviewV1"
              >
                核对原领用凭证
              </button>
              <button
                class="btn primary"
                data-testid="handoff-close-v1"
                type="button"
                :disabled="!rootEntry || busy || version.status === '已结案'"
                @click="onCloseV1"
              >
                {{ version.status === '已结案' ? '原受理版本已结案' : '结案原受理版本' }}
              </button>
              <span v-if="!rootEntry" class="ho-gate-hint" data-testid="gate-v1">
                原版本归旧根发布窗口办理，请实际打开
                <a :href="ROOT_WORKBENCH_URL" data-testid="old-workbench-link">旧书签工作台 {{ ROOT_WORKBENCH_URL }}</a>
              </span>
              <span v-else class="ho-gate-ok">本窗口为旧根发布入口，可办理 v1 原版本。</span>
            </template>

            <template v-else>
              <button
                class="btn"
                data-testid="handoff-reclaim-v2"
                type="button"
                :disabled="!rangerEntry || busy || version.status !== '已核验'"
                @click="onReclaimV2"
              >
                {{ version.status === '已核验' ? '重领核验更正版' : `更正版${version.status}` }}
              </button>
              <button
                class="btn primary"
                data-testid="handoff-confirm-v2"
                type="button"
                :disabled="!rangerEntry || busy || version.status !== '已重领'"
                @click="onConfirmV2"
              >
                {{ version.status === '已确认' ? '更正版已确认办理' : '确认办理更正版' }}
              </button>
              <span v-if="!rangerEntry" class="ho-gate-hint" data-testid="gate-v2">
                更正版由分站 /ranger/ 图册携单重领，请实际打开
                <a :href="RANGER_ATLAS_URL" data-testid="ranger-atlas-link">分站图册 {{ RANGER_ATLAS_URL }}</a>
              </span>
              <span v-else class="ho-gate-ok">本窗口为分站 /ranger/ 入口，可重领并确认 v2 更正版。</span>
            </template>
          </div>
        </article>
      </div>

      <section class="ho-ledger" data-testid="handoff-ledger">
        <h4>确认 / 凭证台账（同一版本同一动作只允许一份）</h4>
        <ul class="ho-voucher-list" data-testid="handoff-vouchers">
          <li
            v-for="voucher in order.vouchers"
            :key="voucher.id"
            :data-testid="`voucher-row-${voucher.kind}`"
            :data-voucher-id="voucher.id"
            :data-source="voucher.source"
          >
            <span class="ho-voucher-id">{{ voucher.id }}</span>
            <span class="ho-voucher-kind">{{ voucher.kind }}</span>
            <span class="ho-voucher-source">{{ RELEASE_SOURCE_LABEL[voucher.source] }}</span>
            <span class="ho-voucher-at">{{ voucher.at }}</span>
            <span class="ho-voucher-operator">{{ voucher.operator }}</span>
          </li>
        </ul>
        <p v-if="!order.vouchers.length" class="ho-muted">暂无凭证。</p>
        <p class="ho-ledger-count" data-testid="voucher-count">
          台账凭证共 {{ order.vouchers.length }} 份；其中受理/确认类凭证
          {{ order.vouchers.filter((voucher) => voucher.kind === '受理' || voucher.kind === '确认').length }} 份。
        </p>
      </section>

      <section class="ho-timeline" data-testid="handoff-timeline">
        <h4>交接记录时间线</h4>
        <ol class="ho-event-list">
          <li v-for="(event, index) in order.events" :key="index" :data-kind="event.kind">
            <time>{{ event.at }}</time>
            <span class="ho-event-kind">{{ event.kind }}</span>
            <span class="ho-event-text">{{ event.text }}</span>
          </li>
        </ol>
      </section>
    </article>

    <section class="ho-bookmarks" data-testid="bookmark-handoff">
      <h3>切换期链接交接：把工作台和图册的旧链接交给接班员实际打开</h3>
      <div class="ho-link-grid">
        <a class="ho-link-card" data-testid="old-bookmark-workbench" :href="ROOT_WORKBENCH_URL">
          <strong>旧书签 · 工作台</strong>
          <code>{{ ROOT_WORKBENCH_URL }}</code>
          <span>根路径旧根发布，按原编号办理已受理原版本的结案</span>
        </a>
        <a class="ho-link-card" data-testid="old-bookmark-atlas" :href="ROOT_ATLAS_URL">
          <strong>旧书签 · 路线图册</strong>
          <code>{{ ROOT_ATLAS_URL }}</code>
          <span>根路径旧图册，点击「查看沿线剖面」显示原三段</span>
        </a>
        <a class="ho-link-card" data-testid="ranger-entry-workbench" :href="RANGER_WORKBENCH_URL">
          <strong>分站入口 · 工作台</strong>
          <code>{{ RANGER_WORKBENCH_URL }}</code>
          <span>分站子路径 /ranger/ 发布，办理核验更正版</span>
        </a>
        <a class="ho-link-card" data-testid="ranger-entry-atlas" :href="RANGER_ATLAS_URL">
          <strong>分站入口 · 路线图册</strong>
          <code>{{ RANGER_ATLAS_URL }}</code>
          <span>/ranger/desk.html，剖面脚本点击后才加载，携单回工作台</span>
        </a>
      </div>
    </section>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import {
  RELEASE_SOURCE,
  RELEASE_SOURCE_LABEL,
  SCENARIO_HANDOFF_CODE,
  closeOriginalVersion,
  confirmCorrectedVersion,
  getHandoffOrder,
  listHandoffOrders,
  reclaimCorrectedVersion,
  reviewOriginalClaim,
  subscribeHandoffChange,
  type HandoffActionResult,
  type HandoffOrder,
  type ReleaseSource,
  type VersionId,
} from '@/handoff/handoff'

// 部署契约中的固定入口（同源，路径即发布边界）。
const ROOT_WORKBENCH_URL = '/'
const ROOT_ATLAS_URL = '/desk.html'
const RANGER_WORKBENCH_URL = '/ranger/'
const RANGER_ATLAS_URL = '/ranger/desk.html'

const props = defineProps<{
  /** 路由参数 /handoff/:code */
  code?: string
  /** 图册携单进入时 App 从 query 透传 */
  entryCode?: string
  entryVersion?: string
  entrySource?: string
}>()

const route = useRoute()
const router = useRouter()

// 当前这份构建的发布来源（root 构建或 ranger 构建）。
const releaseSource: ReleaseSource = RELEASE_SOURCE
const rootEntry = releaseSource === 'root'
const rangerEntry = releaseSource === 'ranger'
const releaseLabel = RELEASE_SOURCE_LABEL[releaseSource]

const queryCode = computed(
  () =>
    props.code ||
    props.entryCode ||
    (typeof route.query.handoff === 'string' ? route.query.handoff : '') ||
    (typeof route.query.code === 'string' ? route.query.code : '') ||
    SCENARIO_HANDOFF_CODE,
)
const queryVersion = computed<VersionId | null>(() => {
  const raw = props.entryVersion ?? (typeof route.query.version === 'string' ? route.query.version : '')
  return raw === 'v1' || raw === 'v2' ? raw : null
})
const querySource = computed<ReleaseSource | null>(() => {
  const raw = props.entrySource ?? (typeof route.query.source === 'string' ? route.query.source : '')
  return raw === 'root' || raw === 'ranger' ? raw : null
})
const carryFromAtlas = computed(
  () =>
    props.entryCode ||
    (typeof route.query.handoff === 'string' && (route.query.from === 'atlas' || querySource.value !== null)),
)

const codeInput = ref(queryCode.value)
const selectedCode = ref(queryCode.value)
const order = ref<HandoffOrder | null>(null)
const focusVersion = ref<VersionId | null>(queryVersion.value)
const busy = ref(false)
const errorMessage = ref('')
const noticeMessage = ref('')

const carryBanner = computed(() => {
  if (!carryFromAtlas.value) return ''
  const source = querySource.value ?? releaseSource
  const version = queryVersion.value
  const sourceText = RELEASE_SOURCE_LABEL[source]
  const versionText = version === 'v2' ? '核验更正版 v2' : version === 'v1' ? '原版本 v1' : '路线交接单'
  return `已从${sourceText}图册点击「查看沿线剖面」并携带路线交接单 ${queryCode.value}（${versionText}）回到本站工作台，可按同号继续办理。`
})

function loadOrder(code: string, focus?: VersionId | null): void {
  const requested = code.trim()
  const found = getHandoffOrder(requested) ?? listHandoffOrders()[0]
  if (!found) {
    order.value = null
    errorMessage.value = `台账中没有编号为 ${requested} 的路线交接单`
    return
  }
  selectedCode.value = found.code
  codeInput.value = found.code
  order.value = found
  if (focus !== undefined) focusVersion.value = focus
  errorMessage.value = ''
}

function lookupByCode(): void {
  noticeMessage.value = ''
  loadOrder(codeInput.value)
}

function openScenarioOrder(): void {
  noticeMessage.value = ''
  loadOrder(SCENARIO_HANDOFF_CODE, queryVersion.value)
}

function backToOverview(): void {
  void router.push('/')
}

function applyResult(result: HandoffActionResult): void {
  if (result.order) order.value = result.order
  if (result.ok) {
    noticeMessage.value = result.message
    errorMessage.value = ''
  } else {
    errorMessage.value = result.message
    noticeMessage.value = ''
  }
}

function runAction(action: () => HandoffActionResult): void {
  if (busy.value) return
  busy.value = true
  errorMessage.value = ''
  noticeMessage.value = ''
  try {
    applyResult(action())
  } finally {
    busy.value = false
  }
}

function onReviewV1(): void {
  runAction(() => reviewOriginalClaim(selectedCode.value, 'root'))
}

function onCloseV1(): void {
  runAction(() => closeOriginalVersion(selectedCode.value, 'root'))
}

function onReclaimV2(): void {
  runAction(() => reclaimCorrectedVersion(selectedCode.value, 'ranger'))
}

function onConfirmV2(): void {
  runAction(() => confirmCorrectedVersion(selectedCode.value, 'ranger'))
}

const unsubscribe = subscribeHandoffChange(() => {
  if (!order.value) return
  const fresh = getHandoffOrder(selectedCode.value)
  if (fresh) order.value = fresh
})

onMounted(() => {
  // 确保场景台账已播种（图册或工作台任一入口首次打开都会播种同一份数据）。
  loadOrder(queryCode.value, queryVersion.value)
})

onUnmounted(() => {
  unsubscribe()
})
</script>

<style scoped>
.ho-page {
  --ho-green: #175849;
  --ho-green-soft: #e6ede7;
  --ho-border: #cfdbd5;
  --ho-muted: #50665e;
  max-width: 1180px;
}
.ho-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin: 8px 0 16px;
}
.ho-head h2 {
  margin: 0 0 4px;
}
.ho-sub {
  margin: 0;
  color: var(--ho-muted);
  font-size: 13px;
}
.ho-release-badge {
  border: 1px solid var(--ho-border);
  background: #fff;
  border-radius: 999px;
  padding: 8px 14px;
  font-size: 13px;
  color: var(--ho-green);
  white-space: nowrap;
}
.ho-release-badge[data-release='ranger'] {
  background: #e8f1ff;
  border-color: #b9d2f5;
  color: #1d4e89;
}
.ho-carry-banner {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  background: #eef6ff;
  border: 1px solid #bcd6f7;
  color: #1d4e89;
  border-radius: 10px;
  padding: 12px 14px;
  font-size: 14px;
  line-height: 1.6;
  margin-bottom: 14px;
}
.ho-carry-dot {
  font-weight: 700;
}
.ho-lookup {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: flex-end;
  background: #fff;
  border: 1px solid var(--ho-border);
  border-radius: 10px;
  padding: 14px;
  margin-bottom: 12px;
}
.ho-lookup-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--ho-muted);
  flex: 1 1 260px;
}
.ho-lookup-field input {
  font: inherit;
  border: 1px solid #9eafa4;
  border-radius: 6px;
  padding: 9px 10px;
}
.ho-message {
  border-radius: 8px;
  padding: 10px 14px;
  font-size: 13px;
  line-height: 1.6;
  margin: 0 0 12px;
}
.ho-message--error {
  background: #fef3f2;
  border: 1px solid #f3c2bd;
  color: #b42318;
}
.ho-message--notice {
  background: #ecfdf3;
  border: 1px solid #aee7c4;
  color: #17633a;
}
.ho-sheet {
  background: #fff;
  border: 1px solid var(--ho-border);
  border-radius: 14px;
  padding: 22px;
  box-shadow: 0 10px 30px rgb(23 60 50 / 8%);
}
.ho-sheet-head {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  border-bottom: 2px solid var(--ho-green-soft);
  padding-bottom: 14px;
}
.ho-sheet-title h3 {
  margin: 0 0 10px;
  font-size: 22px;
  color: #192e27;
}
.ho-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 28px;
  margin: 0;
}
.ho-meta-item dt {
  font-size: 12px;
  color: var(--ho-muted);
}
.ho-meta-item dd {
  margin: 2px 0 0;
  font-size: 14px;
}
.ho-code {
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  font-size: 16px;
  color: var(--ho-green);
  letter-spacing: 0.02em;
}
.ho-back {
  align-self: flex-start;
}
.ho-convention {
  background: #f7f9f4;
  border-left: 4px solid #708c70;
  border-radius: 0 8px 8px 0;
  padding: 12px 14px;
  font-size: 13.5px;
  line-height: 1.8;
  color: #344e40;
  margin: 16px 0;
}
.ho-versions {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(380px, 1fr));
  gap: 16px;
}
.ho-version {
  border: 1px solid var(--ho-border);
  border-radius: 12px;
  padding: 16px;
  background: #fcfdfb;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ho-version--root {
  border-top: 4px solid #8a6d3b;
}
.ho-version--ranger {
  border-top: 4px solid #1d4e89;
}
.ho-version-focus {
  box-shadow: 0 0 0 3px rgb(31 111 235 / 18%);
}
.ho-version-head {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  align-items: flex-start;
}
.ho-version-head h4 {
  margin: 0;
  font-size: 15.5px;
  line-height: 1.5;
}
.ho-source-tag {
  display: inline-block;
  font-size: 11.5px;
  font-weight: 700;
  border-radius: 999px;
  padding: 2px 9px;
  margin-right: 6px;
  vertical-align: 1px;
  background: #f3e9d2;
  color: #7a5a1e;
  border: 1px solid #e2cf9f;
}
.ho-version--ranger .ho-source-tag {
  background: #e8f1ff;
  color: #1d4e89;
  border-color: #b9d2f5;
}
.ho-version-note {
  margin: 6px 0 0;
  font-size: 12.5px;
  color: var(--ho-muted);
  line-height: 1.6;
}
.ho-status {
  flex: none;
  font-size: 12.5px;
  font-weight: 700;
  border-radius: 999px;
  padding: 4px 12px;
  background: #e6ede7;
  color: #344e40;
}
.ho-status--已受理 {
  background: #fff4e0;
  color: #8a5a00;
}
.ho-status--已核验 {
  background: #e8f1ff;
  color: #1d4e89;
}
.ho-status--已重领 {
  background: #e0f2fe;
  color: #075985;
}
.ho-status--已确认 {
  background: #dcfce7;
  color: #166534;
}
.ho-status--已结案 {
  background: #eceff1;
  color: #455a64;
}
.ho-segments {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ho-segments li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  background: #fff;
  border: 1px dashed var(--ho-border);
  border-radius: 8px;
  padding: 9px 12px;
  font-size: 14px;
}
.ho-seg-name {
  font-weight: 700;
  color: #192e27;
}
.ho-seg-range {
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  color: var(--ho-green);
}
.ho-version-meta {
  margin: 0;
  display: grid;
  grid-template-columns: 1fr;
  gap: 4px;
  font-size: 12.5px;
}
.ho-version-meta dt {
  color: var(--ho-muted);
  display: inline;
}
.ho-version-meta dd {
  margin: 0 0 2px;
  color: #334155;
  line-height: 1.5;
}
.ho-actions {
  margin-top: auto;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.ho-actions .btn {
  min-height: 38px;
}
.ho-gate-hint {
  flex-basis: 100%;
  font-size: 12.5px;
  color: #8a5a00;
  line-height: 1.6;
}
.ho-gate-hint a {
  color: var(--brand, #1f6feb);
  word-break: break-all;
}
.ho-gate-ok {
  flex-basis: 100%;
  font-size: 12.5px;
  color: #17633a;
}
.ho-ledger,
.ho-timeline {
  margin-top: 20px;
  border-top: 1px solid var(--ho-border);
  padding-top: 14px;
}
.ho-ledger h4,
.ho-timeline h4 {
  margin: 0 0 10px;
  font-size: 15px;
}
.ho-voucher-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ho-voucher-list li {
  display: grid;
  grid-template-columns: minmax(220px, 1.6fr) 64px minmax(180px, 1.2fr) 140px minmax(160px, 1.2fr);
  gap: 10px;
  align-items: center;
  background: #f7f9f4;
  border: 1px solid var(--ho-border);
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 12.5px;
}
.ho-voucher-id {
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  font-weight: 700;
  color: var(--ho-green);
  word-break: break-all;
}
.ho-voucher-kind {
  font-weight: 700;
  text-align: center;
  border-radius: 999px;
  background: var(--ho-green-soft);
  padding: 2px 0;
}
.ho-voucher-source,
.ho-voucher-operator {
  color: #334155;
}
.ho-voucher-at {
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  color: var(--ho-muted);
}
.ho-ledger-count,
.ho-muted {
  font-size: 12.5px;
  color: var(--ho-muted);
  margin: 10px 0 0;
}
.ho-event-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ho-event-list li {
  display: grid;
  grid-template-columns: 132px 52px 1fr;
  gap: 10px;
  font-size: 13px;
  line-height: 1.6;
  background: #fff;
  border: 1px solid var(--ho-border);
  border-radius: 8px;
  padding: 8px 12px;
}
.ho-event-list time {
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  color: var(--ho-muted);
  font-size: 12px;
}
.ho-event-kind {
  font-weight: 700;
  color: var(--ho-green);
}
.ho-bookmarks {
  margin-top: 22px;
}
.ho-bookmarks h3 {
  font-size: 16px;
  margin: 0 0 12px;
}
.ho-link-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 12px;
}
.ho-link-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: #fff;
  border: 1px solid var(--ho-border);
  border-radius: 12px;
  padding: 14px;
  text-decoration: none;
  color: #192e27;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.ho-link-card:hover {
  border-color: #708c70;
  box-shadow: 0 8px 22px rgb(23 60 50 / 10%);
}
.ho-link-card strong {
  font-size: 14px;
}
.ho-link-card code {
  font-size: 12.5px;
  color: #1d4e89;
  word-break: break-all;
}
.ho-link-card span {
  font-size: 12.5px;
  color: var(--ho-muted);
  line-height: 1.6;
}
@media (max-width: 900px) {
  .ho-voucher-list li {
    grid-template-columns: 1fr;
  }
  .ho-event-list li {
    grid-template-columns: 1fr;
  }
}
</style>
