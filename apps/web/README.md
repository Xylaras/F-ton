# apps/web — Painel principal (trilha C)

Next.js 16 (App Router) + TypeScript + Tailwind 4 + Supabase + Leaflet.
As pastas da trilha D (`api/kp`, `simulacao`, `components/kp`, `components/sim`, `hooks/useKp.ts`, `lib/kp.ts`) e `src/core/` (gerado) não são editadas pela C.

## Rodar

```bash
cp .env.example .env.local   # preencher NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
npm install
npm run dev                  # http://localhost:3000
npm run build                # obrigatório antes de cada commit
```

## Diário da trilha C

### C1 — app, layout e navegação (commit d3db646, integrado na main)
- App criado com create-next-app; dependências: `@supabase/supabase-js`, `leaflet`, `react-leaflet`, `zod@4`, `@types/leaflet`.
- Tema escuro (slate-950, fonte base 18 px), `lang="pt-BR"`, navegação `Painel | Simulação` em `src/components/NavBar.tsx`, espaço à direita do cabeçalho para o `<KpPanel />` (C5).
- `src/core/types.ts` gerado por `node scripts/sync-core.mjs`.
- **Pendente:** deploy na Vercel (Root Directory = `apps/web` + as duas variáveis `NEXT_PUBLIC_*`), feito pelo humano com a conta dele.

### C2 — Supabase, useAlerts e lista (commit 35b5d36, no ramo trilha-c)
- `src/lib/supabase.ts`: cliente do navegador, `persistSession: false`, criado sob demanda (build passa sem `.env.local`; a tela avisa "Supabase não configurado").
- `src/hooks/useAlerts.ts`: 200 últimos por `received_at` + Realtime INSERT/UPDATE. Assina antes de buscar; junta por `id` (vence o `status_updated_at` mais novo). Expõe `connection`, `lastInsertId` (bipe na C6) e `applyLocal` (despacho otimista na C4).
- `src/components/AlertList.tsx`: cartões com cor do tipo, status (Pendente pisca, Despachado azul, Resgatado verde apagado), selo `MESH · N saltos` / `DIRETO`, "chegou em X s", hora de recebimento.
- `src/components/Dashboard.tsx`: três colunas (lista | mapa C3 | detalhe C4) e indicador Ao vivo / Conectando / Sem conexão.
- `src/lib/alertFormat.ts`: rótulos, cores e formatação pt-BR. `alertLatencyMs` replica o `latencyMs` do mesh-core até `helpers.ts` chegar em `src/core`.

**Como testar:** com `.env.local` preenchido, `npm run dev`, depois no SQL Editor:

```sql
insert into alerts (id, type, lat, lon, acc_m, loc_src, t0, via, origin_node, gateway_node, hops)
values (gen_random_uuid(), 'TRAUMA', -23.5505, -46.6333, 15, 'GNSS', now() - interval '4 seconds', 'MESH', 'aaaa0001', 'cccc0003',
'[{"node":"aaaa0001","name":"Celular A","t":0,"lat":-23.5505,"lon":-46.6333},{"node":"bbbb0002","name":"Celular B","t":0,"lat":null,"lon":null},{"node":"cccc0003","name":"Celular C","t":0,"lat":-23.551,"lon":-46.634}]');
```

O cartão aparece sem recarregar ("MESH · 2 saltos", "chegou em 4,0 s"). `update alerts set status='DESPACHADO', status_updated_at=now();` deixa o status azul na hora.

**Pendente:** teste real com o Supabase (falta `.env.local`); trocar `alertLatencyMs` pelo `latencyMs` do core quando a trilha B publicar `helpers.ts`.

**Configuração (feita):** `apps/web/.env.local` criado aqui e na worktree da D (`../apagao-painel-d/apps/web/.env.local`), ambos ignorados pelo Git. `npm run dev` conectou ("Ao vivo", REST 200, sem erros no console). Vercel já no ar em https://xpulso.vercel.app/ (configurada pelo Alexandre).

### C3 — mapa
- `src/components/AlertMap.tsx` (carregado com `next/dynamic` + `ssr: false` no `Dashboard`; importa `leaflet/dist/leaflet.css`). Só `CircleMarker`, `Circle` e `Polyline` (+ `Tooltip`).
- Tiles OpenStreetMap com atribuição, escurecidos por filtro CSS (`.tiles-dark` em `globals.css`).
- Todos os alertas com posição: círculo na cor do tipo; PENDENTE pisca; RESGATADO apagado; clique seleciona.
- Selecionado: círculo grande com borda branca, círculo de precisão `acc_m`, linha tracejada ciano pelos saltos com posição (pula nulos), bolinhas ciano numeradas pelo índice do salto. Enquadra o selecionado (sem seleção, enquadra todos).
- Modo `?demo=1`: 3 alertas falsos só no navegador (`src/lib/demoAlerts.ts`), selo DEMO; nada é gravado no banco.
- Colunas laterais escalam com a largura (`clamp`), mapa no meio.

**Como testar:** `npm run dev`, abrir http://localhost:3000/?demo=1, clicar em "Trauma": linha ciano vítima → 1 → 3 (o salto 2 não tem posição). Sem `?demo`, usar o insert da C2.

**Pendente:** testar com o seed-demo da trilha B quando existir; conferir em 1920×1080 real (aqui só deu para simular com zoom da página).

### C4 — detalhe, linha do tempo e despacho
- `src/components/AlertDetail.tsx`: tipo e status em destaque, selo MESH/DIRETO, "chegou em X s" (agora com `latencyMs` do core), horários, localização (± `acc_m`, fonte), celular que entregou.
- `src/components/HopTimeline.tsx`: V (vítima) → 1 → 2 … → ★ Central, com hora e "+X s" entre saltos; "sem GPS" nos saltos sem posição. Números iguais aos do mapa.
- `src/components/DispatchButtons.tsx` + `src/lib/dispatch.ts`: "Despachar equipe" (→ DESPACHADO) e "Marcar resgatado" (→ RESGATADO). Grava só `status` e `status_updated_at`; status só avança. Otimista: muda na hora e desfaz com mensagem se o banco recusar.
- No `?demo=1`, os botões mudam só o estado local.
- Merge da `main` (núcleo v2 da trilha B) no ramo `trilha-c`; tipos sem mudança. `alertLatencyMs` removido.

**Como testar:** `http://localhost:3000/?demo=1` → "Trauma" → "Despachar equipe": lista, detalhe e botão mudam. Com o banco: inserir um alerta (insert da C2 ou `npm run seed` em `scripts/`), despachar, e conferir no Table Editor que `status` e `status_updated_at` mudaram.

**Pendente:** teste de gravação real no banco (a tabela estava vazia; não inseri dados no banco compartilhado sem combinar).

### C5 — Kp no cabeçalho
- `layout.tsx` renderiza `<KpPanel />` (trilha D, `src/components/kp/KpPanel.tsx`) dentro de `<Suspense>` e passa para a `NavBar` pela prop `right` (lado direito do cabeçalho). Funciona se a D fizer o KpPanel como componente de cliente ou de servidor.
- Link "Simulação" já leva para `/simulacao` (página provisória da D).

**Como testar:** `npm run dev` → o cabeçalho mostra "Kp: carregando" (versão provisória da D) à direita; quando a D publicar o KpPanel final, ele aparece no mesmo lugar sem mudança na C.

**Pendente:** conferir o visual com o KpPanel final da D (C7).

### C6 — polimento para o telão
- **Bipe** (`src/hooks/useBeep.ts`, Web Audio): dois toques a cada alerta novo do Realtime. O navegador só libera som após um clique: botão "🔇 Ativar som" (pisca até ser ligado) no canto do mapa.
- **Alerta novo**: é selecionado sozinho (o mapa enquadra) e o cartão brilha em vermelho por ~6 s.
- **Modo apresentação**: botão no canto do mapa; troca a fonte base de 18 px para 22 px (classe `modo-apresentacao` no `<html>`), tudo cresce junto.
- **Legenda** fixa no mapa (`src/components/MapLegend.tsx`): cores dos tipos, pendente pisca, caminho na malha, celular que repassou, precisão.
- **Estados**: "Carregando emergências…", "Nenhuma emergência ativa", faixa vermelha "Sem conexão com o banco", aviso no mapa quando nenhum alerta tem localização.

**Como testar:** `npm run dev`, abrir http://localhost:3000, clicar em "Ativar som" (toca um bipe de confirmação) e inserir um alerta pelo SQL da C2 ou `npm run seed` em `scripts/`: bipe + seleção automática + brilho no cartão. "Modo apresentação" aumenta tudo. Legenda e botões aparecem também em `?demo=1` (os alertas demo não bipam: não vêm do Realtime).

**Pendente:** conferir no projetor 1920×1080 (C7).

### C7 — revisão para o projetor (parte da C feita; falta a parte com a D)
- Contraste: textos informativos de `slate-500` para `slate-400` (horários, rótulos, estados vazios). Cinza escuro só nos botões desativados.
- "sem GPS" na linha do tempo e número da legenda maiores; botões de zoom do Leaflet maiores e escuros.
- Conta do layout em 1920×1080: normal → lista 504 px | mapa ~990 px | detalhe 422 px; modo apresentação → 461 | ~1040 | 422.
- Trilha D: até agora só os provisórios (`KpPanel` "Kp: carregando", `/simulacao` "Simulador em construção"). A revisão conjunta fica para quando a D publicar as versões finais.

**Roteiro no projetor (humano, a 5 m):**
1. F11 (tela cheia) em http://localhost:3000 ou https://xpulso.vercel.app/; clicar "Ativar som".
2. Ler de 5 m: tipo, status, "MESH · N saltos", "chegou em X s", horários da linha do tempo. Se algo não dá para ler, ligar "Modo apresentação".
3. Inserir um alerta (SQL da C2 ou `npm run seed` em `scripts/`): bipe audível na sala, alerta selecionado sozinho, cartão brilhando, mapa enquadrando.
4. Mapa: as ruas estão visíveis (projetor costuma lavar tons escuros)? Linha ciano e bolinhas numeradas bem visíveis?
5. "Despachar equipe" → azul; "Marcar resgatado" → verde apagado; conferir no celular da vítima o ACK.
6. Cabeçalho com o Kp final da D: cabe sem quebrar linha? Cores combinam com o tema?
7. Aba "Simulação": layout da D legível no mesmo tema.

### Próximas
- Ajustes que saírem do roteiro acima. detalhe, linha do tempo e despacho · C5 `<KpPanel />` · C6 polimento · C7 revisão no projetor.

### Mapa 3D (MapLibre + OpenFreeMap)
- `src/components/AlertMap.tsx` trocou Leaflet por **MapLibre** (`maplibre-gl` 5 + `@vis.gl/react-maplibre`; o MapLibre 6 não carrega o worker no Turbopack e deixava o mapa vazio), estilo escuro do **OpenFreeMap** (`https://tiles.openfreemap.org/styles/dark`, grátis, sem chave). Atribuição OpenFreeMap/OpenMapTiles/OpenStreetMap vem do estilo.
- 3D só de perto: a partir do zoom 16 os prédios "crescem" (altura real do OSM, tons azul-noite) e a câmera inclina para 55°; ao afastar, endireita. Botão "3D ligado/desligado" no canto inferior direito (mostra "· aproxime" quando ainda está longe).
- Clicar numa pessoa (lista ou mapa) voa até a vítima no zoom 17,5; clicar de novo na mesma refaz o zoom.
- O mapa fica pronto quando o estilo é aplicado (`onStyleData`): o evento `load` espera todos os tiles e travava o enquadramento.
- Emergências: bolinhas com halo na cor do tipo; PENDENTE emite uma "onda" de SOS; selecionada maior com borda branca; RESGATADO apagada.
- Saltos: linha ciano tracejada com brilho; bolinhas ciano numeradas; círculo de precisão `acc_m` como polígono.
- Avisos do INMET: o mapa lê o mesmo estado da trilha D (`lib/climaFoco`) e desenha as áreas como camadas MapLibre (clicar numa área na visão geral foca o aviso). `components/clima/AvisoLayer.tsx` (Leaflet, da D) não é mais usado pelo painel.
- O Leaflet continua instalado porque o simulador da D (`components/sim/SimMap.tsx`) usa.
