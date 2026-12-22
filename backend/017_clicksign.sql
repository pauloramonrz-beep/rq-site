-- RQ · migração 017 · assinatura de contratos pelo Clicksign (21/12/2026)
alter table contratos add column if not exists assinatura_via text not null default 'portal' check (assinatura_via in ('portal','clicksign','externa'));
alter table contratos add column if not exists clicksign_envelope text;
alter table contratos add column if not exists clicksign_status text;
alter table contratos add column if not exists clicksign_signatario text;
create index if not exists contratos_clicksign on contratos(clicksign_envelope) where clicksign_envelope is not null;

-- contrato enviado pelo Clicksign não pode ser assinado pelo link próprio do portal
create or replace function contratos_so_clicksign() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and old.assinatura_via = 'clicksign' and new.status = 'assinado' and old.status <> 'assinado'
     and coalesce(new.clicksign_status,'') not in ('closed','finished') then
    raise exception 'contrato_assinado_pelo_clicksign';
  end if;
  return new;
end $$;
drop trigger if exists contratos_so_clicksign on contratos;
create trigger contratos_so_clicksign before update on contratos for each row execute function contratos_so_clicksign();

select 'Clicksign: colunas' as item, case when exists(select 1 from information_schema.columns where table_name='contratos' and column_name='clicksign_envelope') then 'ok' else 'FALTANDO' end as situacao
union all
select 'Clicksign: trava do link próprio', case when exists(select 1 from pg_trigger where tgname='contratos_so_clicksign') then 'ok' else 'FALTANDO' end;
