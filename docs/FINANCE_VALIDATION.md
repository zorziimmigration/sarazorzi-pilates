# Financeiro — núcleo inicial (pendente de homologação)
Base: MVP 9838d402. A migração 0002 é aditiva; aplicar primeiro em Supabase de teste. Não foi executada nesta sessão. Não implantar antes de build, lint e testes de integração.
## Rastreabilidade
- 24–26: geração manual idempotente de mensalidades atuais para alunos ativos, lançamentos por categoria, liquidação parcial/integral; correções, descontos e estornos ainda pendentes.
- 29: DRE por competência com EBITDA, resultado financeiro, tributos, margem sobre receita líquida.
- 31: entradas/saídas efetivas por data de pagamento; saldo inicial, previsão e contas ainda pendentes.
- 32–33: cards e barras por categoria; séries históricas e comparativos pendentes.
- 27–28, 30, 34–41: recorrência automática, comprovantes/OCR, patrimônio/depreciação automática, metas, simulador, orçamento, fechamento e exportações pendentes.
## Testes de aceite a executar
1. Aplicar migrations 0001 e 0002 em banco descartável. Configurar Master e aluno fictícios. Validar que aluno/anon não lê dados financeiros nem executa RPCs administrativas.
2. Aluno ativo com mensalidade 350, vencimento 31: gerar duas vezes; apenas uma cobrança e vencimento no último dia do mês. Alterar preço: cobrança existente permanece.
3. Liquidar 100 e 250; tentativa acima de 350 rejeitada inclusive em concorrência. DRE mantém 350; caixa reflete datas efetivas. Pagamento futuro rejeitado.
4. Receita 15000, deduções 900, custos 800, despesas operacionais 6250 (inclui pró-labore 2000), depreciação 200, despesas financeiras 150: lucro 6700, margem sobre 14100 = 47,52%. Compra de ativo e retirada não reduzem DRE. Depreciação não altera caixa. Mês vazio: margem indefinida.
5. Conferir lançamento e liquidação no iPhone/Android; validar modo escuro e erros de rede. Executar npm ci, npm run lint, npm run build.
## Riscos encontrados no MVP original (não corrigidos nesta branch)
- book_class consulta idempotency_key antes de autorizar usuário/aluno; escopar chave por cliente e validar payload. Bloqueio do aluno além da turma é necessário para limites e conflitos de horários concorrentes.
- set_attendance permite reativar cancelamento sem verificar capacidade; alterações de capacidade/bloqueios precisam compartilhar trava com reserva e transação única.
- RLS clients_self_read permite leitura de todas as colunas do próprio cadastro, inclusive admin_notes, e não verifica access_enabled. requireRole(student) também não verifica acesso ativo.
- email_is_authorized expõe verificação de cadastro por e-mail; limitar abuso e evitar enumeração. Revisar vinculação de auth.users antes da verificação de email, alterações de email e bootstrap Master.
- settings_read expõe master_email aos alunos; limitar colunas acessíveis. Revisar grants padrão de funções SECURITY DEFINER.
- Repositório público: não incluir dados reais, comprovantes nem segredos. Avaliar torná-lo privado.
## Próxima fase
Corrigir segurança e concorrência do MVP antes da produção; implementar recorrências, fila push com VAPID e tarefas na nuvem, lista de espera; evoluir financeiro, testar e integrar com branches de design. Não fazer merge automático enquanto Claude modifica outras branches.
