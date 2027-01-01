# Homologação no Cloudflare Workers

## Escopo aprovado
Hospedar o Pilates em um Worker novo e independente, na conta Cloudflare existente do proprietário. Não modificar Workers, D1, KV, DNS ou outros recursos da Zorzi Immigration. O banco PostgreSQL do Pilates permanece no Supabase de homologação, com as sete migrações aplicadas. Não usar o banco da outra empresa nem migrar dados.

## Conectar pelo painel
1. Abra https://dash.cloudflare.com/ e escolha a conta existente.
2. Em Workers & Pages, crie uma aplicação independente (nome sugerido: sara-zorzi-pilates-homologacao) e conecte o GitHub. Autorize exclusivamente o repositório privado zorziimmigration/sarazorzi-pilates.
3. Selecione a branch chatgpt/financeiro-dre para este Worker de homologação. Não autorize deploy de main nem mescle PRs automáticos sem revisão.
4. Revise a configuração do framework gerada pelo Cloudflare. A recomendação atual para uma nova integração Next.js é vinext; OpenNext é alternativa se houver incompatibilidade. Este repositório ainda não possui adaptador Cloudflare validado. Não considere um build Next.js convencional suficiente para validar o runtime Workers.
5. Configure NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY (chave publishable do projeto de homologação, não service_role) e NEXT_PUBLIC_APP_URL nos ambientes de build e runtime conforme necessário. Obtenha os valores diretamente no painel Supabase do projeto sara-zorzi-pilates-homologacao.
6. Verifique os limites do plano gratuito antes da publicação. Não contratar serviços pagos sem autorização.
7. Proteja o ambiente com Cloudflare Access antes de permitir dados reais ou compartilhar o endereço. Configure somente identidades de teste autorizadas. Não vincule domínios da Zorzi Immigration.

## Verificações obrigatórias
- Instalação de dependências reproduzível e lockfile revisado.
- Build específico do Workers e execução no runtime local ou em homologação.
- Compatibilidade de src/proxy.ts, cookies, Server Actions, Supabase SSR e cache de páginas autenticadas.
- Teste de ausência de acesso entre perfis e sessão revogada.
- Configuração de Site URL e modelo de e-mail OTP no Supabase, após confirmação do endereço de homologação.
- Login Master e administrador em sessões separadas, aluno fictício, reservas, notificações internas, agenda e financeiro.
- Revisão dos alertas de segurança do Supabase, incluindo as views do aluno e a enumeração de e-mails.
- Teste em celular. Sem publicação comercial ou uso de clientes reais antes da aprovação.

## Referências oficiais
- https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/
- https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/
- https://developers.cloudflare.com/workers/ci-cd/builds/configuration/
- https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/
- https://developers.cloudflare.com/workers/previews/get-started/

Status: configuração de implantação documentada; autorização da conta Cloudflare, build no runtime Workers, link e homologação ainda pendentes.
