import type { RouteRecordRaw } from 'vue-router'

// 委外管理模块的路由：路径与导航树一致，详情页用列表路径加后缀
const routes: RouteRecordRaw[] = [
  { path: '/outsource/demand', component: () => import('./pages/DemandList.vue') },
  { path: '/outsource/orders', component: () => import('./pages/OrdersList.vue') },
  { path: '/outsource/orders/:id', component: () => import('./pages/OrderDetail.vue'), meta: { crumb: '详情' } },
  { path: '/outsource/receipts', component: () => import('./pages/ReceiptsList.vue') },
  { path: '/outsource/statements', component: () => import('./pages/StatementsList.vue') },
  { path: '/outsource/statements/:id', component: () => import('./pages/StatementDetail.vue'), meta: { crumb: '详情' } },
]
export default routes
