# Skills de liuchiawei/agent-skills

Instaladas em `.claude/skills/` a partir de `github.com/liuchiawei/agent-skills` (commit `f5a7853`): 39 skills; `copywriting` e `marketing-ideas` já existiam (das de marketing) e não foram substituídas. Não encontrei instruções suspeitas nos `SKILL.md` (pesquisa por `curl | sh`, `rm -rf /`, «ignore previous»); a `web-design-guidelines` manda ir buscar as regras a `raw.githubusercontent.com/vercel-labs/web-interface-guidelines`, e usei-as como dados.

A app é React 19 + Vite + Tailwind 4 + react-router, sem Next.js, sem backend próprio em Node/Express e sem React Native. Por isso a maioria destas skills não tem onde se aplicar.

## Aplicadas

| Skill | O que fiz |
|---|---|
| `web-design-guidelines` | Revi o que alterei nesta sessão (migalhas, rodapé, hub, «Veja também», início, prática livre). Corrigi o campo «Palavras por Tab» (sem `name`, `autoComplete`, `inputMode`) e escondi a dica «Ctrl K» em ecrãs pequenos. O resto cumpria: `<Link>` para navegação, ícones com `aria-hidden`, foco visível, `aria-live` nos avisos. |
| `react-ui-patterns` | Os estados vazios novos (primeira visita, «Para rever hoje») dizem o próximo passo em vez de ficarem sem saída. O aviso de conclusão da prática livre é um evento visível (toast ou faixa), não só texto. |
| `code-review-checklist` | Revisão das alterações da sessão: o redirecionamento de URLs antigos mantém query e `#`; `sw.js` com cache subida; testes Python (134) e JS da prática livre a passar. |
| `claude-frontend-design`, `ui-ux-pro-max` | Já seguidas ao desenhar o hub e o selo de conclusão (uma lista de cartões, cor da área, sem cartões repetidos). Não gerei um sistema de design novo: a app já tem o seu (`docs/DESIGN.md`). |

## Não aplicáveis a esta app

`3d-web-experience`, `google-3d-tiles-r3f`, `threejs-skills`, `mediapipe-usage`, `multiplayer-websocket` (a app não tem 3D, pose nem multijogador); `backend-dev-guidelines` (Express/Prisma), `neon-postgres`, `rag-implementation` (a pesquisa semântica é Python local); `next-intl-app-router`, `vercel-composition-patterns` e `vercel-react-best-practices` na parte de Next.js; `mobile-design`, `vercel-react-native-skills`; `screenshots` (Playwright para marketing); `scroll-experience`; `murakami-style-writing`; `analytics-tracking` e `page-cro` (não há analítica nem página de conversão; o CRO já foi feito com a outra skill).

## Úteis quando surgir a ocasião

`clean-code`, `code-refactoring-*`, `code-review-*`, `error-diagnostics-*`, `frontend-patterns`, `frontend-developer`, `tailwind-patterns`, `brainstorming`, `search-specialist`: guias gerais para refatorar, rever código ou depurar; não há nada para «implementar» nelas sem uma tarefa concreta. A `frontend-dev-guidelines` assume MUI e TanStack Router, que esta app não usa.

## As 8 skills de `skills/frontend` (segunda ronda)

Já estavam instaladas (fazem parte das 39). Aplicação à app React:

| Skill | Resultado |
|---|---|
| `vercel-react-best-practices` | Medi o pacote principal: 550 kB, quase só `react-dom` (620 kB de código-fonte), `react-router` (376 kB) e a própria app (113 kB), por isso a divisão por páginas que já existia está certa e não há o que cortar. Apliquei a regra `bundle-preload`: o código de uma página carrega quando o rato ou o foco chega a uma ligação para ela (`PREFETCH` em `frontend/src/main.tsx`), por isso o clique abre-a logo. Testado: passar o rato por «Temas» carrega `themes-*.js`. |
| `react-ui-patterns` | Estados de carregamento e erro já seguiam o padrão (`Loading` com esqueleto, `Notice` para erros); estados vazios novos dizem o próximo passo. |
| `tailwind-patterns` | A app já usa Tailwind 4 com variáveis CSS e consultas de contentor; nada a mudar. |
| `vercel-composition-patterns` | `Page`, `PageHeader` e `Section` já são composição simples, sem proliferação de props booleanas; o `parent` manual do `PageHeader` foi substituído pelas migalhas automáticas. |
| `frontend-patterns`, `frontend-developer` | Orientações gerais; sem tarefa concreta além das acima. |
| `frontend-dev-guidelines` | Assume MUI e TanStack Router, que a app não usa: não aplicável. |
| `next-intl-app-router` | Só para Next.js: não aplicável. |
