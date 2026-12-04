import type { RouteRecordRaw } from 'vue-router'

// 库存管理模块的路由：路径与导航树一致，详情与填写页用列表路径加后缀
const routes: RouteRecordRaw[] = [
  { path: '/stock/kitting', component: () => import('./pages/KittingList.vue') },
  { path: '/stock/kitting/issue', component: () => import('./pages/KittingIssue.vue'), meta: { crumb: '领料' } },
  { path: '/stock/inbound', component: () => import('./pages/InboundList.vue') },
  { path: '/stock/inbound/:id', component: () => import('./pages/DocDetail.vue'), meta: { crumb: '详情' } },
  { path: '/stock/outbound', component: () => import('./pages/OutboundList.vue') },
  { path: '/stock/outbound/:id', component: () => import('./pages/DocDetail.vue'), meta: { crumb: '详情' } },
  { path: '/stock/balance', component: () => import('./pages/BalanceList.vue') },
  { path: '/stock/flow', component: () => import('./pages/FlowList.vue') },
]
export default routes
