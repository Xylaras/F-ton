// postinstall: o expo-nearby-connections 1.1.1 publicado no npm esqueceu o
// android/fix-prefab.gradle, que o build.gradle dele aplica. Sem ele o build
// Android falha com "Could not read script ... fix-prefab.gradle".
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const target = path.join(root, 'node_modules/expo-nearby-connections/android/fix-prefab.gradle');
const source = path.join(root, 'patches/expo-nearby-connections-fix-prefab.gradle');

if (!fs.existsSync(path.dirname(target))) {
  console.log('[fix-nearby] expo-nearby-connections não instalado; nada a fazer');
} else if (fs.existsSync(target)) {
  console.log('[fix-nearby] fix-prefab.gradle já existe');
} else {
  fs.copyFileSync(source, target);
  console.log('[fix-nearby] fix-prefab.gradle copiado para expo-nearby-connections');
}
