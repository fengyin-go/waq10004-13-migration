<template>
  <div class="app-shell">
    <aside class="app-side">
      <h1 class="app-title">生态监测台</h1>
      <nav class="nav-list">
        <RouterLink to="/handoff" class="nav-item nav-handoff" data-testid="nav-handoff">
          <span>路线交接单</span>
          <span class="nav-badge" data-testid="nav-handoff-badge">北岭班组 · 同号办理</span>
        </RouterLink>
        <a class="nav-item nav-atlas" :href="atlasUrl" data-testid="nav-atlas">
          <span>查阅路线图册</span>
          <span class="nav-badge">{{ releaseSource === 'ranger' ? '/ranger/desk.html' : '/desk.html' }}</span>
        </a>
        <RouterLink v-for="item in navItems" :key="item.path" :to="item.path" class="nav-item">
          {{ item.label }}
        </RouterLink>
      </nav>
      <div class="side-release" data-testid="release-tag" :data-release="releaseSource">
        <span class="side-release-label">生产发布</span>
        <strong>{{ releaseLabel }}</strong>
        <code>{{ siteBase() }}</code>
      </div>
    </aside>
    <main class="app-main">
      <header class="app-head">
        <span class="head-desc">生态监测站记录野外样方数据，沿样线核对比对植被覆盖与物种分布。</span>
      </header>
      <!-- 图册携单链接落在应用根路径的 ?handoff= 上（任意静态服务器都能打开），
           这里直接渲染交接单页面，避免依赖 SPA 深链回退。 -->
      <HandoffView
        v-if="handoffEntryCode"
        :key="`handoff-entry-${handoffEntryCode}`"
        :entry-code="handoffEntryCode"
        :entry-version="handoffEntryVersion"
        :entry-source="handoffEntrySource"
      />
      <RouterView v-else :key="$route.path" />
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import HandoffView from '@/views/HandoffView.vue'
import { RELEASE_SOURCE, RELEASE_SOURCE_LABEL, siteBase } from '@/handoff/handoff'

const route = useRoute()

const handoffEntryCode = computed(() =>
  typeof route.query.handoff === 'string' && route.query.handoff ? route.query.handoff : '',
)
const handoffEntryVersion = computed(() =>
  typeof route.query.version === 'string' ? route.query.version : '',
)
const handoffEntrySource = computed(() =>
  typeof route.query.source === 'string' ? route.query.source : '',
)

// 构建期决定：同一份源码的根发布构建标记为 root，/ranger/ 构建标记为 ranger。
const releaseSource = RELEASE_SOURCE
const releaseLabel = RELEASE_SOURCE_LABEL[releaseSource]
// 图册入口随构建前缀切换：根发布 /desk.html，分站 /ranger/desk.html。
const atlasUrl = `${siteBase()}desk.html`

const navItems = [
  { label: '运营概览', path: '/' },
  { label: '监测样地', path: '/plot' },
  { label: '植被样方', path: '/quadrat' },
  { label: '土壤剖面', path: '/soil' },
  { label: '水样记录', path: '/watersample' },
  { label: '空气质量', path: '/airquality' },
  { label: '动物观测', path: '/wildlife' },
  { label: '物候记录', path: '/phenology' },
  { label: '冠层覆盖', path: '/canopy' },
  { label: '凋落物', path: '/litter' },
  { label: '根系采样', path: '/root' },
  { label: '昆虫诱捕', path: '/insect' },
  { label: '鸟类调查', path: '/bird' },
  { label: '两栖调查', path: '/amphibian' },
  { label: '栖息地评估', path: '/habitat' },
  { label: '干扰记录', path: '/disturbance' },
  { label: '恢复样地', path: '/restoration' },
  { label: '碳储量', path: '/carbon' },
  { label: '年度汇总', path: '/summary' },
]
</script>

<style scoped>
.nav-handoff,
.nav-atlas {
  display: flex;
  flex-direction: column;
  gap: 3px;
  border: 1px solid rgb(220 233 204 / 35%);
  background: rgb(220 233 204 / 10%);
}
.nav-atlas {
  border-color: rgb(125 180 255 / 40%);
  background: rgb(31 111 235 / 14%);
}
.nav-badge {
  font-size: 11px;
  font-weight: 400;
  opacity: 0.85;
  white-space: nowrap;
}
.side-release {
  margin-top: 18px;
  padding: 10px 11px;
  border-radius: 10px;
  background: rgb(255 255 255 / 7%);
  border: 1px solid rgb(255 255 255 / 12%);
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 12px;
  color: #d5e4db;
}
.side-release .side-release-label {
  font-size: 11px;
  letter-spacing: 0.12em;
  opacity: 0.7;
}
.side-release strong {
  font-size: 12.5px;
  line-height: 1.5;
}
.side-release code {
  font-size: 11.5px;
  color: #dce9cc;
  word-break: break-all;
}
.side-release[data-release='ranger'] {
  border-color: rgb(125 180 255 / 45%);
  background: rgb(31 111 235 / 18%);
}
</style>
