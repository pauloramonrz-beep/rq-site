-- RQ · 016 — Histórico de 30 dias da tabela estado (10/12/2026)
-- Cada vez que um módulo interno (comercial, agenda, processos, financeiro da RQ…)
-- é gravado, a versão anterior fica guardada por 30 dias. Se algo sumir, o
-- Administrador restaura o módulo. Pode rodar mais de uma vez.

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

-- conferência
select 'Histórico de 30 dias do estado' as item,
       case when exists(select 1 from pg_trigger where tgname = 'estado_historico_trg') then 'ok' else 'FALTANDO' end as situacao;
