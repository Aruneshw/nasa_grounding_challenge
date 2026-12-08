import {defineConfig} from 'vite';
export default defineConfig({build:{rollupOptions:{input:{main:'index.html',lab:'lab.html'},output:{manualChunks:{three:['three','three/addons/controls/OrbitControls.js','three/addons/loaders/GLTFLoader.js','three/addons/environments/RoomEnvironment.js'],react:['react','react-dom/client']}}}}});
