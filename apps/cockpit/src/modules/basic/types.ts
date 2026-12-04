import type { RouteLocationRaw } from 'vue-router'

/** 资料身份里的一个字段，值可以是链接 */
export interface Fact {
  label: string
  value: string
  to?: RouteLocationRaw
}
