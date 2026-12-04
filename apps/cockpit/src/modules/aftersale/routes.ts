import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  { path: '/aftersale/orders', component: () => import('./pages/OrdersList.vue') },
  { path: '/aftersale/orders/:id', component: () => import('./pages/OrderDetail.vue'), meta: { crumb: '详情' } },
  { path: '/aftersale/cards', component: () => import('./pages/CardsList.vue') },
  { path: '/aftersale/cards/:machineNo', component: () => import('./pages/CardDetail.vue'), meta: { crumb: '名片' } },
]
export default routes
