import type { RouteLocationRaw } from 'vue-router'

export type Tone = 'run' | 'idle' | 'maint' | 'fault' | 'info'

/** 列表列定义。kind 决定单元格怎么画，缺省为文字 */
export interface Column<T = any> {
  key: string
  label: string
  width?: number
  align?: 'left' | 'center' | 'right'
  /** text 文字；num 数字右对齐；tag 状态标签；progress 进度条（值 0 到 1）；steps 工序进度圈（值为 {label, percent} 数组）；link 链接 */
  kind?: 'text' | 'num' | 'tag' | 'progress' | 'steps' | 'link'
  sortable?: boolean
  /** 显示与导出用的文字，缺省取 row[key] */
  format?: (row: T) => string
  /** kind 为 tag 时，值到色调的对应，缺省灰色 */
  tones?: Record<string, Tone>
  /** kind 为 link 时的目标 */
  to?: (row: T) => RouteLocationRaw
  /** 默认不显示，可在字段配置里打开 */
  hidden?: boolean
  /** 加在文字后面的小标记，例如延期，返回空串不显示 */
  badge?: (row: T) => { text: string; tone: Tone } | null
}

export interface RowAction<T = any> {
  label: string
  to?: (row: T) => RouteLocationRaw
  run?: (row: T) => void
  show?: (row: T) => boolean
}

/** 单行筛选：只占一行，选中条件常显 */
export interface FilterDef {
  key: string
  label: string
  options: string[]
}

export interface ListConfig<T = any> {
  /** 本页唯一编号，用来保存字段配置 */
  id: string
  /** 无障碍名称与导出文件名 */
  title: string
  rows: T[]
  rowKey: string
  columns: Column<T>[]
  /** 状态列的字段名与排列顺序，用来生成带数量的状态筛选标签 */
  statusKey?: string
  statusOrder?: string[]
  searchKeys?: string[]
  searchPlaceholder?: string
  filters?: FilterDef[]
  rowActions?: RowAction<T>[]
  /** 创建入口：独立页面，放在工具栏最前，只显示图标 */
  createTo?: RouteLocationRaw
  createLabel?: string
  pageSize?: number
  emptyText?: string
  defaultSort?: { key: string; dir: 'asc' | 'desc' }
}
