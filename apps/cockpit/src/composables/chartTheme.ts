// ECharts 不认 color-mix，这里借画布把令牌里的任意 CSS 颜色解析成十六进制
const ctx = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D

function resolve(value: string, fallback: string) {
  ctx.fillStyle = '#000000'
  ctx.fillStyle = value || fallback
  return String(ctx.fillStyle)
}

export function palette() {
  const root = getComputedStyle(document.documentElement)
  const get = (name: string, fallback: string) => resolve(root.getPropertyValue(name).trim(), fallback)
  return {
    ink: get('--ink', '#16202b'),
    ink2: get('--ink-2', '#4a5560'),
    ink3: get('--ink-3', '#5d6872'),
    line: get('--line', '#dfe4e8'),
    action: get('--action', '#3d6c92'),
    actionEdge: get('--action-edge', '#b9cad8'),
    zone: get('--zone', '#e6edf3'),
    success: get('--success', '#2f7d57'),
    warning: get('--warning', '#a8620f'),
    danger: get('--danger', '#b23c3c'),
    idle: get('--idle', '#5f7184'),
  }
}

export const font = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif'
