import {defineConfig} from 'vite'
export default defineConfig({
  base:'./',
  build:{
    target:'es2022',
    chunkSizeWarningLimit:2500,
    rollupOptions:{output:{manualChunks(id){
      if(id.includes('/node_modules/three/'))return 'renderer'
      if(id.includes('/node_modules/@dimforge/'))return 'physics'
    }}}
  }
})
