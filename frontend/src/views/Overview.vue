<template>
  <section class="page">
    <header class="page-head">
      <div>
        <h2>运营概览</h2>
        <p class="page-desc">汇总各业务模块的关键指标，先看总量再看异常。</p>
      </div>
      <div class="page-actions">
        <button class="btn" type="button" @click="refresh">重新统计</button>
      </div>
    </header>

    <RouterLink class="handoff-entry" to="/handoff" data-testid="overview-handoff-entry">
      <div class="handoff-entry-text">
        <strong>路线交接单 · {{ SCENARIO_HANDOFF_CODE }}（{{ handoffTeam }}）</strong>
        <span>
          切换期同号办理：旧书签窗口结案已受理原版本；分站 /ranger/ 图册携单重领核验更正版，
          单一确认、不得两边重复签认。
        </span>
      </div>
      <span class="btn primary handoff-entry-btn" data-testid="overview-handoff-open">打开交接单办理</span>
    </RouterLink>

    <div class="stat-row">
      <article v-for="card in cards" :key="card.label" class="stat-card">
        <span class="stat-label">{{ card.label }}</span>
        <strong class="stat-value">{{ card.value }}</strong>
      </article>
    </div>
    <table class="data-table">
      <thead>
        <tr><th>业务模块</th><th>记录总数</th><th>待处理</th><th>异常量</th></tr>
      </thead>
      <tbody>
        <tr v-for="row in moduleRows" :key="row.name">
          <td>{{ row.name }}</td>
          <td>{{ row.created }}</td>
          <td>{{ row.pending }}</td>
          <td>{{ row.abnormal }}</td>
        </tr>
      </tbody>
    </table>
    <footer class="page-foot">
      <span>数据保存在本机浏览器里，换浏览器或清缓存会回到示例数据</span>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { loadOverview } from '@/api/local-service'
import { SCENARIO_HANDOFF_CODE, getHandoffOrder } from '@/handoff/handoff'
import type { OverviewResult } from '@/data/types'

const cards = ref<OverviewResult['cards']>([])
const moduleRows = ref<OverviewResult['modules']>([])
const handoffTeam = computed(() => getHandoffOrder(SCENARIO_HANDOFF_CODE)?.team ?? '北岭班组')

function refresh() {
  const payload = loadOverview()
  cards.value = payload.cards
  moduleRows.value = payload.modules
}

onMounted(refresh)
</script>

<style scoped>
.handoff-entry {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  background: linear-gradient(100deg, #173c32, #24574a);
  color: #f2f5f0;
  border-radius: 12px;
  padding: 16px 20px;
  margin: 6px 0 16px;
  text-decoration: none;
  border: 1px solid #2c5b4d;
}
.handoff-entry-text {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 260px;
}
.handoff-entry-text strong {
  font-size: 16px;
}
.handoff-entry-text span {
  font-size: 13px;
  line-height: 1.7;
  color: #d5e4db;
  max-width: 760px;
}
.handoff-entry-btn {
  flex: none;
  background: #dce9cc !important;
  border-color: #dce9cc !important;
  color: #163e32 !important;
  font-weight: 700;
  min-height: 40px;
  display: inline-flex;
  align-items: center;
}
.handoff-entry:hover .handoff-entry-btn {
  filter: brightness(0.96);
}
</style>
