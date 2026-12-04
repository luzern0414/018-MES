/*
 * 精益生产样例：质量问题从发现、分析、跨部门整改到周会复盘，直到闭环。
 * 问题都落在已有工单、整机、工序与工位上，发现时间不早于 data/defects.ts 里对应的不良品记录；
 * 责任部门取 data/org.ts 的名称，人员只用 data/people.ts 的角色加虚拟工号；
 * 会议每周六召开，提升点数、已落地数全部由下面的提升点列表统计，页面上的数字不另外写死。
 */

export type LeanSource = '质检巡检' | '设计' | '售后反馈' | '物料'
export type LeanStage = '问题发现' | '问题分析' | '跨部门整改' | '周会复盘' | '已闭环'
export type SelfCause = '技能问题' | '责任心问题'
export type CoopKind = '设备问题' | '设计缺陷' | '物料问题'

export const LEAN_SOURCES: LeanSource[] = ['质检巡检', '设计', '售后反馈', '物料']
export const LEAN_STAGES: LeanStage[] = ['问题发现', '问题分析', '跨部门整改', '周会复盘', '已闭环']
export const COOP_KINDS: CoopKind[] = ['设备问题', '设计缺陷', '物料问题']
export const SELF_CAUSES: SelfCause[] = ['技能问题', '责任心问题']

export interface LeanCoop {
  kind: CoopKind
  /** 部门名称，取自 DEPTS */
  dept: string
  /** 各部门提交的整改方案，没提交为空 */
  plan: string
  ownerCode: string
  submittedAt: string
}

export interface LeanIssue {
  id: string
  title: string
  source: LeanSource
  workOrderId: string
  machineNo: string
  stepNo: number
  stepName: string
  stationId: string
  foundBy: string
  foundAt: string
  description: string
  stage: LeanStage
  /** 主要责任部门 */
  dept: string
  selfCauses: SelfCause[]
  selfNote: string
  avoid: string
  analyzedAt: string
  coop: LeanCoop[]
}

export interface LeanMeeting {
  id: string
  /** 每周六 */
  date: string
}

export interface LeanPoint {
  id: string
  meetingId: string
  issueId: string
  text: string
  dept: string
  ownerCode: string
  plannedAt: string
  /** 落地日期，没有落地为空 */
  landedAt: string
}

const STEP: Record<number, [string, string]> = {
  3: ['滑鞍装配', 'S1'],
  5: ['五轴转台装配', 'S2'],
  7: ['辅助系统装配', 'S3'],
  8: ['电气系统装配与接线', 'S5'],
  9: ['初调与精度调试', 'S4'],
  10: ['防护钣金与外罩装配', 'S6'],
}
const WO: Record<string, string> = { '26110001': 'JM5-2026-0001', '26110004': 'JM5-2026-0004', '26110005': 'JM5-2026-0005' }

type Seed = Omit<LeanIssue, 'machineNo' | 'stepName' | 'stationId'> & { stepNo: number }
const issue = (s: Seed): LeanIssue => ({ ...s, machineNo: WO[s.workOrderId], stepName: STEP[s.stepNo][0], stationId: STEP[s.stepNo][1] })

export const LEAN_ISSUES: LeanIssue[] = [
  issue({
    id: 'ZL0001',
    title: '几何精度调试超差',
    source: '质检巡检',
    workOrderId: '26110005',
    stepNo: 9,
    foundBy: 'Q01',
    foundAt: '2026-09-26 11:00',
    description: '空跑后几何精度复测超差，返调后复检合格',
    stage: '已闭环',
    dept: '调试班',
    selfCauses: ['技能问题'],
    selfNote: '激光干涉仪补偿参数输入顺序不熟，补偿后没有复测',
    avoid: '补偿完成后按清单复测三个方向再登记',
    analyzedAt: '2026-09-28 15:30',
    coop: [],
  }),
  issue({
    id: 'ZL0002',
    title: '几何精度调试再次超差',
    source: '质检巡检',
    workOrderId: '26110004',
    stepNo: 9,
    foundBy: 'Q02',
    foundAt: '2026-10-26 14:00',
    description: '与上一台同一工序出现同类超差，补偿前后的读数没有留存',
    stage: '周会复盘',
    dept: '调试班',
    selfCauses: ['技能问题'],
    selfNote: '补偿后没有留存干涉仪原始读数，无法与补偿前比对',
    avoid: '补偿前后读数逐项登记并留存到检验记录',
    analyzedAt: '2026-10-28 10:20',
    coop: [{ kind: '设备问题', dept: '设备部', plan: '激光干涉仪缺少定期校准记录，建立校准台账并按周期校准', ownerCode: 'E01', submittedAt: '2026-11-02 16:00' }],
  }),
  issue({
    id: 'ZL0003',
    title: '转台安装面配合间隙偏小',
    source: '设计',
    workOrderId: '26110004',
    stepNo: 5,
    foundBy: 'A02',
    foundAt: '2026-10-20 09:30',
    description: '转台与底座安装面配合间隙偏小需要修配，上一台同一工序出现过同类问题',
    stage: '周会复盘',
    dept: '工艺部',
    selfCauses: [],
    selfNote: '按图纸和作业指导装配，没有发现操作原因',
    avoid: '装配前先测量安装面间隙，超差立即报告',
    analyzedAt: '2026-10-22 14:00',
    coop: [{ kind: '设计缺陷', dept: '工艺部', plan: '复核转台安装孔位公差并修订图纸', ownerCode: 'T01', submittedAt: '2026-11-03 11:00' }],
  }),
  issue({
    id: 'ZL0004',
    title: '液压接头渗漏',
    source: '物料',
    workOrderId: '26110005',
    stepNo: 7,
    foundBy: 'A04',
    foundAt: '2026-09-24 09:00',
    description: '液压接头安装后渗漏，更换密封圈后合格',
    stage: '已闭环',
    dept: '仓储物流部',
    selfCauses: [],
    selfNote: '拧紧力矩符合要求，渗漏来自密封圈',
    avoid: '装配前目视检查密封圈',
    analyzedAt: '2026-09-26 11:00',
    coop: [{ kind: '物料问题', dept: '仓储物流部', plan: '液压接头密封圈入库复检，不合格批次退供应商 丙', ownerCode: 'W01', submittedAt: '2026-09-30 15:00' }],
  }),
  issue({
    id: 'ZL0005',
    title: '外罩钣金边缘毛刺划伤',
    source: '物料',
    workOrderId: '26110004',
    stepNo: 10,
    foundBy: 'A11',
    foundAt: '2026-10-27 10:30',
    description: '外罩钣金套件边缘有毛刺，装配时划伤安装面',
    stage: '周会复盘',
    dept: '仓储物流部',
    selfCauses: ['责任心问题'],
    selfNote: '装配前没有检查钣金边缘',
    avoid: '装配前先检查边缘并去毛刺',
    analyzedAt: '2026-10-29 16:00',
    coop: [{ kind: '物料问题', dept: '仓储物流部', plan: '外罩钣金套件到货后按批抽检边缘状态，不合格退供应商 乙', ownerCode: 'W01', submittedAt: '2026-11-03 14:00' }],
  }),
  issue({
    id: 'ZL0006',
    title: '接线端子错位',
    source: '质检巡检',
    workOrderId: '26110004',
    stepNo: 8,
    foundBy: 'Q01',
    foundAt: '2026-10-24 17:00',
    description: '巡检发现接线端子错位，已返工',
    stage: '周会复盘',
    dept: '电气班',
    selfCauses: ['技能问题', '责任心问题'],
    selfNote: '端子编号与图纸对照不熟，接线后没有自检',
    avoid: '接线后按端子表逐项自检，由第二人互检',
    analyzedAt: '2026-10-27 09:40',
    coop: [],
  }),
  issue({
    id: 'ZL0007',
    title: '横向进给偶有爬行',
    source: '售后反馈',
    workOrderId: '26110005',
    stepNo: 3,
    foundBy: 'R01',
    foundAt: '2026-10-20 10:30',
    description: '客户 甲反馈横向进给偶有爬行',
    stage: '跨部门整改',
    dept: '设备部',
    selfCauses: [],
    selfNote: '出厂前几何精度与负载试切检验均合格，需要协同分析',
    avoid: '',
    analyzedAt: '2026-10-22 16:00',
    coop: [
      { kind: '设备问题', dept: '设备部', plan: '核查导轨润滑管路与润滑周期设置', ownerCode: 'E01', submittedAt: '2026-10-30 10:00' },
      { kind: '设计缺陷', dept: '工艺部', plan: '', ownerCode: 'T01', submittedAt: '' },
    ],
  }),
  issue({
    id: 'ZL0008',
    title: '外罩接缝间隙不均',
    source: '售后反馈',
    workOrderId: '26110005',
    stepNo: 10,
    foundBy: 'R01',
    foundAt: '2026-11-04 14:20',
    description: '客户 甲反馈外罩接缝间隙不均',
    stage: '问题分析',
    dept: '钣金班',
    selfCauses: ['技能问题'],
    selfNote: '外罩装配后没有用塞尺逐段测量接缝',
    avoid: '',
    analyzedAt: '',
    coop: [],
  }),
  issue({
    id: 'ZL0009',
    title: '滑鞍结合面装配间隙超差',
    source: '设计',
    workOrderId: '26110004',
    stepNo: 3,
    foundBy: 'A03',
    foundAt: '2026-10-17 08:50',
    description: '两台整机的滑鞍装配都出现结合面间隙超差',
    stage: '跨部门整改',
    dept: '工艺部',
    selfCauses: [],
    selfNote: '按图装配，间隙超差来自结合面公差',
    avoid: '装配前测量结合面并记录',
    analyzedAt: '2026-10-19 15:00',
    coop: [{ kind: '设计缺陷', dept: '工艺部', plan: '复核滑鞍与横梁结合面公差，修订装配图', ownerCode: 'T01', submittedAt: '2026-11-05 10:30' }],
  }),
  issue({
    id: 'ZL0010',
    title: '滑鞍安装面划伤',
    source: '质检巡检',
    workOrderId: '26110001',
    stepNo: 3,
    foundBy: 'Q01',
    foundAt: '2026-11-07 15:00',
    description: '滑鞍装配后安装面划伤，已登记返工',
    stage: '问题发现',
    dept: '总装一班',
    selfCauses: [],
    selfNote: '',
    avoid: '',
    analyzedAt: '',
    coop: [],
  }),
]

export const LEAN_MEETINGS: LeanMeeting[] = [
  { id: 'JH0001', date: '2026-10-03' },
  { id: 'JH0002', date: '2026-11-07' },
]

export const LEAN_POINTS: LeanPoint[] = [
  { id: 'TS0001', meetingId: 'JH0001', issueId: 'ZL0001', text: '调试班增加激光干涉仪补偿操作培训并考核', dept: '调试班', ownerCode: 'T01', plannedAt: '2026-10-12', landedAt: '2026-10-12' },
  { id: 'TS0002', meetingId: 'JH0001', issueId: 'ZL0004', text: '液压接头密封圈入库复检', dept: '仓储物流部', ownerCode: 'W01', plannedAt: '2026-10-17', landedAt: '2026-10-14' },
  { id: 'TS0003', meetingId: 'JH0002', issueId: 'ZL0002', text: '建立激光干涉仪定期校准记录', dept: '设备部', ownerCode: 'E01', plannedAt: '2026-11-14', landedAt: '' },
  { id: 'TS0004', meetingId: 'JH0002', issueId: 'ZL0002', text: '调试作业指导书补充补偿步骤与复测要求', dept: '调试班', ownerCode: 'T01', plannedAt: '2026-11-09', landedAt: '2026-11-09' },
  { id: 'TS0005', meetingId: 'JH0002', issueId: 'ZL0003', text: '复核转台安装孔位公差并修订图纸', dept: '工艺部', ownerCode: 'T01', plannedAt: '2026-11-21', landedAt: '' },
  { id: 'TS0006', meetingId: 'JH0002', issueId: 'ZL0003', text: '转台装配前增加安装面间隙预检', dept: '总装一班', ownerCode: 'A02', plannedAt: '2026-11-09', landedAt: '2026-11-09' },
  { id: 'TS0007', meetingId: 'JH0002', issueId: 'ZL0005', text: '外罩钣金套件来料边缘抽检', dept: '仓储物流部', ownerCode: 'W01', plannedAt: '2026-11-18', landedAt: '' },
  { id: 'TS0008', meetingId: 'JH0002', issueId: 'ZL0005', text: '外罩装配前增加边缘毛刺检查', dept: '钣金班', ownerCode: 'A10', plannedAt: '2026-11-10', landedAt: '2026-11-10' },
  { id: 'TS0009', meetingId: 'JH0002', issueId: 'ZL0006', text: '接线完成后增加互检并登记', dept: '电气班', ownerCode: 'A09', plannedAt: '2026-11-25', landedAt: '' },
]

/** 闭环四段：问题发现与收集、问题分析整改、跨部门协同、会议复盘 */
export const LEAN_SEGMENTS = ['问题发现与收集', '问题分析整改', '跨部门协同', '会议复盘'] as const
export type SegmentState = '已完成' | '进行中' | '未开始'

/** 每个阶段对应的四段状态：当前阶段所在那一段进行中，之前的已完成，之后的未开始；已闭环全部完成 */
export function segmentStates(stage: LeanStage): SegmentState[] {
  const at = { 问题发现: 0, 问题分析: 1, 跨部门整改: 2, 周会复盘: 3, 已闭环: 4 }[stage]
  return LEAN_SEGMENTS.map((_, i) => (i < at ? '已完成' : i === at ? '进行中' : '未开始'))
}

/** 本次会议：不晚于今天的最近一次 */
export function currentMeeting(today: string): LeanMeeting | undefined {
  return [...LEAN_MEETINGS].filter((m) => m.date <= today).sort((a, b) => (a.date < b.date ? 1 : -1))[0]
}
export const pointsOf = (meetingId: string) => LEAN_POINTS.filter((p) => p.meetingId === meetingId)
