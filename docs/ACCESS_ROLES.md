# Requisito adicional — três níveis de acesso

Solicitação do proprietário: Jonatas terá o login Master, Sara terá o login administrativo subordinado ao Master, e os clientes terão logins individuais.

## Hierarquia e proposta de permissões

- **Master (Jonatas):** acesso integral ao sistema, operação e financeiro; controle exclusivo da concessão, alteração e revogação do perfil administrativo e de configurações críticas de acesso.
- **Administrativo (Sara):** operação do estúdio, cadastro e acompanhamento de clientes, agenda, presença, mensalidades, despesas, DRE, caixa e avisos. Não pode assumir o papel Master, modificar a identidade do Master, conceder privilégios administrativos ou bloquear o Master.
- **Cliente/aluno:** somente perfil próprio, agenda disponível, agendamentos próprios, histórico e avisos próprios; nenhuma leitura de dados privados de outros alunos ou dados administrativos/financeiros do estúdio.

A divisão detalhada de permissões operacionais acima é proposta para implementação, preservando a autonomia de Sara na gestão do estúdio. A identidade de cada conta será configurada por e-mail confirmado, sem credenciais no repositório.

## Implementação pendente

O MVP possui somente os papéis master e student. Adicionar admin por migração aditiva, sem alterar a main nem elevar privilégios automaticamente. Preservar is_master como verificação exclusiva do proprietário e adicionar uma verificação de acesso operacional que aceite master ou admin autorizados e ativos. Revisar individualmente as políticas RLS, RPCs, rotas, telas, autenticação e configurações críticas para conceder acesso operacional sem permitir escalada. Atribuição/revogação de admin deve ser auditada e protegida por autorização no servidor/banco. Manter proteção das identidades e evitar que alterações cadastrais transfiram privilégios.

## Critérios de aceite

1. Master, admin e aluno entram por contas distintas e recebem os painéis correspondentes.
2. Sara pode gerir operações e financeiro sem compartilhar credenciais do Master.
3. Admin não pode conceder privilégios, alterar a identidade do Master nem se promover.
4. Após revogação, uma sessão administrativa existente perde acesso privilegiado.
5. Alunos não conseguem consultar dados alheios ou executar funções administrativas, inclusive por chamadas diretas à API.
6. Preservar os testes de concorrência, financeiro, avisos e reservas recorrentes; acrescentar testes de isolamento e escalada de privilégios.
7. Validar o procedimento de instalação e, se houver dados existentes, migração das contas antes de publicação.

Status: requisito registrado; terceiro perfil ainda não implementado nem homologado.
