# RQ Contabilidade Empresarial — site, portal do cliente e painel da equipe

Sistema da RQ (Manaus/AM), cópia funcional do sistema da NEXIO (versão de 01/12/2026), com a identidade, os dados e as regras da RQ. **Nada da NEXIO fica aqui:** banco, chaves, CNPJ, contatos, planos e textos foram trocados ou removidos.

| Caminho | O que é |
| --- | --- |
| `/` | Site institucional da RQ |
| `/portal/` | Portal do cliente (login real pelo Supabase da RQ) · `/portal/demo/` é a demonstração sem banco |
| `/admin/` | Painel da equipe · `/admin/?demo=1` é a demonstração sem banco |
| `/contrato/`, `/termos/`, `/privacidade/`, `/financeiro/` | Assinatura de contrato, termos, LGPD e financeiro do cliente |
| `backend/` | Migrações do Supabase (rodar na ordem), serviço de notas PHP e `SEGURANCA.md` |
| `assets/rq-consult.js` | Consultoria (exclusivo da RQ), usado pelo painel e pelo portal |

## O que é próprio da RQ (não existe na NEXIO)
- **Consultoria:** contador responsável, números do mês com comentário, monitor do Simples (faixa, sublimite, Fator R), atas com plano de ação no portal, estudos, recomendações e quadro do ciclo consultivo por consultor.
- **Catálogo de obrigações** para Simples, Presumido e Real, incluindo EFD-Contribuições, EFD ICMS/IPI, ECD, ECF, LALUR, DCTFWeb, Reinf, eSocial, informes de rendimentos, IRPJ/CSLL, PIS/COFINS, ICMS e ISS Manaus, mais o ciclo consultivo.
- **Serviço contratado com honorário livre:** BPO Prata, Ouro e Diamante; sem MEI.
- **Vencimentos e reajustes (`assets/rq-regras.js`):** dia 25, dia 30, último dia ou 5º dia útil (feriados nacionais, do Amazonas e de Manaus); índice e mês-base por contrato; tela de Reajustes (individual e em lote), alteração de honorário com motivo, histórico, alertas no Painel e na Agenda e relatório de contratos.
- **Métricas da RQ (Leads e vendas):** volume, recorrência total × meta de R$ 60 mil, churn e recorrência líquida, eventuais, canais, hunter × farmer e comissão do vendedor (5%, configurável) com bônus e lançamento em contas a pagar.
- **Tempo × honorário fixo:** nos indicadores de Processos, quanto cada cliente paga por hora de trabalho.

## Antes de publicar
1. Criar o **projeto Supabase da RQ** e preencher `URL` e `KEY` em `assets/auth.js`. Enquanto estiver vazio, só os modos de demonstração funcionam.
2. Rodar `backend/schema.sql`, as migrações `002` a `009` e a `015` (vencimentos e reajustes), nesta ordem. Por último, depois que toda a equipe ativar o autenticador, rodar `backend/RQ_seguranca_completa.sql`: ele junta 010 a 014 e o histórico de 30 dias da tabela `estado` (016), e termina com a conferência, em que todas as linhas devem dizer "ok".
3. Google Agenda: criar o cliente OAuth na conta Google da RQ e colar o ID em Reuniões e atas → Ligar Google Agenda.
4. Guardar em tabelas próprias, com RLS, os dados de Consultoria. Hoje ficam no `estado` (só a equipe) e o cliente precisa ler a parte dele.
5. Serviço de notas em `api.rqcontabilidade.com.br`, com pasta `rq_nfse_dados` e chave próprias. Testar primeiro no ambiente de testes da Receita.
6. Completar as regras de NFS-e e IBS/CBS para **Lucro Presumido e Real**. Hoje o serviço bloqueia o regime normal em produção.
7. Preencher **CNPJ da RQ**, **encarregado LGPD** e o **modelo de contrato da RQ** (painel → Contratos → Modelo).
8. Só criar o arquivo `CNAME` (rqcontabilidade.com.br) quando o novo site for aprovado. Não mexer nos registros MX.
9. Testar (Playwright), atualizar a versão `?v=AAAAMMDDHHMM` dos scripts, depois fazer commit e push.
