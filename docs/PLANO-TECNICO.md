# PLANO-TECNICO.md — especificação por trilha

Cópia para as IAs do documento "Apagão Solar — plano técnico e divisão de tarefas". Interfaces: `CONTRACT.md`. Regras: `AGENTS.md`.

## Trilha A — App mobile (`apps/mobile`)

### Criação (todas as dependências nativas antes do 1º build)
```bash
npx create-expo-app@latest apps/mobile --template blank-typescript@sdk-55
cd apps/mobile
npx expo install expo-nearby-connections react-native-nitro-modules expo-location expo-network expo-crypto expo-keep-awake expo-dev-client @react-native-async-storage/async-storage
npm i @supabase/supabase-js react-native-url-polyfill zod@^4
npx expo prebuild --clean
npx expo run:android
```
`app.json`: `android.package` = `br.hacksp.apagaosos`; plugin `expo-nearby-connections`; `android.permissions` = ACCESS_FINE_LOCATION, ACCESS_COARSE_LOCATION, BLUETOOTH_SCAN, BLUETOOTH_ADVERTISE, BLUETOOTH_CONNECT, NEARBY_WIFI_DEVICES, VIBRATE. New Architecture ligada (padrão).

### Estrutura `apps/mobile/src`
| Arquivo | Responsabilidade |
| --- | --- |
| `config.ts` | Lê `EXPO_PUBLIC_*` |
| `services/identity.ts` | `nodeId` (8 hex, expo-crypto), nome e papel A/B/C/X no AsyncStorage |
| `services/permissions.ts` | `PermissionsAndroid.requestMultiple` + localização do sistema ligada (expo-location) |
| `services/location.ts` | Posição atual com limite de 5 s; senão a última salva (`src: 'CACHE'`); atualiza a cada 60 s em prontidão, 5 min fora dela |
| `services/connectivity.ts` | Online/offline (expo-network) + chave de debug "Simular sem internet" |
| `services/supabase.ts` | Insert em `alerts` (409/23505 = sucesso) com 3 tentativas (2 s, 5 s, 10 s); assinatura Realtime de UPDATE em `alerts` |
| `services/kp.ts` | `GET {API_BASE_URL}/api/kp` a cada 30 s quando online |
| `mesh/transport.ts` | Embrulha expo-nearby-connections: anuncia e procura ao mesmo tempo (P2P_CLUSTER) com nome `APG|<papel>|<nodeId>`; ignora outros nomes; aplica `isAllowedPeer` e `shouldInitiateConnection`; aceita/recusa convites; envia e recebe texto |
| `mesh/node.ts` | Guarda o `RouterState` (persistido no AsyncStorage), monta o `NodeContext` e executa cada `RouterAction` |
| `ui/*` | Telas abaixo, tema escuro, botões grandes, PT-BR |

### Execução das ações do núcleo (`node.ts`)
- `UPLOAD` → insert no Supabase → `uploadSucceeded` ou `uploadFailed`.
- `SEND` → `setTimeout(delayMs)` → `transport.send` (para `ALL`, todos os conectados menos `exceptPeer`).
- `NOTIFY_NEARBY_SOS` → faixa "SOS próximo — repassando" + vibração.
- `NOTIFY_ACK` → atualiza a tela de status.
- `LOG` → log da tela Debug (últimos 200).
- Quando online: todo UPDATE de status vindo do Realtime → `statusChanged`.
- `pruneExpired` ao abrir o app e a cada 10 min.

### Telas
1. Configuração: papel A/B/C/X (nome "Celular A"...), modo demo (padrão ligado), botão de permissões, checklist: localização ligada, Bluetooth e Wi-Fi ligados (confirmação manual — o Nearby não liga mais os rádios sozinho), internet.
2. Início: barra com online/offline, vizinhos conectados, fila e Kp; botão SOS grande; chave "Participar da rede"; faixa de prontidão quando `readiness`.
3. Triagem: Trauma / Clínico / Preso ou isolado + cancelar.
4. Status do SOS: Pedido criado → Repassado a N vizinhos → Central recebeu (ACK RECEBIDO) → SAMU a caminho (DESPACHADO) → Resgatado.
5. Debug: vizinhos, fila, vistos, log, "ping", "Simular sem internet", "Limpar estado".

Tela sempre acesa (expo-keep-awake); app em primeiro plano. Segundo plano fora do MVP.

### Tarefas
- A1 ambiente (Android Studio + JDK 17, guia oficial do Expo), depuração USB, criar o app e rodar no celular A.
- A2 identidade, permissões, tela de Configuração.
- A3 `transport.ts` + Debug com ping. PONTO DE DECISÃO: A e B offline trocam ping.
- A4 `node.ts` com o núcleo v1: SOS de A chega em C via B com 3 hops.
- A5 envio ao Supabase (DIRETO e MESH).
- A6 telas finais, GPS em cache.
- A7 ACK: Realtime no gateway + aviso na vítima.
- A8 prontidão pelo Kp.
- A9 APK de release (`npx expo run:android --variant release`) nos 3 celulares.

## Trilha B — Núcleo, simulador e banco (`packages/mesh-core`, `supabase`, `scripts`)

### Criação
```bash
cd packages/mesh-core
npm init -y   # "name": "@apg/mesh-core", "type": "module", "private": true
npm i zod@^4
npm i -D typescript vitest
# scripts: "test": "vitest run", "typecheck": "tsc --noEmit"
```
Restrições (roda no Hermes, no navegador e no Node): sem `fs`, `Buffer`, `crypto`, `structuredClone`; sem `Date.now()`/`Math.random()` dentro das funções (vêm do `NodeContext`); imports relativos sem extensão; só `zod` como dependência.

### Arquivos
`src/types.ts` (congelado), `src/codec.ts`, `src/topology.ts`, `src/router.ts`, `src/helpers.ts`, `src/rng.ts` (mulberry32), `src/sim.ts`, `src/index.ts` (reexporta tudo), `test/*.test.ts`, `scripts/seed-demo.mjs` (3 alertas falsos perto da Av. Paulista: 2 MESH com saltos, 1 DIRETO; usa @supabase/supabase-js com `package.json` próprio em `scripts/`).

### Testes obrigatórios
Ida e volta do codec; JSON inválido → null; matriz da topologia; SOS online → UPLOAD DIRETO; offline → SEND ALL; duplicado não gera envio; repasse soma 1 salto, tira 1 de TTL, exclui quem mandou e tem atraso entre 200 e 1000 ms; TTL 0 não repassa; ACK nunca regride; `peerConnected` reenvia a fila; `uploadSucceeded` gera ACK RECEBIDO; cenário de 3 nós num barramento em memória (A offline cria SOS → C online faz upload → `statusChanged('DESPACHADO')` em C → A recebe NOTIFY_ACK). Simulador: mesma seed = mesmo resultado; adoção 100% entrega mais rápido que 5%.

### Tarefas
- B1 estrutura + codec + topology + testes.
- B2 router + testes (com cenário de 3 nós).
- B3 helpers + index; `node scripts/sync-core.mjs` na raiz; commit "B: núcleo v1".
- B4 seed-demo.mjs.
- B5 sim + sweepAdoption + testes; sync; commit "B: núcleo v2".
- B6 revisão SOMENTE LEITURA de `apps/mobile/src/mesh` e do uso do núcleo em `apps/web`: listar violações do contrato.
- B7 tabela Markdown de `sweepAdoption` (adoção 2%, 5%, 10%, 20%; 10 rodadas) para o pitch, marcada como modelo ilustrativo.

## Trilha C — Painel principal (`apps/web`, exceto as pastas da D)

### Criação
```bash
npx create-next-app@latest apps/web --ts --tailwind --app --src-dir --eslint --use-npm --import-alias "@/*"
cd apps/web
npm i @supabase/supabase-js leaflet react-leaflet zod@^4
npm i -D @types/leaflet
```
Vercel: Root Directory = `apps/web`; variáveis `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

### Arquivos
| Arquivo | Responsabilidade |
| --- | --- |
| `src/lib/supabase.ts` | Cliente do navegador (`persistSession: false`) |
| `src/hooks/useAlerts.ts` | 200 últimos por `received_at` + INSERT/UPDATE do Realtime |
| `src/app/page.tsx` | Cabeçalho (com `<KpPanel />` da trilha D), lista à esquerda, mapa no centro, detalhe do selecionado |
| `src/components/*` | AlertList, AlertMap, AlertDetail, HopTimeline, DispatchButtons (exceto `kp/` e `sim/`, que são da D) |

### Especificação visual
- Tema escuro de central de operações (fundo slate-950, cartões slate-900). Trauma vermelho, Clínico âmbar, Preso violeta. PENDENTE pisca; DESPACHADO azul; RESGATADO verde apagado.
- Selo `MESH · 2 saltos` (ciano) ou `DIRETO` (cinza) + "chegou em 4,2 s" (`latencyMs`).
- Mapa: só CircleMarker, Circle e Polyline; `next/dynamic` com `ssr: false`; `leaflet/dist/leaflet.css`; tiles OpenStreetMap com atribuição. Vítima = círculo grande na cor do tipo; círculo de precisão `acc_m`; linha tracejada ciano pelos saltos com posição (pula nulos); bolinhas numeradas nos nós; enquadra o alerta selecionado.
- Linha do tempo: "Celular A 11:02:10 → Celular B 11:02:13 (+3,1 s) → Celular C 11:02:14 → Central 11:02:15".
- Kp: "Kp 2,3 · G0 — calmo" ou "Kp 8 · G4 — severa · SIMULADO". G1 menor, G2 moderada, G3 forte, G4 severa, G5 extrema.
- "Despachar equipe" (→ DESPACHADO) e "Marcar resgatado" gravam `status` e `status_updated_at`. "Simular tempestade (Kp 8)" / "Voltar ao real" mudam `kp_override`.
- Bipe a cada alerta novo (Web Audio, liberado por "Ativar som"); modo apresentação com fonte maior; estado vazio "Nenhuma emergência ativa". Legível a 5 m num projetor 1920×1080.
- Simulador: controles (população, adoção %, raio, gateways, seed); animação com play/pausa e barra de tempo; nós cinza (sem pacote), vermelhos (com pacote), verdes (gateway), vítima branca; "Entregue em 6 min com 9 saltos"; gráfico adoção × tempo mediano; aviso fixo "modelo simplificado — números ilustrativos".

Divisão do painel: a trilha C faz tudo, MENOS `/api/kp`, `useKp`, `lib/kp.ts`, `components/kp/*`, `/simulacao` e `components/sim/*`, que são da trilha D (ver `CONTRACT.md` §7a). As linhas de Kp e de simulador da especificação visual acima são da D.

### Tarefas da trilha C (painel principal)
- C1 (0:00–0:30) criar o app, dependências, layout escuro com navegação (Painel | Simulação), deploy na Vercel; integrar logo (a D depende disso).
- C2 (0:30–1:10) cliente Supabase + useAlerts + lista (linha inserida no Table Editor aparece sem recarregar).
- C3 (1:10–2:00) mapa (usar o seed-demo da B).
- C4 (2:00–2:40) detalhe, linha do tempo de saltos, botões de despacho.
- C5 (2:40–3:00) colocar `<KpPanel />` da D no cabeçalho.
- C6 (3:00–4:00) polimento: bipe, modo apresentação, legenda, estados vazios, 1920×1080.
- C7 (4:00–4:30) revisão visual do painel inteiro junto com a D; teste no projetor.

## Trilha D — Clima espacial e simulador (pastas da D dentro de `apps/web`)

Começa depois que a C1 estiver em `main` (~0:30). Não instala dependências e não edita `package.json`, `layout.tsx` nem `globals.css`.

### Arquivos
| Arquivo | Responsabilidade |
| --- | --- |
| `src/lib/kp.ts` | `parseNoaaKp(json): { kp, observedAt } | null` — último item da lista `{ time_tag, Kp, ... }`, `time_tag + 'Z'` |
| `src/app/api/kp/route.ts` | `CONTRACT.md` §4: NOAA com `fetch(..., { next: { revalidate: 300 } })`, override de `system_state` lido a cada requisição, último valor bom em memória, fallback; usa `gScaleFromKp` de `src/core` |
| `src/hooks/useKp.ts` | `/api/kp` a cada 30 s + Realtime de `system_state` (atualiza na hora quando o override muda) |
| `src/components/kp/KpPanel.tsx` | "Kp 2,3 · G0 — calmo" / "Kp 8 · G4 — severa · SIMULADO", faixa de prontidão quando `readiness`, botões "Simular tempestade (Kp 8)" e "Voltar ao real" (update de `kp_override` e `updated_at`) |
| `src/app/simulacao/page.tsx` | Página do simulador |
| `src/components/sim/*` | `SimControls`, `SimMap` (Leaflet com `next/dynamic` e `ssr: false`, só CircleMarker e Polyline), `AdoptionChart` (SVG puro), `SimResultCard` |

### Simulador
Usa `runSimulation` e `sweepAdoption` de `src/core` (núcleo v2, ~2:50). Antes disso, monte a interface com um `SimResult` falso de 3 quadros. Controles: população, adoção %, raio, gateways, seed. Animação com play/pausa e barra de tempo (`requestAnimationFrame`, 1 quadro a cada ~80 ms). Nós cinza (sem pacote), vermelhos (com pacote), verdes (gateway), vítima branca; linha do caminho quando entregue. Cartão "Entregue em X min com Y saltos" ou "Não entregue em 30 min". Gráfico adoção (2, 5, 10, 20%) × tempo mediano e % entregue. Botão "Cenário do pitch" (seed fixa, adoção 10%). Aviso fixo "modelo simplificado — números ilustrativos".

### Tarefas da trilha D
- D1 (0:30–0:45) versões provisórias de `KpPanel.tsx` e `simulacao/page.tsx`; integrar (a C importa).
- D2 (0:45–1:20) KpPanel com dados falsos + `lib/kp.ts`.
- D3 (1:20–2:10) `/api/kp` real + `useKp` + botões de override. Pronto quando: `/api/kp` responde `KpResponse` e o botão troca para OVERRIDE em menos de 2 s. Avisar a trilha A.
- D4 (2:10–2:50) interface do simulador com resultado falso.
- D5 (2:50–4:00) simulador real com o núcleo v2.
- D6 (4:00–4:30) "Cenário do pitch", revisão visual com a C.

## Marcos de integração
- I0 (0:15) repo, banco, chaves; C1 em main às 0:30 (a D começa). I1 (1:20) núcleo v1 em main. Ponto de decisão (1:30). I2 (3:00) SOS de A offline no painel via B e C. I3 (4:15) Despachar → "SAMU a caminho" em A; simulador. I4 (5:00) APK de release nos 3 celulares; código congelado.
