// Copia packages/mesh-core/src para apps/mobile/src/core e apps/web/src/core.
// Uso (na raiz do repositório): node scripts/sync-core.mjs
// As pastas de destino são GERADAS: nunca edite arquivos lá dentro.
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const source = join(root, 'packages/mesh-core/src');
const targets = ['apps/mobile/src/core', 'apps/web/src/core'];
const header = '// GERADO por scripts/sync-core.mjs — NÃO EDITE. Fonte: packages/mesh-core/src\n';

if (!existsSync(source)) {
  console.error(`Fonte não encontrada: ${source}. Rode na raiz do repositório.`);
  process.exit(1);
}

const isTest = (name) => /\.(test|spec)\.ts$/.test(name);

function stamp(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) stamp(path);
    else if (name.endsWith('.ts')) writeFileSync(path, header + readFileSync(path, 'utf8'));
  }
}

for (const target of targets) {
  const appDir = join(root, target.split('/src/')[0]);
  if (!existsSync(appDir)) {
    console.log(`- pulei ${target} (app ainda não existe)`);
    continue;
  }
  const dest = join(root, target);
  rmSync(dest, { recursive: true, force: true });
  cpSync(source, dest, {
    recursive: true,
    filter: (src) => statSync(src).isDirectory() || (src.endsWith('.ts') && !isTest(src)),
  });
  stamp(dest);
  console.log(`✓ ${target}`);
}
