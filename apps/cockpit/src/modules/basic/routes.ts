import type { RouteRecordRaw } from 'vue-router'

// 基础数据模块的路由：路径与导航树一致，详情与编辑用列表路径加后缀
const routes: RouteRecordRaw[] = [
  { path: '/basic/products', component: () => import('./pages/ProductsList.vue') },
  { path: '/basic/products/:id', component: () => import('./pages/ProductDetail.vue'), meta: { crumb: '详情' } },
  { path: '/basic/materials', component: () => import('./pages/MaterialsList.vue') },
  { path: '/basic/routes', component: () => import('./pages/RoutesList.vue') },
  { path: '/basic/routes/:id', component: () => import('./pages/RouteDetail.vue'), meta: { crumb: '详情' } },
  { path: '/basic/templates', component: () => import('./pages/TemplatesList.vue') },
  { path: '/basic/templates/new', component: () => import('./pages/TemplateEdit.vue'), meta: { crumb: '新建' } },
  { path: '/basic/templates/:id', component: () => import('./pages/TemplateDetail.vue'), meta: { crumb: '详情' } },
  { path: '/basic/templates/:id/edit', component: () => import('./pages/TemplateEdit.vue'), meta: { crumb: '编辑' } },
]
export default routes
