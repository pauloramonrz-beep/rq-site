-- =====================================================================
-- RQ CONTABILIDADE — SEGURANÇA COMPLETA (arquivo único)
-- Versão: 04/12/2026 · Banco: projeto Supabase PRÓPRIO DA RQ (nunca o da NEXIO)
--
-- COMO USAR: Supabase → SQL Editor → New query → cole TUDO → Run.
-- Pode rodar mais de uma vez: tudo usa "if not exists", "create or replace"
-- e "drop policy if exists". Nada aqui apaga clientes, documentos ou notas.
--
-- ANTES: rode schema.sql e as migrações 002 a 009 (estrutura do banco).
-- PRÉ-REQUISITO DESTE ARQUIVO: toda a equipe já ativou o aplicativo
-- autenticador. A Parte 1 bloqueia no banco quem é da equipe e ainda não
-- confirmou o código de 6 números.
--
-- O QUE CADA PARTE FAZ
--   Parte 1  Autenticador obrigatório para a equipe (política mfa_equipe)
--   Parte 2  Administrador define e cria senhas (admin_definir_senha,
--            admin_criar_usuario), com troca obrigatória no 1º login
--   Parte 3  Acessos adicionais por pessoa (acessos_extra, meus_extras,
--            tem_extra) e trava para ninguém mudar o próprio nível
--   Parte 4  Permissões por chave da tabela estado (financeiro interno,
--            revisão de segurança, ID do Google Agenda) e travas para clientes
--            em mensagens e documentos
--   Parte 4B Uploads protegidos: 25 MB por arquivo e bloqueio de arquivos
--            com código (html, svg, js, php, exe, bat, sh...)
--   Parte 4C Histórico de 30 dias da tabela estado (estado_historico) e
--            função estado_restaurar(id), só para o Administrador
--   Parte 5  Conferência final: uma tabela em que todas as linhas dizem "ok"
-- =====================================================================

-- ---------------------------------------------------------------------
-- PARTE 1 — Autenticador obrigatório para a equipe no banco
-- ---------------------------------------------------------------------
-- BLOCO 2 — Exigir a verificação em duas etapas da EQUIPE também no banco.
-- Só rode DEPOIS que todas as pessoas da equipe tiverem ativado o código
-- no celular (o painel já pede isso no primeiro login).
-- Clientes do portal não são afetados.
-- A tabela "perfis" fica de fora de propósito: o painel precisa ler o
-- perfil antes de pedir o código.
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['empresas','documentos','mensagens','notificacoes','nfse','lgpd_solicitacoes',
                           'incidentes','estado','empresa_usuarios','faturas','contratos','financeiro']
  loop
    if to_regclass('public.'||t) is not null then
      execute format('drop policy if exists mfa_equipe on public.%I', t);
      execute format($p$create policy mfa_equipe on public.%I as restrictive for all to authenticated
                        using (not eh_equipe() or coalesce(auth.jwt()->>'aal','') = 'aal2')
                        with check (not eh_equipe() or coalesce(auth.jwt()->>'aal','') = 'aal2')$p$, t);
    end if;
  end loop;
end $$;


-- =====================================================================


-- ---------------------------------------------------------------------
-- PARTE 2 — Administrador define e cria senhas (equipe e clientes)
-- ---------------------------------------------------------------------
create extension if not exists pgcrypto with schema extensions;

-- 1) Definir/trocar a senha de um usuário que já existe
create or replace function admin_definir_senha(p_usuario uuid, p_senha text, p_trocar boolean default true)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare em text;
begin
  if coalesce(nivel_eq()::text, '') <> 'admin' then raise exception 'sem_permissao'; end if;
  if length(coalesce(p_senha, '')) < 8 then raise exception 'senha_curta'; end if;
  select email into em from auth.users where id = p_usuario;
  if em is null then raise exception 'usuario_nao_encontrado'; end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_senha, extensions.gen_salt('bf')),
         email_confirmed_at = coalesce(email_confirmed_at, now()),
         raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('trocar_senha', p_trocar),
         banned_until = null,
         updated_at = now()
   where id = p_usuario;
  perform registrar_acesso(null, 'Definiu a senha de um usuário', em);
end $$;

-- 2) Criar um usuário já com senha (sem depender do e-mail de convite).
--    Se o e-mail já existir, só define a senha. Devolve o id do usuário.
create or replace function admin_criar_usuario(p_email text, p_nome text, p_senha text, p_trocar boolean default true)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid; em text := lower(trim(p_email));
begin
  if coalesce(nivel_eq()::text, '') <> 'admin' then raise exception 'sem_permissao'; end if;
  if length(coalesce(p_senha, '')) < 8 then raise exception 'senha_curta'; end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'email_invalido'; end if;
  select id into uid from auth.users where lower(email) = em;
  if uid is not null then
    perform admin_definir_senha(uid, p_senha, p_trocar);
    if coalesce(p_nome, '') <> '' then update perfis set nome = p_nome where id = uid; end if;
    return uid;
  end if;
  uid := gen_random_uuid();
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', em,
          extensions.crypt(p_senha, extensions.gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}'::jsonb,
          jsonb_build_object('nome', coalesce(nullif(p_nome, ''), split_part(em, '@', 1)), 'trocar_senha', p_trocar),
          now(), now(), '', '', '', '');
  insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid::text, uid,
          jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true),
          'email', now(), now(), now());
  perform registrar_acesso(null, 'Criou usuário com senha', em);
  return uid;   -- o perfil é criado pelo gatilho ao_criar_usuario
end $$;

revoke all on function admin_definir_senha(uuid, text, boolean) from public, anon;
revoke all on function admin_criar_usuario(text, text, text, boolean) from public, anon;
grant execute on function admin_definir_senha(uuid, text, boolean) to authenticated;
grant execute on function admin_criar_usuario(text, text, text, boolean) to authenticated;


-- ---------------------------------------------------------------------
-- PARTE 3 — Acessos adicionais por pessoa da equipe
-- ---------------------------------------------------------------------
alter table perfis add column if not exists acessos_extra text[] not null default '{}';

create or replace function meus_extras() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce((select acessos_extra from perfis where id = auth.uid() and ativo), '{}'::text[])
$$;

create or replace function tem_extra(k text) returns boolean
language sql stable security definer set search_path = public as $$
  select k = any(meus_extras())
$$;
grant execute on function meus_extras() to authenticated;
grant execute on function tem_extra(text) to authenticated;

-- a pessoa pode editar o próprio perfil (nome, telefone...), mas não os próprios acessos
drop policy if exists perfis_upd_self on perfis;
create policy perfis_upd_self on perfis for update using (id = auth.uid())
  with check (id = auth.uid() and tipo = meu_tipo()
              and nivel_eq is not distinct from nivel_eq()
              and acessos_extra is not distinct from meus_extras());

-- "Ver todos os clientes": além de admin e gestor, quem tiver o acesso adicional
create or replace function equipe_ve_empresa(e uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select eh_equipe() and (nivel_eq() in ('admin','gestor') or tem_extra('todos_clientes')
     or exists(select 1 from carteira c where c.empresa_id = e and c.usuario_id = auth.uid()))
$$;

-- "Financeiro, contratos e notas da RQ"
drop policy if exists ct_eq on contratos;
create policy ct_eq on contratos for all
  using (equipe_ve_empresa(empresa_id) and (nivel_eq() in ('admin','gestor') or tem_extra('contratos')))
  with check (equipe_ve_empresa(empresa_id) and (nivel_eq() in ('admin','gestor') or tem_extra('contratos')));
drop policy if exists ft_eq on faturas;
create policy ft_eq on faturas for all
  using (equipe_ve_empresa(empresa_id) and (nivel_eq() in ('admin','gestor') or tem_extra('contratos')))
  with check (equipe_ve_empresa(empresa_id) and (nivel_eq() in ('admin','gestor') or tem_extra('contratos')));

-- "Registro de acessos"
create or replace function acessos_recentes(p_limite int default 2000)
returns table (em timestamptz, nome text, tipo text, nivel text, empresa uuid, acao text, alvo text, ip inet)
language sql stable security definer set search_path = public as $$
  select a.em, coalesce(p.nome, '—'), coalesce(p.tipo, '—'), coalesce(p.nivel_eq::text, ''), a.empresa_id, a.acao, a.alvo, a.ip
    from acessos a left join perfis p on p.id = a.usuario_id
   where nivel_eq() in ('admin','gestor') or tem_extra('acessos')
   order by a.em desc limit p_limite
$$;
grant execute on function acessos_recentes(int) to authenticated;


-- ---------------------------------------------------------------------
-- PARTE 4 — Permissões por módulo interno e travas para clientes
-- ---------------------------------------------------------------------
create or replace function estado_ler(k text) returns boolean
language sql stable security definer set search_path = public as $$
  select eh_equipe() and case k
    when 'finRqint' then nivel_eq() in ('admin','gestor') or tem_extra('contratos')
    when 'rqHon'    then nivel_eq() in ('admin','gestor') or tem_extra('contratos')
    when 'segRev'   then nivel_eq() = 'admin'
    else true end
$$;
create or replace function estado_gravar(k text) returns boolean
language sql stable security definer set search_path = public as $$
  select estado_ler(k) and (k <> 'gcalClientId' or nivel_eq() = 'admin')
$$;
grant execute on function estado_ler(text) to authenticated;
grant execute on function estado_gravar(text) to authenticated;

drop policy if exists estado_eq  on estado;
drop policy if exists estado_sel on estado;
drop policy if exists estado_ins on estado;
drop policy if exists estado_upd on estado;
drop policy if exists estado_del on estado;
create policy estado_sel on estado for select using (estado_ler(chave));
create policy estado_ins on estado for insert with check (estado_gravar(chave));
create policy estado_upd on estado for update using (estado_gravar(chave)) with check (estado_gravar(chave));
create policy estado_del on estado for delete using (estado_gravar(chave));

-- 2) Mensagens: o cliente só pode marcar como lida.
--    Não consegue reescrever o texto, o autor ou a data de nenhuma mensagem (nem as da equipe).
create or replace function trava_msg_cliente() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not eh_equipe() then
    new.empresa_id := old.empresa_id; new.de := old.de; new.autor := old.autor;
    new.texto := old.texto; new.em := old.em;
  end if;
  return new;
end $$;
drop trigger if exists trava_msg_cliente on mensagens;
create trigger trava_msg_cliente before update on mensagens for each row execute function trava_msg_cliente();

-- 3) Documentos enviados pela equipe (guias, declarações): o cliente pode marcar como visto
--    e informar pagamento, mas não muda valor, vencimento, título, arquivo nem apaga.
create or replace function trava_doc_cliente() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not eh_equipe() and old.enviado_por is distinct from auth.uid() then
    new.empresa_id := old.empresa_id; new.setor := old.setor; new.tipo := old.tipo; new.titulo := old.titulo;
    new.competencia := old.competencia; new.vencimento := old.vencimento; new.valor := old.valor;
    new.storage_path := old.storage_path; new.hash_sha256 := old.hash_sha256; new.enviado_por := old.enviado_por;
    new.enviado_em := old.enviado_em; new.nome_arquivo := old.nome_arquivo; new.tamanho := old.tamanho;
    new.excluido_em := old.excluido_em;
  end if;
  return new;
end $$;
drop trigger if exists trava_doc_cliente on documentos;
create trigger trava_doc_cliente before update on documentos for each row execute function trava_doc_cliente();


-- ---------------------------------------------------------------------
-- PARTE 4B — Uploads protegidos (014): limite de 25 MB e bloqueio de arquivos com código
-- ---------------------------------------------------------------------
update storage.buckets set file_size_limit = 26214400 where id = 'documentos';
drop policy if exists sto_bloqueia_ext on storage.objects;
create policy sto_bloqueia_ext on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'documentos'
              or lower(name) !~ '\.(html?|xhtml|svg|js|mjs|php|exe|msi|bat|cmd|com|scr|sh|ps1|vbs|jar|apk)$');

-- ---------------------------------------------------------------------
-- PARTE 4C — Histórico de 30 dias da tabela estado
-- ---------------------------------------------------------------------
create table if not exists estado_historico (
  id            bigserial primary key,
  chave         text not null,
  dados         jsonb not null,
  atualizado_em timestamptz,
  atualizado_por uuid,
  guardado_em   timestamptz not null default now()
);
create index if not exists estado_historico_chave_idx on estado_historico (chave, guardado_em desc);
alter table estado_historico enable row level security;
drop policy if exists esth_sel on estado_historico;
create policy esth_sel on estado_historico for select using (nivel_eq() = 'admin');
revoke insert, update, delete on estado_historico from authenticated, anon;
grant select on estado_historico to authenticated;

create or replace function estado_guarda_historico() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' or old.dados is distinct from new.dados then
    insert into estado_historico (chave, dados, atualizado_em, atualizado_por)
    values (old.chave, old.dados, old.atualizado_em, old.atualizado_por);
  end if;
  delete from estado_historico where guardado_em < now() - interval '30 days';
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
drop trigger if exists estado_historico_trg on estado;
create trigger estado_historico_trg before update or delete on estado
  for each row execute function estado_guarda_historico();

-- Restaurar uma versão (só Administrador). A versão atual também vai para o histórico.
create or replace function estado_restaurar(p_id bigint) returns text
language plpgsql security definer set search_path = public as $$
declare h estado_historico;
begin
  if nivel_eq() is distinct from 'admin' then raise exception 'somente_administrador'; end if;
  select * into h from estado_historico where id = p_id;
  if not found then raise exception 'versao_nao_encontrada'; end if;
  update estado set dados = h.dados, atualizado_em = now(), atualizado_por = auth.uid() where chave = h.chave;
  if not found then insert into estado (chave, dados) values (h.chave, h.dados); end if;
  return 'Módulo "' || h.chave || '" restaurado para a versão de ' || to_char(h.guardado_em at time zone 'America/Manaus', 'DD/MM/YYYY HH24:MI');
end $$;
revoke all on function estado_restaurar(bigint) from public, anon;
grant execute on function estado_restaurar(bigint) to authenticated;


-- ---------------------------------------------------------------------
-- PARTE 5 — Conferência final (aparece uma tabela: todas as linhas devem dizer "ok")
-- ---------------------------------------------------------------------
select 'Funções de senha'            as item, case when count(*) = 2 then 'ok' else 'FALTANDO' end as situacao
  from pg_proc where proname in ('admin_definir_senha','admin_criar_usuario')
union all
select 'Coluna acessos_extra', case when exists(select 1 from information_schema.columns where table_name='perfis' and column_name='acessos_extra') then 'ok' else 'FALTANDO' end
union all
select 'Políticas da tabela estado', case when count(*) = 4 then 'ok' else 'FALTANDO' end
  from pg_policies where tablename = 'estado' and policyname in ('estado_sel','estado_ins','estado_upd','estado_del')
union all
select 'Autenticador da equipe no banco', case when count(*) >= 8 then 'ok (' || count(*) || ' tabelas)' else 'FALTANDO' end
  from pg_policies where policyname = 'mfa_equipe'
union all
select 'Travas de mensagens e guias', case when count(*) = 2 then 'ok' else 'FALTANDO' end
  from pg_trigger where tgname in ('trava_msg_cliente','trava_doc_cliente')
union all
select 'Promover equipe só pelo Administrador', case when exists(select 1 from pg_proc where proname='promover_equipe') then 'ok' else 'FALTANDO' end
union all
select 'RLS ligada em todas as tabelas', case when count(*) = 0 then 'ok' else count(*)::text || ' tabela(s) sem RLS' end
  from pg_tables where schemaname = 'public' and not rowsecurity
union all
select 'Histórico de 30 dias do estado', case when exists(select 1 from pg_trigger where tgname = 'estado_historico_trg') then 'ok' else 'FALTANDO' end
union all
select 'Uploads protegidos', case when exists(select 1 from pg_policies where policyname='sto_bloqueia_ext') and exists(select 1 from storage.buckets where id='documentos' and file_size_limit=26214400) then 'ok' else 'FALTANDO' end
union all
select 'Equipe sem autenticador ativo', case when count(*) = 0 then 'ok' else count(*)::text || ' pessoa(s) sem autenticador' end
  from perfis p where p.tipo = 'equipe' and p.ativo
   and not exists(select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified');
