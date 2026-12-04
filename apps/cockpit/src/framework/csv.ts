/** 导出为逗号分隔文件：UTF-8 带 BOM，第一行中文表头，含逗号、换行或引号的内容用双引号包裹 */
export function toCsv(columns: Array<{ label: string }>, rows: string[][]): string {
  const cell = (v: unknown) => {
    const s = String(v ?? '')
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return '\uFEFF' + [columns.map((c) => c.label), ...rows].map((line) => line.map(cell).join(',')).join('\r\n')
}

export function downloadCsv(name: string, text: string) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const pad = (n: number) => String(n).padStart(2, '0')
export const exportDate = () => {
  const d = new Date()
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
}
