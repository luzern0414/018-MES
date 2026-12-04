/* 组织与工厂：部门编码沿用“两位一级加两位二级”的写法，工厂与班组名称与 MES 样例一致 */
export interface Dept {
  code: string
  name: string
  parent: string
}

export const DEPTS: Dept[] = [
  { code: '01', name: '总经办', parent: '' },
  { code: '02', name: '生产部', parent: '' },
  { code: '02.01', name: '总装一班', parent: '02' },
  { code: '02.02', name: '总装二班', parent: '02' },
  { code: '02.03', name: '调试班', parent: '02' },
  { code: '02.04', name: '电气班', parent: '02' },
  { code: '02.05', name: '钣金班', parent: '02' },
  { code: '03', name: '计划部', parent: '' },
  { code: '04', name: '质量部', parent: '' },
  { code: '05', name: '仓储物流部', parent: '' },
  { code: '06', name: '设备部', parent: '' },
  { code: '07', name: '工艺部', parent: '' },
  { code: '08', name: '销售部', parent: '' },
  { code: '09', name: '售后部', parent: '' },
  { code: '10', name: '财务部', parent: '' },
]

export const FACTORY = { code: 'GC01', name: '五轴龙门装配车间', address: '总装一区、总装二区、调试区、电气区、钣金区' }
