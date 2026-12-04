import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  { path: '/sales/contracts', component: () => import('./pages/ContractsList.vue') },
  { path: '/sales/contracts/:id', component: () => import('./pages/ContractDetail.vue'), meta: { crumb: '详情' } },
  { path: '/sales/customers', component: () => import('./pages/CustomersList.vue') },
  { path: '/sales/customers/:id', component: () => import('./pages/CustomerDetail.vue'), meta: { crumb: '详情' } },
  { path: '/sales/follow', component: () => import('./pages/FollowList.vue') },
  { path: '/sales/follow/:id', component: () => import('./pages/FollowDetail.vue'), meta: { crumb: '进度页' } },
  { path: '/sales/invoices', component: () => import('./pages/InvoicesList.vue') },
]
export default routes
