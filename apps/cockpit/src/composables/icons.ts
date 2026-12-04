// 图标由 Imagegen 生成并切好，放在 assets/icons/<类别> 下；缺失时返回空串，界面只显示文字
// 类别：solid 彩色实心业务图标，line 视角与工具线性图标，nav 导航与列表工具线性图标，ui 原型沿用的操作图标
const files = import.meta.glob('../assets/icons/*/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

export type IconKind = 'solid' | 'line' | 'nav' | 'ui'

export function icon(kind: IconKind, name: string): string {
  return files[`../assets/icons/${kind}/${name}.webp`] ?? ''
}
