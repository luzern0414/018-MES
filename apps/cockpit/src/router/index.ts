import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router'
import { ALL_PATHS } from '../nav/nav'

/*
 * 路由：核心页面在这里登记，业务模块各自在 modules/<名称>/routes.ts 里导出自己的路由，自动收集。
 * 导航里列出但还没有页面的路径指向占位页，保证任何入口都不是死角。
 * 地址用哈希路由：静态托管在任意子路径下都能打开，刷新后保持位置。
 */
const found = import.meta.glob('../modules/*/routes.ts', { eager: true }) as Record<string, { default: RouteRecordRaw[] }>
const moduleRoutes = Object.values(found).flatMap((m) => m.default)

const core: RouteRecordRaw[] = [
  { path: '/', redirect: '/home' },
  { path: '/home', component: () => import('../views/home/HomeView.vue') },
  { path: '/twin', component: () => import('../views/twin/TwinView.vue'), meta: { bleed: true } },
  { path: '/screen', component: () => import('../views/screen/ScreenView.vue'), meta: { bleed: true } },
]

const covered = new Set([...core, ...moduleRoutes].map((r) => r.path))
const placeholders: RouteRecordRaw[] = ALL_PATHS.filter((p) => !covered.has(p)).map((path) => ({ path, component: () => import('../framework/PlaceholderPage.vue') }))

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [...core, ...moduleRoutes, ...placeholders, { path: '/:pathMatch(.*)*', redirect: '/home' }],
  scrollBehavior: () => ({ top: 0 }),
})
