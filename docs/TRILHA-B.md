# Trilha B · Núcleo e demonstração

## Modelo ilustrativo para o pitch

Em 10 rodadas por cenário, o SOS chegou a um gateway em 2 rodadas com 2% de adoção e nas 10 com 20%. São resultados de simulação, sem medições de rádio ou de campo.

| Adoção | Pessoas com o app | Entregas em até 30 min | Taxa de entrega | Tempo mediano entre as entregas |
| ---: | ---: | ---: | ---: | ---: |
| 2% | 8 | 2/10 | 20% | 28 min 22,5 s |
| 5% | 20 | 6/10 | 60% | 22 min 32,5 s |
| 10% | 40 | 8/10 | 80% | 17 min 17,5 s |
| 20% | 80 | 10/10 | 100% | 12 min 40 s |

Para reproduzir, execute `sweepAdoption(DEFAULT_SIM, [0.02, 0.05, 0.1, 0.2], 10)` do módulo `packages/mesh-core/src/sim.ts`. Cada cenário usa as mesmas sementes de 42 a 51. A mediana exclui as rodadas sem entrega.

O modelo distribui os participantes entre 400 pessoas em um quadrado de 800 m de lado. A vítima fica no centro e há três gateways fixos na borda, além dos participantes móveis. A cada 5 s, os participantes caminham a 1,2 m/s, mudam de direção em até 30° e refletem nas bordas. Cada contato a até 25 m transmite o pacote em um passo, com até 10 saltos por rota. A simulação termina na primeira entrega ou após 30 minutos. O modelo não considera obstáculos, interferência ou falhas de conexão.

## Verificação e integração

Em `packages/mesh-core`, rode `npm ci`, `npm test` e `npx tsc --noEmit`. Para atualizar as cópias geradas, rode `node scripts/sync-core.mjs` na raiz quando os aplicativos estiverem presentes. O script substitui o conteúdo de cada pasta `src/core` e pula aplicativos ausentes.

Em `scripts`, rode `npm ci` e `npm run seed -- --dry-run` para inspecionar os três alertas fictícios da Avenida Paulista. Para inserir os dados em um projeto de demonstração com a migração aplicada, defina `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` em `scripts/.env` e rode `npm run seed` com Node 24. Cada execução cria três novos registros.

## Revisão de contrato em outros ramos

- **Mobile** em `trilha-a` (`fac7de2`). Há apenas `src/core/types.ts` em `src`. A revisão do transporte e da execução das ações depende da criação de `src/mesh`.
- **Web** em `trilha-c` (`817abc7`). A lista, o mapa e a assinatura de alertas usam os tipos compartilhados. O mapa mantém o índice dos saltos ao omitir posições nulas. O cálculo local de latência equivale a `latencyMs`. Nenhuma violação identificada no consumo de alertas reais.
- **Dados locais do painel** em `apps/web/src/lib/demoAlerts.ts`. Os identificadores `demo-0001` a `demo-0003` não são UUIDs. Servem apenas à visualização local e seriam rejeitados pelo codec e pela coluna UUID do banco. O script de demonstração da trilha B gera UUIDs v4.
