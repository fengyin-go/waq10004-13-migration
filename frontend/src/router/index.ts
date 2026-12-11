import { createRouter, createWebHistory } from 'vue-router'

import Overview from '@/views/Overview.vue'
import WorkbenchView from '@/views/WorkbenchView.vue'
import HandoffView from '@/views/HandoffView.vue'

// base 跟随构建：根发布为 '/'，分站发布为 '/ranger/'，
// 这样同一套路由在两种部署前缀下都能生成正确的链接。
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'overview', component: Overview },
    // 路线交接单：旧书签工作台与分站图册携单后都进入这里按原编号同号办理。
    { path: '/handoff/:code?', name: 'handoff', component: HandoffView, props: true },
    { path: '/:moduleKey', name: 'module', component: WorkbenchView, props: true },
    // 任何未知路径回到概览，避免部署前缀/文件路径差异导致白屏。
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

export default router
