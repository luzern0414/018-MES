import { computed } from 'vue'
import { useMesStore } from '../../stores/mes'
import { MENTORS, MONTHS, monthKey, monthStats, payLines, type PayStat } from './data'

/* 绩效工资的展示整理：月份取当前记录，工资、绩效、排名都从报工归属表与不良品记录算出。 */

export const MONTH_OPTIONS: string[] = MONTHS.map((m) => m.label)

export function usePayModel() {
  const mes = useMesStore()
  /** 当前所在月份：落在九到十一月之间取该月，否则取最后一个月 */
  const currentMonth = computed(() => MONTHS.find((m) => mes.today.startsWith(m.key))?.label ?? MONTHS[MONTHS.length - 1].label)
  const statsOf = (label: string) => monthStats(mes.data, monthKey(label))
  const orphans = computed(() => payLines(mes.data).orphans)
  return { mes, currentMonth, statsOf, orphans }
}

export const rateText = (s: Pick<PayStat, 'rate'>) => (s.rate === null ? '无数据' : `${s.rate.toFixed(1)}%`)

/** 师徒关系文字：师傅写明徒弟，徒弟写明师傅，其余为无 */
export function mentorText(code: string): string {
  if (MENTORS[code]) return `师傅 徒弟 ${MENTORS[code]}`
  const master = Object.entries(MENTORS).find(([, a]) => a === code)?.[0]
  return master ? `徒弟 师傅 ${master}` : '无'
}
