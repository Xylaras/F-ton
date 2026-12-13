# AGENTS.md — regras para todas as IAs deste repositório

Projeto de hackathon (HackSP + NOIC, tema "Apagão Solar"), 7 horas. App de SOS que funciona sem internet: o pedido pula de celular em celular (Google Nearby Connections) até um aparelho com internet, que grava no Supabase; um painel web mostra o alerta, os saltos e despacha a equipe. Quatro trilhas trabalham em paralelo, cada uma com a sua IA (4 desenvolvedores-IA, 2 humanos):

| Trilha | IA | Humano |
| --- | --- | --- |
| A — app mobile | Claude Code | Alexandre |
| B — núcleo, simulador, banco | Codex | Alexandre |
| C — painel principal | Claude Code | colega |
| D — clima espacial + simulador no painel | Codex | colega |

Você é UMA dessas quatro trilhas: a que o seu prompt inicial indicar.

## Leia antes de qualquer tarefa
1. `CONTRACT.md` — interfaces congeladas entre as trilhas.
2. `packages/mesh-core/src/types.ts` — tipos compartilhados.

## Dono de cada pasta (edite SOMENTE a pasta da sua trilha)
| Pasta | Trilha |
| --- | --- |
| `apps/mobile/` (exceto `src/core/`) | A — app Expo |
| `packages/mesh-core/`, `supabase/`, `scripts/`, `docs/` | B — núcleo, simulador, banco |
| `apps/web/` (exceto `src/core/` e as pastas da D) — inclui `package.json`, `layout.tsx`, `globals.css` | C — painel principal |
| `apps/web/src/app/api/kp/`, `apps/web/src/app/simulacao/`, `apps/web/src/components/kp/`, `apps/web/src/components/sim/`, `apps/web/src/hooks/useKp.ts`, `apps/web/src/lib/kp.ts` | D — clima espacial + simulador |
| `CONTRACT.md`, `AGENTS.md`, `CLAUDE.md`, `types.ts` | só com acordo do time |

A trilha D nunca edita `package.json`, `layout.tsx` nem `globals.css`: se precisar de algo ali, pede à C.

`apps/*/src/core/` é GERADO por `node scripts/sync-core.mjs`. Nunca edite à mão. Precisa de algo no núcleo? Peça à trilha B.

## Regras
- TypeScript estrito. Textos da interface em português do Brasil. Nomes no código podem ser em inglês.
- Não troque versões fixadas: Expo SDK 55 no mobile. Não adicione dependência nativa ao mobile sem avisar o humano (exige novo build do app).
- Nunca commite segredos. Valores ficam em `.env` / `.env.local` (ignorados pelo git). Use só a chave publicável (`sb_publishable_...`).
- Commits pequenos, com prefixo da trilha: `A: ...`, `B: ...`, `C: ...`, `D: ...`.
- Cada trilha trabalha no próprio ramo (`trilha-a` ... `trilha-d`). Quando o humano disser "integre", rode: `git pull --rebase origin main` e depois `git push origin HEAD:main`. Conflito fora da sua pasta = pare e avise.
- Rode as verificações da sua pasta antes de commitar (mobile: `npx tsc --noEmit`; web: `npm run build`; mesh-core: `npm test && npx tsc --noEmit`).
- Se um contrato parecer errado, PARE e descreva o problema ao humano em vez de contorná-lo.
- Não invente APIs de bibliotecas: confira os tipos em `node_modules` ou a documentação.
