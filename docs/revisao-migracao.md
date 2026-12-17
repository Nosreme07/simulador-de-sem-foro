# Revisão da migração — dezembro de 2026
Comparação estática dos repositórios Flutter (0c3ce74) e Web (4bb0d36), com validações manuais informadas pelo responsável. Não constitui auditoria de produção.
- Acervo: cadastro, filtros, detalhes, mapa e grupos migrados; atalho direto para Programação incluído nesta revisão. Pendentes: renomear/excluir subáreas e gerenciamento dedicado de vínculos.
- Programação: planos, duplicação, exclusão, agendamento, importação, observações, motivo de edição e PDF migrados; renomeio de planos regulares com atualização de agendamentos incluído nesta revisão. Pendentes: edição individual de horários já cadastrados (atualmente remover e adicionar), revisão de configurações visuais legadas por plano.
- Simulador: rede, offsets, tempos locais, relógio, mapa e posições migrados, com integração aos editores oficiais. Validar atualização de redes já abertas por outros usuários.
- Painel: indicadores reais e pendências, validado pelo responsável.
- Usuários: interface e código de Cloud Function disponíveis; publicação, autorização administrativa e validação do controle de acesso ainda pendentes. Não alterar regras nem publicar funções nesta revisão.
- Segurança: manter separação ADMIN/OPERADOR. Confirmar regras efetivamente publicadas e testar permissões no emulador antes de produção.
