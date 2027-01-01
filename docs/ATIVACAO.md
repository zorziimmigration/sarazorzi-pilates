# Ativação da versão com agenda completa, contrato e notificações

Siga nesta ordem. A versão publicada hoje continua funcionando com o banco novo; o contrário não vale: publicar antes de aplicar o banco quebra telas.

1. **Backup.** No Supabase, confira se há backup recente em Database → Backups.
2. **Banco.** No SQL Editor, rode um arquivo por vez, inteiro e nesta ordem. Cada um deve terminar com "Success":
   - `supabase/migrations/0016_agenda_completa.sql`
   - `supabase/migrations/0017_cadastro_termo_servicos.sql`
   - `supabase/migrations/0018_notificacoes_celular.sql`
   - `supabase/migrations/0019_horarios_emendas_vitrine.sql`
   - `supabase/migrations/0020_anamnese_assinada.sql`
   - `supabase/migrations/0021_anamnese_historico.sql`
   - `supabase/migrations/0022_foto_do_aluno.sql`
   - `supabase/migrations/0023_exercicios_para_casa.sql`
   - `supabase/migrations/0024_checkin_aula.sql`
   - `supabase/migrations/0025_postura_relatorio.sql`
   - `supabase/migrations/0026_captacao.sql`
   - `supabase/migrations/0027_contrato_multa.sql`
   - `supabase/migrations/0028_contrato_valores.sql`
   - `supabase/migrations/0029_ja_paguei.sql`
   - `supabase/migrations/0030_escolha_plano.sql`
3. **Publicação.** Junte o pull request na branch `chatgpt/financeiro-dre`.
4. **E-mail de login.** Em Authentication → Emails, cole `supabase/templates/login.html` em **Magic Link** e em **Confirm signup** (alunos novos recebem o segundo). Assunto nos dois: `Seu acesso ao Studio Sara Zorzi`. O logotipo usa a Site URL de Authentication → URL Configuration, que deve ser o endereço publicado.
5. **Notificações no celular.** Em Gestão, toque em **Ligar notificações** e depois ative no próprio aparelho. No iPhone, o app precisa estar na Tela de Início. Se a tela disser que o envio automático não está ativo, habilite as extensões `pg_cron` e `pg_net` em Database → Extensions e rode de novo apenas o bloco de agendamento no fim da 0018.
6. **Contrato.** Em Gestão → Contrato e regras, a Sara revisa os pontos entre colchetes e publica. Até lá, nenhum aluno vê o texto. Depois de publicado, o contrato é a primeira tela do aluno: o resto do app abre só após a assinatura e, em seguida, a anamnese. A multa por cancelamento é de 30% do valor das aulas que faltam no mês contratado. Recomenda-se revisão por advogado.
7. **Calendário.** Em Gestão → Calendário, a Sara decide as datas marcadas como "Decidir" (vésperas e Carnaval). Enquanto não decidir, a agenda fica aberta nesses dias.
8. **Mensalidades.** Os avisos de vencimento dependem das mensalidades geradas no Financeiro a cada mês.

## Regras aplicadas
- Anamnese do aluno: etapas curtas, por toque, com assinatura, data e hora. Quem respondeu antes assina em Perfil, Minha anamnese, sem responder de novo. Para receber as perguntas novas de um aluno antigo, a Sara toca em Pedir nova anamnese, na página do aluno ou em Anamneses.
- Anamneses concluídas e avaliações assinadas ficam guardadas: não mudam e não podem ser apagadas pelo app, nem junto com o cadastro do aluno. Um pedido formal de exclusão (LGPD) é feito no banco, na mesma transação, com `set local app.apagar_saude = 'sim';`.
- Avaliação da fisioterapeuta: 12 etapas. Só queixa, dor e diagnóstico são obrigatórios. As referências de amplitude são da AAOS e servem de guia.
- Exercícios para casa: a Sara grava os vídeos em Gestão → Exercícios para casa e monta o plano na página do aluno, aba Exercícios. O aluno vê só o plano dele e marca o que fez. Se marcar que sentiu dor, a Sara recebe um aviso. Os vídeos ficam em pasta privada, são reduzidos para 720p antes do envio e têm até 3 minutos.
- Avaliação da Sara: uma por data, assinada com CREFITO. Depois de assinada não muda; uma nova avaliação aparece comparada com a primeira. O aluno vê apenas o objetivo que ela escrever para ele.
- Fotos de postura: só com autorização assinada pelo aluno no app, que é opcional e pode ser retirada. Ao retirar, ninguém mais vê as fotos; a Sara pode apagá-las na mesma tela. Ficam em pasta privada, e o aluno vê só as datas liberadas. O texto da autorização está na 0025 e deve ser revisado pela Sara antes de publicar.
- Relatório de evolução: copia só o que está registrado, sem nota nem conclusão automática. Nasce escondido do aluno e não muda depois de criado; para corrigir, apague e crie outro.
- Alerta antes da aula: sinais ao esforço, falta de liberação médica, marca-passo, problema cardíaco, alergia a látex, gestação e restrição médica aparecem no Início, na Agenda e na página do aluno. É autodeclarado, não é diagnóstico.
- "Como você está hoje?": no dia da aula, até ela começar, o aluno informa dor, sono e disposição. A Sara vê no Início, na Agenda e na página do aluno. Dor 7 ou mais entra em Atenção antes da aula e avisa no celular dela.
- Primeiro acesso: o aluno escolhe o plano (valores de Serviços e valores), assina o contrato e responde a anamnese. O plano marcado pela Sara já vem selecionado, e um valor combinado à parte aparece como "Combinado com a Sara". Depois da primeira assinatura, só a Sara troca o plano, na ficha.
- Desmarcar ou remarcar até 2h antes. Dentro do prazo gera reposição; depois, não.
- Reposições sem limite mensal e sem prazo. Os dois limites podem ser ligados em Gestão → Estúdio e reposições.
- Feriado fecha a agenda e, por padrão, não gera reposição. A escolha é por data.
- Emenda (feriado na quinta fecha a sexta, na terça fecha a segunda) já entra fechada, sem reposição. A Sara reabre em Gestão → Calendário.
- Aula de 50 minutos, até 4 alunos por horário, de segunda a sexta, das 7h às 11h e das 14h às 19h. Os outros horários ficam fechados e podem ser abertos na Agenda (só na data ou toda semana) ou em Gestão → Horários da semana.
- Fechar um horário impede novos agendamentos e não cancela aulas. Cancelar as aulas de um horário é outra opção, na Agenda.
- Página de aula experimental (`/aula-experimental`): nasce desligada. Em Gestão → Novos alunos, a Sara informa o CREFITO e liga a página. O número é obrigatório em divulgação (Resolução COFFITO 424/2013, art. 48).
- Pedido de aula experimental não marca aula nem libera acesso: a Sara combina pelo WhatsApp. Limite de 5 envios por hora por visitante, 30 por hora e 100 por dia no total.
- "Já paguei": o aluno avisa que pagou e a Sara recebe a notificação. O aviso não dá baixa: ela confere no banco e confirma em Financeiro, Pagamentos a conferir. O app não enxerga a conta bancária.
- Convite para avaliar no Google: aparece uma vez para todo aluno que chega ao marco, sem perguntar antes se gostou e sem oferecer nada em troca, como exige o Google.

## Testes
Em banco local descartável: `supabase db reset --local` e, em seguida, os arquivos de `supabase/tests/`. O GitHub Actions roda os mesmos testes.
