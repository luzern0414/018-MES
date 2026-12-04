/*
 * 导航树：来自方案资料的核心功能（工单、报工、质检、库存、委外、绩效、精益、设备、售后、看板）
 * 与参照系统截图里的菜单分组。一级上图下字，二级文字列表；每个路径由对应模块注册页面。
 */
export interface NavItem {
  label: string
  path: string
}
export interface NavGroup {
  key: string
  label: string
  icon: string
  items: NavItem[]
}

export const NAV: NavGroup[] = [
  { key: 'home', label: '工作台', icon: 'home', items: [{ label: '工作台', path: '/home' }] },
  {
    key: 'twin',
    label: '数字孪生',
    icon: 'twin',
    items: [
      { label: '车间孪生', path: '/twin' },
      { label: '工厂大屏', path: '/screen' },
    ],
  },
  {
    key: 'production',
    label: '生产管理',
    icon: 'production',
    items: [
      { label: '工单', path: '/production/orders' },
      { label: '任务', path: '/production/tasks' },
      { label: '报工', path: '/production/reports' },
      { label: '用料清单', path: '/production/bom' },
      { label: '排产计划', path: '/production/schedule' },
      { label: '物料需求分析', path: '/production/mrp' },
    ],
  },
  {
    key: 'quality',
    label: '质量管理',
    icon: 'quality',
    items: [
      { label: '工序质检', path: '/quality/inspections' },
      { label: '异常处理', path: '/quality/exceptions' },
      { label: '不良品', path: '/quality/defects' },
      { label: '精益生产', path: '/quality/lean' },
      { label: '单机追溯', path: '/quality/trace' },
    ],
  },
  {
    key: 'stock',
    label: '库存管理',
    icon: 'stock',
    items: [
      { label: '物料齐套', path: '/stock/kitting' },
      { label: '入库单', path: '/stock/inbound' },
      { label: '出库单', path: '/stock/outbound' },
      { label: '库存余额', path: '/stock/balance' },
      { label: '进销存汇总', path: '/stock/flow' },
    ],
  },
  {
    key: 'outsource',
    label: '委外管理',
    icon: 'outsource',
    items: [
      { label: '委外需求', path: '/outsource/demand' },
      { label: '委外订单', path: '/outsource/orders' },
      { label: '委外收退货', path: '/outsource/receipts' },
      { label: '委外对账单', path: '/outsource/statements' },
    ],
  },
  {
    key: 'equipment',
    label: '设备管理',
    icon: 'equipment',
    items: [
      { label: '工位与设备', path: '/equipment/stations' },
      { label: '巡检维保', path: '/equipment/patrol' },
      { label: '报修工单', path: '/equipment/repairs' },
    ],
  },
  {
    key: 'sales',
    label: '销售订单',
    icon: 'customer',
    items: [
      { label: '合同订单', path: '/sales/contracts' },
      { label: '客户管理', path: '/sales/customers' },
      { label: '客户跟单', path: '/sales/follow' },
      { label: '发票管理', path: '/sales/invoices' },
    ],
  },
  {
    key: 'aftersale',
    label: '售后服务',
    icon: 'aftersale',
    items: [
      { label: '售后工单', path: '/aftersale/orders' },
      { label: '产品电子名片', path: '/aftersale/cards' },
    ],
  },
  {
    key: 'pay',
    label: '绩效工资',
    icon: 'performance',
    items: [
      { label: '工资核算', path: '/pay/salary' },
      { label: '员工绩效', path: '/pay/performance' },
      { label: '工人小账本', path: '/pay/wallet' },
    ],
  },
  {
    key: 'report',
    label: '报表分析',
    icon: 'analysis',
    items: [
      { label: '生产简报', path: '/report/briefs' },
      { label: '产量统计', path: '/report/output' },
      { label: '不良品分布', path: '/report/defects' },
      { label: '工人效率', path: '/report/efficiency' },
      { label: '在制品报表', path: '/report/wip' },
    ],
  },
  {
    key: 'basic',
    label: '基础数据',
    icon: 'basic',
    items: [
      { label: '产品', path: '/basic/products' },
      { label: '物料', path: '/basic/materials' },
      { label: '工艺路线', path: '/basic/routes' },
      { label: '检验模板', path: '/basic/templates' },
    ],
  },
  {
    key: 'system',
    label: '系统配置',
    icon: 'system',
    items: [
      { label: '部门', path: '/system/departments' },
      { label: '用户', path: '/system/users' },
      { label: '工厂', path: '/system/factories' },
      { label: '操作日志', path: '/system/logs' },
      { label: '消息中心', path: '/system/messages' },
    ],
  },
]

export const ALL_PATHS = NAV.flatMap((g) => g.items.map((i) => i.path))

/** 按当前路径找到所在的一级分组和二级项；详情页路径以所属列表路径开头 */
export function locate(path: string) {
  let best: { group: NavGroup; item: NavItem } | null = null
  for (const group of NAV) {
    for (const item of group.items) {
      if ((path === item.path || path.startsWith(item.path + '/')) && (!best || item.path.length > best.item.path.length)) best = { group, item }
    }
  }
  return best
}
