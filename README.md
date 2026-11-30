# Granjas

App de celular das granjas (São Brás; depois N. Sra. do Carmo): livro de ração e pedido semanal, conferência dos silos, romaneio e livro do dia, escala de folga.

- Abre pelo link do GitHub Pages; instala com "Adicionar à tela inicial".
- Funciona sem internet e envia quando voltar o sinal.
- Dados compartilhados no Supabase (tabela `registros`, criada com `supabase.sql`).

## Leitura da foto do romaneio (opcional)

Função `supabase/functions/ler-romaneio/index.ts` (usa a API da Anthropic, custo por foto).
1. Criar chave em platform.claude.com (API Keys) e colocar crédito.
2. Supabase > Edge Functions > Secrets: `ANTHROPIC_API_KEY` e `FOTO_CODIGO` (código inventado, digitado uma vez no celular).
3. Supabase > Edge Functions > Deploy new function > editor: nome `ler-romaneio`, colar o arquivo, Deploy; desligar "Verify JWT".
