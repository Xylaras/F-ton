# apagao-sos

SOS resiliente a apagão: malha Bluetooth/Wi-Fi entre celulares (Nearby Connections) → gateway com internet → Supabase → painel web.

## Começo (T+0)
1. Crie o repositório no GitHub com estes arquivos e dê acesso ao time.
2. Supabase: crie o projeto, rode `supabase/migrations/0001_init.sql` no SQL Editor e pegue a URL e a chave publicável.
3. Quatro trilhas, quatro IAs: A (Claude Code) cria `apps/mobile`; B (Codex) trabalha em `packages/mesh-core`; C (Claude Code) cria `apps/web`; D (Codex) entra em `apps/web` depois da C1, só nas pastas dela (comandos no plano técnico).
4. Depois de cada versão do núcleo: `node scripts/sync-core.mjs` e commit.

Regras para as IAs: `AGENTS.md`. Interfaces: `CONTRACT.md`.
