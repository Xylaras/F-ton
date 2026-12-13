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

### Próximas
- C3 mapa · C4 detalhe, linha do tempo e despacho · C5 `<KpPanel />` · C6 polimento · C7 revisão no projetor.
