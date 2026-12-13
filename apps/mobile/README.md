# apps/mobile — Apagão SOS (trilha A)

App Android (Expo SDK 55 + TypeScript). Cria SOS, participa da malha via Nearby Connections (P2P_CLUSTER) e, quando tem internet, grava no Supabase. Regras do repositório: `../../AGENTS.md` e `../../CONTRACT.md`.

## Onde mexer para mudar a INTERFACE
Tudo em `src/ui/` e `App.tsx`:

| Arquivo | Tela / papel |
| --- | --- |
| `App.tsx` | navegação por estado entre as 5 telas (sem Expo Router) |
| `src/ui/SetupScreen.tsx` | Configuração: papel A/B/C/Livre, modo demo, permissões, checklist |
| `src/ui/HomeScreen.tsx` | Início: status online/vizinhos/fila/Kp, botão SOS, faixas de prontidão e "SOS próximo" |
| `src/ui/TriageScreen.tsx` | Triagem: Trauma / Clínico / Preso |
| `src/ui/StatusScreen.tsx` | Status do SOS: criado → repassado → central → SAMU → resgatado |
| `src/ui/DebugScreen.tsx` | Debug: vizinhos, fila, log, Ping, "Simular sem internet", "Limpar estado" |
| `src/ui/theme.ts`, `components.tsx`, `labels.ts` | cores, botões, textos dos tipos |

A interface só LÊ o estado com `useNode()` (`src/ui/useNode.ts`) e chama métodos de `node` (`createSos`, `ping`, `setParticipating`, `setSimulateOffline`, `updateIdentity`, `clearState`, `dismissMySos`). Para mudar o visual, não é preciso tocar em mais nada.

## NÃO mexer (sem falar com a trilha A)
- `src/core/` — GERADO por `node scripts/sync-core.mjs` (núcleo da trilha B). Nunca editar à mão.
- `src/mesh/transport.ts`, `src/mesh/node.ts` — malha Nearby e execução das ações do núcleo.
- `src/services/*` — Supabase, GPS, permissões, rede, Kp.
- `package.json` / dependências nativas — nova dependência nativa exige novo build nos 3 celulares.
- `patches/` + `scripts/fix-nearby-connections.js` — conserto do build do expo-nearby-connections 1.1.1.

## Rodar
```bash
npm install
```
Crie `.env` a partir de `.env.example` (URL e chave PUBLICÁVEL do Supabase + URL do painel). Os valores entram no app na hora do build.

```bash
npx expo run:android --variant release
```
Gera e instala o APK com o código embutido (não depende do Metro). O arquivo fica em `android/app/build/outputs/apk/release/app-release.apk` e pode ser instalado em outros celulares (Drive/WhatsApp ou `adb install -r`).

Para iterar na interface mais rápido, com recarga ao salvar: `npx expo run:android` (build de desenvolvimento; mantenha o terminal aberto e o celular no cabo).

Antes de commitar: `npx tsc --noEmit`. Prefixo de commit: `A: `.
