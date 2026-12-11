# Migração Flutter → Web

Etapa inicial: autenticação Firebase, acesso condicionado ao perfil existente, painel e consulta somente leitura do acervo. Nenhuma escrita nas coleções de produção. Cadastro público desativado. Os arquivos gerenciados do Lovable/Supabase foram preservados; as rotas de autenticação não os utilizam mais.

Antes de publicar: executar `bun install` (atualiza bun.lock), `bun run build` e `bun run test`. Conferir domínios autorizados no Firebase Authentication e regras do Firestore. Não liberar regras públicas. Validar acesso com usuário existente, recuperação de senha e consulta do acervo. Programação, simulação, edição e administração de usuários ainda não migradas.
