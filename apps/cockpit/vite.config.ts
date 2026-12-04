import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// 本期只在本机浏览器运行，没有服务端；相对路径便于直接静态托管
export default defineConfig({
  base: './',
  plugins: [vue()],
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/three/')) return 'three'
          if (id.includes('node_modules/echarts/') || id.includes('node_modules/zrender/')) return 'echarts'
          if (id.includes('node_modules/element-plus/') || id.includes('node_modules/@element-plus/')) return 'element'
        },
      },
    },
  },
  server: { host: '127.0.0.1', port: 5188 },
  preview: { host: '127.0.0.1', port: 5189 },
})
