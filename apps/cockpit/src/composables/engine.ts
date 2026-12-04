import { shallowRef } from 'vue'
import type { TwinEngine } from '../three/engine'

/** 三维引擎实例，由场景组件创建，标注层和工具按钮共用 */
export const engineRef = shallowRef<TwinEngine | null>(null)
