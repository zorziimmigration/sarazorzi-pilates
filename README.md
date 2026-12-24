# Sara Zorzi Pilates — App (PWA)

App instalável para o estúdio. Next.js, Supabase, autenticação por código no e-mail e PostgreSQL com RLS.

## Acessos
- Master (Jonatas): controle do acesso administrativo, configurações críticas e operação.
- Administradora (Sara): agenda, alunos, mensalidades, financeiro e operação; não pode alterar a identidade do Master nem conceder privilégios.
- Aluno: perfil, agenda, reservas e avisos próprios.

## Estado atual
Agenda completa, reposições, calendário, contrato com assinatura, serviços, comunicados, relatório, lista de espera e notificações no celular dependem das migrações 0016 a 0018.
A ordem de publicação está em `docs/ATIVACAO.md`: **banco primeiro, publicação depois**.

## Preparar ambiente de homologação
1. Crie um projeto Supabase **separado da produção**, sem dados reais. Não altere projetos existentes sem backup e aprovação.
2. Aplique **todas** as migrações em ordem, de 0001 a 0018. Use o Supabase CLI com o projeto de homologação explicitamente selecionado e confira o destino antes de rodar `supabase db push`. Para ambiente local descartável, use `supabase start` e `supabase db reset --local`.
3. Em um banco novo, configure o e-mail do proprietário pelo SQL Editor, substituindo o endereço fictício pelo e-mail autorizado de teste: `update public.settings set master_email = 'master@example.invalid' where id=1;`. Se já houver conta Master, NÃO altere o endereço diretamente: a troca exige procedimento de migração de identidade específico.
4. Configure Authentication → Email Templates → Magic Link e Confirm signup com `supabase/templates/login.html`. Configure o endereço da aplicação em URL Configuration. Use SMTP de homologação apropriado; não envie códigos ou convites a clientes reais nesta fase.
5. Copie `.env.example` para `.env.local` e preencha URL e chave pública do Supabase de homologação. Nunca coloque a chave service_role ou credenciais SMTP em variáveis NEXT_PUBLIC ou no Git.
6. Execute `npm ci`, `npm run lint`, `npm run build` e `npm run dev`.
7. Entre com o e-mail do Master por código confirmado. Em Gestão → Configurações do Master, autorize o e-mail de teste da Sara. Entre em outra sessão para confirmar o acesso administrativo. Crie um aluno fictício e valide o terceiro perfil.
8. Para acesso remoto, prepare uma hospedagem HTTPS de homologação compatível com Next.js (a proposta original é Cloudflare com OpenNext). Confirme a compatibilidade do adaptador, os limites e os termos comerciais antes de contratar ou publicar. Não vincule a produção nesta etapa.

## Verificações antes da entrega
- GitHub Actions: Validate Pilates (app e database).
- Em iPhone e Android: login, instalação PWA, agendamento, cancelamento, visualização de avisos, gestão de alunos e financeiro.
- Teste a revogação do acesso administrativo com sessão já aberta.
- Confirme que a instalação não expõe dados de terceiros e que os convites usam o endereço correto de homologação.
- Não publicar nem integrar à main antes da aprovação.

## Marca e especificação
Logo oficial: `public/brand/logo.jpg`; cores: `src/app/globals.css`; nome: `src/lib/brand.ts`.
Especificação original: `docs/PROJECT_SPEC.md`. Hierarquia atualizada: `docs/ACCESS_ROLES.md` (substitui os dois perfis previstos originalmente).
