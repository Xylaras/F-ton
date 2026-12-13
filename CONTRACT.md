# CONTRACT.md — contratos congelados (v3)

Tudo aqui é a interface entre as 4 trilhas (A, B, C e D). Mudar qualquer item exige: (1) avisar o time, (2) editar este arquivo e `packages/mesh-core/src/types.ts` no mesmo commit, (3) rodar `node scripts/sync-core.mjs`.

## 1. Tipos

Fonte: `packages/mesh-core/src/types.ts`. Regras que o tipo não expressa:

- Tempos no pacote: epoch **milissegundos**. No banco: ISO 8601 (`new Date(ms).toISOString()`).
- Todo SOS novo inclui `sev: Severity` numérico. Os níveis são 1 (leve), 2 (grave) e 3 (risco de morte). Ao decodificar um SOS antigo sem `sev`, o núcleo assume 2. Outros valores são inválidos. A versão do pacote continua `v: 1`.
- `SosPacket.hops[0]` é sempre a vítima. Cada nó que recebe acrescenta 1 `Hop` com a própria posição em cache (ou `null`).
- `AckPacket.id` = `${alertId}:${status}` (determinístico, para deduplicar ACKs de gateways diferentes).
- Pacote serializado = `JSON.stringify(packet)`, enviado com `sendText` do expo-nearby-connections. Tamanho típico < 2 KB.
- `nodeId` = 8 caracteres hex aleatórios gerados na 1ª abertura do app e salvos no AsyncStorage.
- Nome anunciado no Nearby = `APG|<role>|<nodeId>`, ex.: `APG|B|3fa91c07`. Ignorar qualquer endpoint que não comece com `APG|`.

### Aviso de suporte entre apps

A vítima pode enviar `HELP|<sev>|<SosPacket JSON>` diretamente a até quatro vizinhos conectados. O nível antes do JSON corresponde ao `sev` do SOS. O app separa apenas os dois primeiros delimitadores `|` e trata o aviso localmente. A mensagem HELP não é um `MeshPacket`, não passa pelo roteador e não é retransmitida.

## 2. API pública do `mesh-core` (pura: sem I/O, sem `Date.now()`, sem `Math.random()` interno)

```ts
// codec.ts
encodePacket(p: MeshPacket): string
decodePacket(text: string): MeshPacket | null            // valida com zod; null se inválido
encodeEndpointName(info: EndpointInfo): string
parseEndpointName(name: string): EndpointInfo | null

// topology.ts
isAllowedPeer(me: DemoRole, peer: DemoRole, demoMode: boolean): boolean   // fora do demoMode: sempre true; X aceita todos
shouldInitiateConnection(myNodeId: string, peerNodeId: string): boolean  // true se myNodeId < peerNodeId (evita pedido duplo)

// router.ts
interface NodeContext { nodeId: string; name: string; online: boolean; now: number; lat: number | null; lon: number | null; random: () => number }
interface RouterState { seen: Record<string, number>; outbox: MeshPacket[]; mySosIds: string[]; uploaded: string[]; ackStatus: Record<string, AckStatus> }
type RouterAction =
  | { type: 'UPLOAD'; packet: SosPacket; via: Via }
  | { type: 'SEND'; packet: MeshPacket; toPeer: string | 'ALL'; exceptPeer?: string; delayMs: number }
  | { type: 'NOTIFY_NEARBY_SOS'; packet: SosPacket }
  | { type: 'NOTIFY_ACK'; alertId: string; status: AckStatus }
  | { type: 'LOG'; message: string }
interface RouterResult { state: RouterState; actions: RouterAction[] }

createInitialState(): RouterState
createSos(state, input: { id; type; sev: Severity; lat; lon; acc; src }, ctx): RouterResult & { packet: SosPacket }
receivePacket(state, text: string, fromPeer: string, ctx): RouterResult
peerConnected(state, peerId: string, ctx): RouterResult
uploadSucceeded(state, alertId: string, ctx): RouterResult
uploadFailed(state, alertId: string, ctx): RouterResult
statusChanged(state, alertId: string, status: AlertStatus, ctx): RouterResult
pruneExpired(state, ctx): RouterState

// helpers.ts
toAlertInsert(p: SosPacket, gatewayNode: string, via: Via): AlertInsert
gScaleFromKp(kp: number | null): GScale       // null→0; kp>=9→5; senão clamp(round(kp)-4, 0, 4)
latencyMs(row: { t0: string; received_at: string }): number

// sim.ts — ver seção 6
```

### Regras do roteador (o que os testes do mesh-core verificam)

1. `createSos`: `ttl = DEFAULT_TTL`, `origin = ctx.nodeId`, `hops = [vítima]`, marca `seen`, guarda em `outbox` e `mySosIds`. Se `ctx.online` → `UPLOAD` com `via: 'DIRETO'`; senão `SEND` para `ALL` com `delayMs: 0`.
2. `receivePacket`: texto inválido → só `LOG`. Pacote mais velho que `PACKET_MAX_AGE_MS` → descarta. `id` já em `seen` → descarta (`LOG`).
3. SOS novo: acrescenta o próprio `Hop`, `ttl - 1`, guarda no `outbox`, emite `NOTIFY_NEARBY_SOS`. Se já existe ACK para esse alerta → não repassa. Se `ctx.online` → `UPLOAD` com `via: 'MESH'`. Senão, se `ttl > 0` → `SEND` para `ALL` exceto `fromPeer`, com atraso aleatório entre `FORWARD_JITTER_MS.min` e `.max` (usando `ctx.random`).
4. ACK novo: atualiza `ackStatus[alertId]` (ordem RECEBIDO < DESPACHADO < RESGATADO; nunca regride), tira o SOS correspondente do `outbox`, guarda o ACK no `outbox`. Se `alertId` está em `mySosIds` → `NOTIFY_ACK`. Se `ttl - 1 > 0` → repassa como na regra 3.
5. `peerConnected`: `SEND` de cada pacote do `outbox` com `ttl > 0` só para esse peer, `delayMs = índice * 50` (store-and-forward).
6. `uploadSucceeded`: marca `uploaded`, tira o SOS do `outbox`, cria ACK `RECEBIDO` e faz `SEND ALL`. Se o alerta é da própria vítima (DIRETO), emite `NOTIFY_ACK` local.
7. `uploadFailed`: se `ttl > 0`, `SEND ALL` (a malha continua tentando).
8. `statusChanged` (chamado por qualquer aparelho online que recebeu o UPDATE pelo Realtime): ignora `PENDENTE`; cria ACK com o novo status se ainda não visto e faz `SEND ALL`. Se `alertId` está em `mySosIds` (vítima online, via DIRETO) → também `NOTIFY_ACK`.

## 3. Banco (Supabase)

Migrações em `supabase/migrations/`: execute `0001_init.sql` e depois `0002_severity.sql` no SQL Editor. Em bancos já inicializados com a primeira migração, aplique apenas a segunda antes de usar o gateway v3. Tabelas `public.alerts` e `public.system_state` (linha única `id = 1`).

- `toAlertInsert` grava `SosPacket.sev` em `public.alerts.severity` (`smallint` obrigatório, limitado a 1, 2 ou 3). Alertas existentes e inserções antigas sem a coluna recebem 2. `AlertRow` e `AlertInsert` usam `severity: Severity`.
- Gateway: `insert` simples em `alerts`. Erro `23505` / HTTP 409 = já entregue por outro gateway → tratar como **sucesso**.
- Painel: `update alerts set status, status_updated_at` (únicas colunas liberadas para a chave publicável).
- Botão "simular tempestade": `update system_state set kp_override = 8, updated_at = now() where id = 1`; desligar = `kp_override = null`.
- Realtime ligado em `alerts` e `system_state` (`postgres_changes`).

## 4. HTTP

`GET {API_BASE_URL}/api/kp` → `200` com `KpResponse`. Cache de 5 min.

- Fonte: `https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json` — array de objetos `{ time_tag, Kp, a_running, station_count }`, sem linha de cabeçalho (verificado em 13/12/2026). Usar o último item. `time_tag` vem sem fuso: tratar como UTC (`time_tag + 'Z'`).
- Se `system_state.kp_override` não for nulo → `source: 'OVERRIDE'` com esse valor.
- Erro na NOAA → último valor bom em memória; sem nenhum → `{ kp: null, gScale: 0, observedAt: null, source: 'FALLBACK', readiness: false }`.
- `readiness = kp !== null && kp >= KP_READINESS_THRESHOLD`.

## 5. Variáveis de ambiente (nunca commitar valores)

| App | Variável | Valor |
| --- | --- | --- |
| mobile | `EXPO_PUBLIC_SUPABASE_URL` | URL do projeto |
| mobile | `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_...` |
| mobile | `EXPO_PUBLIC_API_BASE_URL` | URL da Vercel do painel |
| web | `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto |
| web | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_...` |
| scripts | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | iguais aos acima |

Nenhuma trilha usa a chave secreta (`sb_secret_...`).

## 6. Simulador (`sim.ts` no mesh-core)

```ts
interface SimParams { seed: number; center: { lat: number; lon: number }; areaMeters: number; population: number;
  adoption: number; radiusMeters: number; gateways: number; walkSpeedMps: number; durationSec: number; stepSec: number }
interface SimNode { id: string; lat: number; lon: number; hasPacket: boolean; isGateway: boolean; isVictim: boolean }
interface SimFrame { t: number; nodes: SimNode[] }
interface SimResult { frames: SimFrame[]; deliveredAtSec: number | null; hopCount: number | null; path: { lat: number; lon: number }[] | null }
DEFAULT_SIM: SimParams = { seed: 42, center: { lat: -23.5505, lon: -46.6333 }, areaMeters: 800, population: 400,
  adoption: 0.1, radiusMeters: 25, gateways: 3, walkSpeedMps: 1.2, durationSec: 1800, stepSec: 5 }
runSimulation(p: SimParams): SimResult
sweepAdoption(base: SimParams, adoptions: number[], runs: number): { adoption: number; deliveredRate: number; medianSec: number | null }[]
```

Modelo: só `population × adoption` pessoas viram nós; caminhada aleatória dentro do quadrado; vítima parada no centro; `gateways` nós fixos na borda com internet; a cada passo, todo nó com o pacote o passa a vizinhos dentro de `radiusMeters` (epidemia + TTL); para quando um gateway recebe. PRNG determinístico (mulberry32) a partir de `seed`.

## 7a. Contrato interno do painel (trilha C ↔ trilha D)

- D cria `apps/web/src/components/kp/KpPanel.tsx` com `export default function KpPanel()` (sem props): mostra o Kp e o botão "Simular tempestade". C só o renderiza no cabeçalho.
- D cria a rota `apps/web/src/app/simulacao/page.tsx`. C só põe o link "Simulação" na navegação.
- D entrega primeiro versões provisórias desses dois arquivos (texto "carregando"), para a C poder importá-los cedo.
- Cores e fontes: D usa só classes Tailwind; o tema (`globals.css`, `layout.tsx`) é da C.

## 7. Topologia do palco

`DEMO_TOPOLOGY`: A aceita B; B aceita A e C; C aceita B. Com `demoMode = false`, todos conectam com todos.
