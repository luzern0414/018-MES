/** 报表页共用的小类型 */
export interface Col {
  key: string
  label: string
  align?: 'left' | 'center' | 'right'
  width?: number
}
export interface Metric {
  label: string
  unit?: string
  value: string | number
}
export interface LegendItem {
  label: string
  color: string
  shape?: 'bar' | 'line' | 'dash'
}
