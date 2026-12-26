-- Link da TV: uma TV se conecta ao Modo TV por código de pareamento, sem login.
-- A TV guarda só um token aleatório; o banco guarda o hash dele. Só administradores e gestores pareiam ou desconectam.
-- A TV recebe somente o que o Modo TV mostra: sem honorários, sem contatos (e-mail, telefone, endereço) e sem documentos.
create table if not exists tv_telas(
  id uuid primary key default gen_random_uuid(),
  token_hash text unique not null,
  codigo text,
  codigo_expira timestamptz,
  nome text,
  pareada_em timestamptz,
  pareada_por uuid,
  ultimo_acesso timestamptz,
  revogada_em timestamptz,
  criada_em timestamptz not null default now()
);
alter table tv_telas enable row level security;
drop policy if exists tv_sel on tv_telas;
create policy tv_sel on tv_telas for select using (eh_equipe() and nivel_eq() in ('admin','gestor'));

create or replace function tv_hash(p text) returns text language sql immutable set search_path = public, extensions as $$
  select encode(extensions.digest(p, 'sha256'), 'hex')
$$;

create or replace function tv_sem_contato(a jsonb) returns jsonb language sql immutable as $$
  select coalesce((select jsonb_agg(case when jsonb_typeof(x)='object'
    then x - array['email','tel','telefone','fone','celular','whats','whatsapp','contato','contatos','endereco','cep','cpf','rg','obs','observacao','senha','senhas','acessos','banco','pix']
    else x end) from jsonb_array_elements(case when jsonb_typeof(a)='array' then a else '[]'::jsonb end) x), '[]'::jsonb)
$$;

create or replace function tv_iniciar(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare h text; t tv_telas; c text; n int := 0;
begin
  if p_token is null or length(p_token) < 32 then raise exception 'token inválido'; end if;
  delete from tv_telas where pareada_em is null and criada_em < now() - interval '1 day';
  if (select count(*) from tv_telas where pareada_em is null) > 200 then raise exception 'muitas telas aguardando'; end if;
  h := tv_hash(p_token);
  select * into t from tv_telas where token_hash = h;
  if found and t.pareada_em is not null and t.revogada_em is null then return jsonb_build_object('status','pareada','nome',t.nome); end if;
  if found and t.revogada_em is not null then delete from tv_telas where id = t.id; t := null; end if;
  if t.id is not null and t.codigo_expira > now() then return jsonb_build_object('status','pendente','codigo',t.codigo,'expira',t.codigo_expira); end if;
  loop
    c := lpad((floor(random()*1000000))::int::text, 6, '0'); n := n + 1;
    exit when not exists(select 1 from tv_telas where codigo = c and codigo_expira > now() and pareada_em is null) or n > 20;
  end loop;
  insert into tv_telas(token_hash, codigo, codigo_expira) values (h, c, now() + interval '10 minutes')
    on conflict (token_hash) do update set codigo = excluded.codigo, codigo_expira = excluded.codigo_expira;
  return jsonb_build_object('status','pendente','codigo',c,'expira',now() + interval '10 minutes');
end $$;

create or replace function tv_parear(p_codigo text, p_nome text) returns uuid
language plpgsql security definer set search_path = public as $$
declare t tv_telas;
begin
  if not (eh_equipe() and nivel_eq() in ('admin','gestor')) then raise exception 'Só administradores e gestores conectam TVs.'; end if;
  select * into t from tv_telas where codigo = regexp_replace(coalesce(p_codigo,''), '\D', '', 'g') and codigo_expira > now() and pareada_em is null;
  if not found then raise exception 'Código inválido ou vencido. Confira o número na TV.'; end if;
  update tv_telas set pareada_em = now(), pareada_por = auth.uid(), nome = coalesce(nullif(trim(p_nome),''),'TV'), codigo = null, codigo_expira = null where id = t.id;
  return t.id;
end $$;

create or replace function tv_revogar(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (eh_equipe() and nivel_eq() in ('admin','gestor')) then raise exception 'Sem permissão.'; end if;
  update tv_telas set revogada_em = now() where id = p_id;
end $$;

create or replace function tv_dados(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t tv_telas; cr jsonb; ob jsonb;
begin
  select * into t from tv_telas where token_hash = tv_hash(coalesce(p_token,'')) and pareada_em is not null and revogada_em is null;
  if not found then return jsonb_build_object('status','desconectada'); end if;
  update tv_telas set ultimo_acesso = now() where id = t.id;
  select dados into cr from estado where chave = 'crm';
  select dados into ob from estado where chave = 'onb';
  return jsonb_build_object(
    'status','ok','nome',t.nome,
    'empresas',(select coalesce(jsonb_agg(jsonb_build_object(
        'id',e.id,'razao_social',e.razao_social,'fantasia',e.fantasia,'interno',e.interno,'ativo',e.ativo,'criado_em',e.criado_em,
        'trib',coalesce(e.trib,'{}'::jsonb) - 'honorario' - 'vencDia',
        'inscricoes',jsonb_build_object('codigo',e.inscricoes->'codigo'),
        'licencas',coalesce(e.licencas,'[]'::jsonb),
        'socios',(select coalesce(jsonb_agg(jsonb_build_object('nome',s->'nome','aniversario',s->'aniversario','adm',s->'adm')),'[]'::jsonb)
                  from jsonb_array_elements(case when jsonb_typeof(e.socios)='array' then e.socios else '[]'::jsonb end) s),
        'dados',(coalesce(e.dados,'{}'::jsonb) - array['email','tel','telefone','endereco','contatos','obs','senhas','acessos','banco','pix','cpf','contrato','contratos','honorario','pastas'])
                || jsonb_build_object('trib',coalesce(e.dados->'trib','{}'::jsonb) - 'honorario' - 'vencDia')
      )),'[]'::jsonb) from empresas e where coalesce(e.ativo,true)),
    'estado',(select coalesce(jsonb_object_agg(chave,dados),'{}'::jsonb) from estado where chave in ('tasks','procT','servicos','meetings','contab','obligations','avisos','catV','procDemo','agendaSeeded','rqcV','rqCfg','revalDAS1','segRev'))
      || jsonb_build_object(
        'crm',jsonb_build_object('leads',tv_sem_contato(cr->'leads'),'certEmis',tv_sem_contato(cr->'certEmis'),'certVendas',tv_sem_contato(cr->'certVendas'),'metas',coalesce(cr->'metas','{}'::jsonb),'acoes',tv_sem_contato(cr->'acoes')),
        'onb',case when jsonb_typeof(ob)='object' then ob || jsonb_build_object('lista',tv_sem_contato(ob->'lista')) else coalesce(ob,'{}'::jsonb) end),
    'staff',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'nome',p.nome,'nivel_eq',p.nivel_eq,'setor_eq',p.setor_eq,'ativo',p.ativo,
        'extra',coalesce(p.extra,'{}'::jsonb) - array['cpf','telefone','tel','endereco','email','pix','banco','salario'])),'[]'::jsonb)
      from perfis p where p.tipo = 'equipe' and p.ativo)
  );
end $$;

revoke all on function tv_iniciar(text), tv_dados(text) from public;
grant execute on function tv_iniciar(text), tv_dados(text) to anon, authenticated;
grant execute on function tv_parear(text,text), tv_revogar(uuid) to authenticated;
