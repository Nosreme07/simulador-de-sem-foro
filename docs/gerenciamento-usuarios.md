# Gerenciamento de operadores — implantação
O frontend usa a callable manageOperator em us-central1. Não há credenciais administrativas no navegador.
Antes de habilitar: revisar as regras reais do Firestore do projeto compartilhado com Flutter. Impedir clientes de criar/alterar/excluir usuarios ou adminUserLocks (inclusive autoelevação), permitir leitura própria e listagem administrativa conforme necessidade, exigir perfil ativo nas demais coleções. Não publicar regras substitutas sem revisar as existentes. O cadastro legado Flutter precisa migrar para a callable antes de bloquear suas escritas.
A partir da raiz, com Firebase CLI autenticada e projeto Blaze:
- cd functions; npm install; npm test; cd ..
- firebase deploy --only functions:manageOperator --project simulador-ae376
Provisionar claim manageUsers:true somente em contas administrativas verificadas por meio do Admin SDK em ambiente confiável, preservando claims existentes. Renovar token ou entrar novamente. Não conceder a operadores.
A função protege contas administrativas e permite somente criar, editar nome, inativar, reativar, redefinir senha e excluir operadores. Alteração de perfil e e-mail ficam para auditoria posterior. Senhas não são gravadas no Firestore. Não há troca obrigatória no primeiro login nesta versão.
Auth e Firestore não compartilham transações: falhas parciais deixam adminUserLocks para revisão manual; conferir ambos antes de remover bloqueio. Não permitir acesso de clientes à coleção. Validar em ambiente de teste antes de disponibilizar. Não foi feito deploy por este commit.
