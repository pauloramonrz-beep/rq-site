# Segurança e privacidade — Portal e Painel da RQ Contabilidade

> Documento da **versão real** (Supabase + serviço de notas na HostGator). Descreve o que o sistema **de fato** faz. Revisar a cada mudança de arquitetura.
> Situação: planejado em 26/11/2026, a confirmar na implantação.

## 1. Onde cada dado fica
| Dado | Onde fica | Quem acessa |
| --- | --- | --- |
| Cadastro de clientes, documentos (metadados), mensagens, notas, faturas, registro de acessos | Supabase da RQ (Postgres), projeto **separado** do da NEXIO | Cada tabela com RLS: cliente só vê a própria empresa; equipe conforme o nível |
| Arquivos (PDF, XML, imagens) | Supabase Storage, bucket **privado** | Download só por link temporário assinado, gerado depois da checagem de permissão |
| **Certificado A1 (.pfx) e senha** | **Cofre do serviço de notas na HostGator**: pasta `rq_nfse_dados/certs/<empresa>.enc`, **fora do `public_html`**, criptografada com AES-256-GCM | Só o serviço `api.php`, em memória, para assinar a nota. Nunca fica no Supabase, no repositório ou no navegador |
| Chave do cofre (`chave.bin`) | `rq_nfse_dados/` na HostGator | Só o serviço. Backup **separado** dos certificados (ver item 4) |
| Metadados do certificado (titular, CNPJ, validade) | Tabela `certificados` no Supabase | Titular da empresa e equipe |
| Numeração das DPS | `rq_nfse_dados/seq/`, com trava de arquivo | Só o serviço |

A RQ **não** usa a mesma pasta, chave ou banco da NEXIO. Se as duas ficarem na mesma conta da HostGator, cada uma tem o seu subdomínio (`api.rqcontabilidade.com.br` × `api.nexioic.com.br`), a sua pasta de dados e a sua chave.

> Diferença encontrada na NEXIO: o `SEGURANCA.md` e os comentários do `schema.sql` de lá dizem “Supabase Vault / Edge Function”, mas o código (`backend/nfse-api/api.php`) guarda o certificado no cofre da HostGator (`nexio_nfse_dados`). Corrigir a documentação da NEXIO também.

## 2. Certificado digital A1
- **Envio:** o arquivo e a senha vão do navegador **direto** para o `api.php` (HTTPS). O serviço confere se o CNPJ do certificado é o da empresa e se está válido, criptografa e guarda. Do certificado, o Supabase recebe só o nome do titular e a validade.
- **Quem envia ou troca:** Titular da empresa (portal) e Administrador da RQ (painel).
- **Remoção:** Titular ou Administrador; o arquivo criptografado é apagado do cofre.
- **Download (pedido do Paulo, 26/11/2026 — a confirmar):** ação `cert_baixar` no serviço, com estas travas:
  1. só **Titular** e **Administrador**;
  2. confirmação em dois passos: senha de login de novo + código enviado por e-mail;
  3. devolve o **.pfx original**, que continua protegido pela senha dele;
  4. cada download fica no **registro de acessos** e gera e-mail de aviso ao Titular;
  5. limite de tentativas e link de uso único.
  Pendente decidir: se a **senha** do certificado também pode ser exibida (proposta: não exibir; quem baixa precisa saber a senha).
- **Validade:** aviso 30 dias antes do vencimento no painel (Licenças e certificados) e no portal.

## 3. Login e níveis
- Supabase Auth com e-mail e senha, convite e recuperação por e-mail. O sistema nunca digita senhas pelo usuário.
- Níveis do cliente: Titular, Financeiro, RH/Pessoal, Emissor de notas, Consulta.
- Níveis da equipe: Administrador, Gestor de setor, Analista, Atendimento/Comercial, Assistente/Estagiário, com permissões por módulo.
- A equipe pode abrir o portal de um cliente em **modo de visualização**: nada é gravado, exceto notas fiscais.

## 4. Backups
- Supabase: backup diário do plano contratado + exportação semanal.
- `rq_nfse_dados/`: cópia semanal **criptografada** para fora da HostGator (ex.: OneDrive da RQ), com a `chave.bin` guardada **em local diferente** dos certificados. Sem a chave, os certificados não abrem.

## 5. Registro de acessos (imutável)
- Tabela `acessos` somente-inserção: políticas sem UPDATE/DELETE + gatilho que bloqueia alteração. Mudança só com autorização explícita do Paulo.
- Registra: entrou, abriu, baixou, enviou, excluiu, moveu, mudou status, emitiu ou cancelou nota, baixou ou trocou certificado.

## 6. Avisos e e-mails
- Avisos **só pelo portal e por e-mail** (SMTP da HostGator, remetente do domínio da RQ). Sem WhatsApp automático.
- Contratos enviados pela equipe com cópia para o e-mail oficial da RQ.

## 7. LGPD
- Encarregado (DPO) da RQ: **a definir**. Termos e política de privacidade com aceite registrado.
- Solicitações do titular (acesso, correção, exclusão) pelo portal, com prazo de resposta controlado no painel.
- Dados de clientes **nunca** no repositório público (só código e dados fictícios de teste).

## 8. Publicação
- Antes de publicar: testes automatizados (Playwright) com dados simulados, versão nos scripts (`?v=AAAAMMDDHHMM`), depois commit e push.
- Ações destrutivas ou que mexem em contas pedem confirmação do Paulo.
