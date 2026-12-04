import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  { path: '/pay/salary', component: () => import('./pages/SalaryList.vue') },
  { path: '/pay/salary/:code', component: () => import('./pages/SalaryDetail.vue'), meta: { crumb: '明细' } },
  { path: '/pay/performance', component: () => import('./pages/PerformanceList.vue') },
  { path: '/pay/wallet', component: () => import('./pages/WalletPage.vue') },
]
export default routes
