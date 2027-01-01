-- Minuta do contrato: multa de 30% por encerramento antes do fim do período, pedida em 24/12/2026.
-- Só troca trechos que ainda estão como na 0017 e na 0019; o que a Sara já tiver editado fica como está.
-- Linhas que começam com ! aparecem em destaque (cláusula que limita direito do consumidor: CDC, art. 54, § 4º).
begin;
update public.studio_term_draft set updated_at=now(),body=replace(body,
'# 8. Duração e encerramento
Este contrato vale por prazo indeterminado. Qualquer das partes pode encerrá-lo com aviso prévio de 30 dias.',
'# 8. Duração, cancelamento e multa
O plano é contratado por mês e segue mês a mês enquanto o aluno quiser continuar. O aluno pode pedir o encerramento a qualquer momento.
! Multa por cancelamento: se o aluno encerrar antes de concluir o mês contratado, paga as aulas já realizadas e uma multa de 30% sobre o valor das aulas que ainda faltam para concluir o mês.
Exemplo: no plano de R$ 250,00 com 4 aulas, quem fez 1 aula e cancela tem 3 aulas por concluir, no valor de R$ 187,50. A multa é de R$ 56,25.
Não há multa quando o encerramento acontece depois de concluído o mês contratado ou quando parte do estúdio.
[CONFIRMAR: Se o mês já estiver pago, o estúdio devolve o valor das aulas que faltam, descontada a multa.]
[CONFIRMAR: Não há multa quando o aluno precisa parar por motivo de saúde, com atestado.]
[CONFIRMAR: Contrato assinado a distância pode ser cancelado em até 7 dias da assinatura, sem multa, conforme o Código de Defesa do Consumidor.]');
commit;
