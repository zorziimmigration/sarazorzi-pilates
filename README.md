# Sara Zorzi Pilates — App (PWA)

App instalável para o estúdio: alunos agendam aulas e acompanham a jornada; Sarah (perfil Master) gerencia agenda, alunos e ajustes.
Stack: Next.js 16 + Supabase (Postgres, Auth por código no e-mail, RLS). Hospedagem recomendada: Cloudflare (plano grátis permite uso comercial; Vercel Hobby não).

## Status (Fase 1 — MVP)
Pronto no código: login sem senha (código de 6 dígitos, só e-mails cadastrados), cadastro de alunos + convite WhatsApp + QR Code, motor de agendamento atômico (capacidade, sem duplicidade, última vaga disputada, idempotência), telas do aluno (Início, Agendar em 3 passos, Meus agendamentos, Minha jornada, Perfil), telas da Sarah (Central do dia, Agenda dia/semana/mês com presença/falta/bloqueio/capacidade, Alunos, Ajustes), PWA instalável com página offline.
Próximas fases: (2) notificações push + horários fixos recorrentes + lista de espera; (3) financeiro, DRE, fluxo de caixa, metas, simulador, relatórios. Especificação completa: `docs/PROJECT_SPEC.md`.

## Como colocar no ar
1. **Supabase** (supabase.com, plano grátis): crie um projeto (região São Paulo).
   - SQL Editor → cole e rode `supabase/migrations/0001_mvp.sql`.
   - Rode: `update public.settings set master_email = 'EMAIL_DA_SARAH';` (no 1º login esse e-mail vira Master).
   - Authentication → Email Templates → "Magic Link": inclua `{{ .Token }}` no texto (é o código de 6 dígitos que o app pede).
   - Authentication → URL Configuration → Site URL = endereço do app.
   - Para volume real de e-mails, configure um SMTP próprio (ex.: Resend/Brevo grátis); o e-mail padrão do Supabase tem limite baixo por hora.
2. **Variáveis**: copie `.env.example` para `.env.local` e preencha (Supabase → Project Settings → API).
3. **Local**: `npm install && npm run dev`.
4. **Cloudflare**: Workers & Pages → importar este repositório do GitHub, usando o adaptador OpenNext (`npm i -D @opennextjs/cloudflare` e seguir opennext.js.org/cloudflare). Coloque as mesmas variáveis em Settings → Variables.

## Segurança
Permissões no banco (RLS): aluno só lê as próprias aulas; disponibilidade é exposta só como contagem (sem nomes); escrita de agendamentos apenas via funções `book_class`/`cancel_booking`/`set_attendance`; ninguém altera o próprio papel; chave de serviço nunca vai para o frontend.

## Marca
Logo oficial em `public/brand/logo.jpg`; cores centralizadas em `src/app/globals.css` (verde-sálvia + dourado); nome em `src/lib/brand.ts`.
