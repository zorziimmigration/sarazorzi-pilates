# Fase 3 — segurança e concorrência (aguarda homologação)
A migração 0003 e as mudanças de frontend devem ser entregues juntas, após 0001 e 0002. Não aplicar em produção sem backup, build e testes. A branch financeira é mantida isolada da main; a integração com branches de design ainda precisa ser revisada.

## Implementado no código
- Identidade verificada e correspondência do e-mail de Auth com o cadastro autorizado. Master exige e-mail configurado; alunos desativados não passam nas políticas de leitura nem nas RPCs.
- Views student_profile e student_settings com campos explicitamente permitidos; acesso direto às tabelas originais reservado à Master.
- Trava transacional única da agenda para reservas, cancelamentos, presença, alterações de horários e capacidade. É uma escolha deliberada para o volume de um único estúdio.
- Reserva valida identidade antes da chave idempotente; chave escopada ao aluno e aos dados da reserva. Bloqueia conflitos de intervalos e excesso de vagas/limite de aluno.
- Cancelamento repetido não altera o status; presença não reativa uma reserva cancelada.
- Alterações de horário não podem deixar reservas futuras acima da capacidade; override gravado em uma única operação.
- Revogação de permissões de execução pública nas principais funções privilegiadas.

## Testes obrigatórios (ainda não executados)
Ambiente descartável com Supabase, 0001–0003, Master configurada, cinco alunos fictícios verificados e um usuário não autorizado. Não usar dados reais.
1. Login: confirmar OTP, verificar criação do vínculo só após confirmação, Master inicial e vínculo de agendamentos anteriores. Testar e-mail alterado e acesso desativado com sessão ainda válida.
2. Com token do aluno A: consultar clients/settings/audit_logs/finance_entries e reservas de B diretamente via API; não deve retornar dados privados. Views student_profile e student_settings devem retornar apenas os campos permitidos. Usuário não autorizado não obtém perfil nem disponibilidade.
3. A não pode agendar para B via p_client, atualizar notas administrativas, chamar set_attendance ou cancelar reserva de B. Testar acesso anon às funções revogadas.
4. Configurar capacidade 4, preencher três vagas e disparar duas chamadas book_class paralelas de alunos diferentes. Uma retorna UUID, outra LOTADO; contagem final 4. Repetir para capacidade 3.
5. Disparar reservas paralelas do mesmo aluno em horários sobrepostos e no limite de aulas futuras. Apenas uma operação elegível deve persistir.
6. Repetir a mesma chave e payload: mesmo UUID. Mesma chave com outro horário do mesmo aluno: CHAVE_INVALIDA. Chave de outro aluno não deve revelar o UUID original.
7. Cancelar uma reserva e tentar reativá-la via set_attendance: erro. Cancelamento repetido preserva status. Cancelar aula passada como aluno: erro.
8. Em paralelo com reserva, reduzir capacidade ou bloquear a turma: alterações devem serializar; nunca exceder capacidade. Redução que afete reservas existentes deve falhar sem apagar o override anterior.
9. Confirmar funcionamento de telas do aluno, agenda Master e DRE após a migração; npm ci, lint conforme package.json, build e testes em iPhone/Android.
10. Revisar a configuração de SMTP, limites de OTP, logs e CAPTCHA/rate limits do provedor. Testar exposição do endpoint email_is_authorized e login de e-mails não autorizados.

## Pendências e limitações
- Nenhum teste de banco/compilação foi executado nesta sessão. Não declarar pronto para produção.
- O endpoint original email_is_authorized ainda permite verificar se um endereço está cadastrado; exige revisão da jornada de convite e controles de abuso no Supabase.
- Mudanças de e-mail de Master/cliente exigem procedimento administrativo seguro de revinculação; não há transferência automática de privilégios.
- Rever mudança da duração global com reservas preexistentes, histórico de duração e conflitos de turmas simultâneas em horários parcialmente sobrepostos. A trava implementada valida capacidade por horário de início, não capacidade física agregada entre turmas distintas.
- Ajustes de horários gerais podem exigir feedback de erro adicional na interface.
- Verificar dados já existentes que violem capacidade; resolver antes da implantação. O patch não cancela reservas existentes automaticamente.
- Privacidade do repositório, configuração de Auth e backups dependem das contas externas.
