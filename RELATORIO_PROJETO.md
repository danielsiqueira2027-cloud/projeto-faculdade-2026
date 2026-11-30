# Relatório de Apoio para Apresentação — ClickServiço (TCC)

## 1. O que é o projeto
- Plataforma web desenvolvida para o Trabalho de Conclusão de Curso (TCC) com o objetivo de conectar clientes a profissionais da construção civil e reparos.
- Resolve a dificuldade de encontrar prestadores qualificados e confiáveis, reunindo busca, solicitação de orçamentos, chat e avaliações em um só canal.

## 2. Linguagem e framework
- **TypeScript:** adiciona tipagem estática ao JavaScript, reduzindo erros em execução e facilitando a manutenção do código.
- **Next.js 16 (com React 19):** framework fullstack que unifica front-end e back-end, oferecendo alta performance com renderização no servidor (SSR), Server Actions e o novo React Compiler.

## 3. Banco de dados
- **Tipo:** relacional SQL (PostgreSQL).
- **Hospedagem:** hospedado na nuvem pela plataforma Supabase.
- **ORM:** Prisma ORM, responsável por mapear o banco e permitir consultas tipadas em TypeScript.
- **Principais tabelas:**
  - `users`, `clients` e `professionals`: cadastro de contas e diferenciação de papéis entre clientes e prestadores.
  - `categories` e `services`: organização das especialidades e catálogo de serviços oferecidos.
  - `orders`: pedidos de orçamento e contratação com controle de status (Pendente, Em Andamento, Concluído, Cancelado).
  - `appointments`: agendamento de visitas técnicas e datas combinadas entre as partes.
  - `chat_rooms` e `chat_messages`: salas e histórico de mensagens de chat vinculadas aos pedidos.
  - `reviews` e `testimonials`: avaliações com notas de 1 a 5 e depoimentos sobre os serviços prestados.

## 4. Autenticação e segurança
- **Login de Usuários:** gerenciado via Supabase Auth para clientes e profissionais.
- **Login de Administradores:** gerenciado de forma separada pelo NextAuth (Auth.js) com hash de senha `bcryptjs`.
- **Proteção de Rotas:** implementada no arquivo `middleware.ts`, bloqueando acessos não autorizados:
  - Rotas `/dashboard`, `/cliente` e `/chat` exigem sessão ativa no Supabase (redirecionam para `/login`).
  - Rotas `/admin` exigem perfil de administrador validado no NextAuth (redirecionam para `/auth/login`).
- **Segurança de Dados Pessoais (LGPD):** o CPF dos profissionais é protegido no banco com criptografia AES-256-GCM e hash HMAC-SHA256 para evitar duplicidade.

## 5. Bibliotecas e serviços externos
- **Tailwind CSS e shadcn/ui:** estilização utilitária e componentes de interface modernos, acessíveis e responsivos.
- **Lucide React:** pacote de ícones vetoriais padronizados para navegação e botões.
- **Supabase Storage:** armazenamento em nuvem para fotos de perfil, fotos de serviços, imagens de pedidos e anexos de chat.
- **Nodemailer:** serviço para envio de e-mails transacionais (como recuperação e redefinição de senha).
- **APIs de Consulta (BrasilAPI e IBGE):** integração para validação e preenchimento de endereços, estados e municípios brasileiros.
- **bcryptjs:** geração e conferência segura de senhas criptografadas.

## 6. Hospedagem e deploy
- **Aplicação (Front-end e Back-end):** hospedada e executada na nuvem na Vercel (conforme indicado no README).
- **Banco de Dados e Arquivos:** hospedados nos serviços gerenciados de PostgreSQL e Storage do Supabase.
- **Publicação:** deploy contínuo integrado ao GitHub, gerando novas versões a cada publicação no branch principal.

## 7. Como foi desenvolvido
- **Organização do Projeto:** estrutura com páginas e regras em `src/`, componentes reutilizáveis de interface e modelagem de dados em `prisma/`.
- **Controle de Versão (Git e GitHub):** versionamento com histórico de commits, organização de trabalho em branches e revisões via Pull Requests.
- **Migrations do Prisma:** versionamento de alterações na estrutura do banco de dados por arquivos SQL rastreáveis na pasta `prisma/migrations`.
- **Qualidade e Padronização:** uso do ESLint (`eslint-config-next`) para identificar erros de sintaxe e manter boas práticas de código.
- **Automação de Manutenção:** workflow agendado no GitHub Actions para manter o banco de dados do Supabase ativo no plano gratuito.
