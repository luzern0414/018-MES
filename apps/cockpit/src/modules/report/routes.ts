import type { RouteRecordRaw } from 'vue-router'

// 报表分析模块的路由：路径与导航树一致
const routes: RouteRecordRaw[] = [
  { path: '/report/briefs', component: () => import('./pages/BriefsPage.vue') },
  { path: '/report/output', component: () => import('./pages/OutputPage.vue') },
  { path: '/report/defects', component: () => import('./pages/DefectsPage.vue') },
  { path: '/report/efficiency', component: () => import('./pages/EfficiencyPage.vue') },
  { path: '/report/wip', component: () => import('./pages/WipPage.vue') },
]
export default routes
