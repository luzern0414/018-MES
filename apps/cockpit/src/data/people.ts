/*
 * 虚拟人员：只写角色加虚拟工号，不使用真实姓名（业务逻辑确认表“演示数据中的人员写法”）。
 * 所有模块共用这一份，保证报工、绩效、工资、日志里的人对得上。
 */
export interface Person {
  code: string
  role: '计划员' | '生产主管' | '装配人员' | '物料人员' | '设备人员' | '质量人员' | '工艺人员' | '异常处理人' | '销售人员' | '售后人员' | '财务人员'
  team: string
  dept: string
}

export const PEOPLE: Person[] = [
  { code: 'P01', role: '计划员', team: '计划部', dept: '计划部' },
  { code: 'P02', role: '计划员', team: '计划部', dept: '计划部' },
  { code: 'M01', role: '生产主管', team: '生产部', dept: '生产部' },
  { code: 'A01', role: '装配人员', team: '总装一班', dept: '总装一班' },
  { code: 'A02', role: '装配人员', team: '总装一班', dept: '总装一班' },
  { code: 'A03', role: '装配人员', team: '总装一班', dept: '总装一班' },
  { code: 'A04', role: '装配人员', team: '总装二班', dept: '总装二班' },
  { code: 'A05', role: '装配人员', team: '总装二班', dept: '总装二班' },
  { code: 'A06', role: '装配人员', team: '调试班', dept: '调试班' },
  { code: 'A07', role: '装配人员', team: '调试班', dept: '调试班' },
  { code: 'A08', role: '装配人员', team: '电气班', dept: '电气班' },
  { code: 'A09', role: '装配人员', team: '电气班', dept: '电气班' },
  { code: 'A10', role: '装配人员', team: '钣金班', dept: '钣金班' },
  { code: 'A11', role: '装配人员', team: '钣金班', dept: '钣金班' },
  { code: 'W01', role: '物料人员', team: '仓储物流部', dept: '仓储物流部' },
  { code: 'W02', role: '物料人员', team: '仓储物流部', dept: '仓储物流部' },
  { code: 'E01', role: '设备人员', team: '设备部', dept: '设备部' },
  { code: 'Q01', role: '质量人员', team: '质量部', dept: '质量部' },
  { code: 'Q02', role: '质量人员', team: '质量部', dept: '质量部' },
  { code: 'T01', role: '工艺人员', team: '工艺部', dept: '工艺部' },
  { code: 'H01', role: '异常处理人', team: '生产部', dept: '生产部' },
  { code: 'S01', role: '销售人员', team: '销售部', dept: '销售部' },
  { code: 'S02', role: '销售人员', team: '销售部', dept: '销售部' },
  { code: 'R01', role: '售后人员', team: '售后部', dept: '售后部' },
  { code: 'F01', role: '财务人员', team: '财务部', dept: '财务部' },
]

export const personLabel = (code: string) => {
  const p = PEOPLE.find((x) => x.code === code)
  return p ? `${p.role} ${p.code}` : code
}
