# Requisito adicional — três níveis de acesso

Solicitação do proprietário: Jonatas terá o login Master, Sara terá o login administrativo subordinado ao Master, e os clientes terão logins individuais.

## Hierarquia e proposta de permissões

- **Master (Jonatas):** acesso integral ao sistema, operação e financeiro; controle exclusivo da concessão, alteração e revogação do perfil administrativo e de configurações críticas de acesso.
- **Administrativo (Sara):** operação do estúdio, cadastro e acompanhamento de clientes, agenda, presença, mensalidades, despesas, DRE, caixa e avisos. Não pode assumir o papel Master, modificar a identidade do Master, conceder privilégios administrativos ou bloquear o Master.
- **Cliente/aluno:** somente perfil próprio, agenda disponível, agendamentos próprios, histórico e avisos próprios; nenhuma leitura de dados privados de outros alunos ou dados administrativos/financeiros do estúdio.

A divisão detalhada de permissões operacionais acima é proposta para implementação, preservando a autonomia de Sara na gestão do estúdio. A identidade de cada conta será configurada por e-mail confirmado, sem credenciais no repositório.

## Implementação e validação

A migração 0007 adiciona o perfil admin, preserva is_master e introduz is_studio_operator. O painel permite configurar e revogar o acesso administrativo por e-mail, exclusivamente pelo Master. As políticas e RPCs operacionais foram adaptadas. O teste automatizado da revisão fbd1fe90fe1427a53e1d823371a6ea15ef1fadb5 passou, incluindo revogação e isolamento do Master.

## Critérios de aceite

1. Master, admin e aluno entram por contas distintas e recebem os painéis correspondentes.
2. Sara pode gerir operações e financeiro sem compartilhar credenciais do Master.
3. Admin não pode conceder privilégios, alterar a identidade do Master nem se promover.
4. Após revogação, uma sessão administrativa existente perde acesso privilegiado.
5. Alunos não conseguem consultar dados alheios ou executar funções administrativas, inclusive por chamadas diretas à API.
6. Preservar os testes de concorrência, financeiro, avisos e reservas recorrentes; acrescentar testes de isolamento e escalada de privilégios.
7. Validar o procedimento de instalação e, se houver dados existentes, migração das contas antes de publicação.

Status: implementado e aprovado nos testes automatizados; login real, configuração das contas e homologação em dispositivo continuam pendentes.
