-- RQ · 015 — Vencimento por regra e controle de reajuste dos contratos (04/12/2026)
-- Rode no SQL Editor do Supabase da RQ depois do 005 a 007. Pode rodar mais de uma vez.
--
-- O contrato assinado continua travado (texto e valor original não mudam).
-- O honorário que vale hoje fica em valor_vigente, e cada reajuste ou alteração
-- entra em "alteracoes" (histórico que só cresce, nunca é apagado ou reescrito).

alter table contratos add column if not exists venc_regra   text;
alter table contratos add column if not exists indice       text;
alter table contratos add column if not exists indice_pct   numeric(7,3);
alter table contratos add column if not exists mes_base     int;
alter table contratos add column if not exists renova       boolean not null default true;
alter table contratos add column if not exists aviso_dias   int not null default 30;
alter table contratos add column if not exists valor_vigente numeric(12,2);
alter table contratos add column if not exists alteracoes   jsonb not null default '[]'::jsonb;

alter table contratos drop constraint if exists contratos_venc_regra_check;
alter table contratos add constraint contratos_venc_regra_check check (venc_regra is null or venc_regra in ('25','30','ultimo','5du'));
alter table contratos drop constraint if exists contratos_indice_check;
alter table contratos add constraint contratos_indice_check check (indice is null or indice in ('IPCA','IGP-M','INPC','fixo','negociado'));
alter table contratos drop constraint if exists contratos_mes_base_check;
alter table contratos add constraint contratos_mes_base_check check (mes_base is null or mes_base between 1 and 12);
alter table contratos drop constraint if exists contratos_aviso_check;
alter table contratos add constraint contratos_aviso_check check (aviso_dias between 0 and 365);

-- contratos antigos: regra a partir do dia numérico
update contratos set venc_regra = case when dia_venc = 25 then '25' when dia_venc >= 31 then 'ultimo' else '30' end
 where venc_regra is null;

-- histórico só cresce: ninguém apaga nem reescreve uma alteração já registrada
create or replace function contratos_hist_guarda() returns trigger language plpgsql as $$
begin
  if not (new.alteracoes @> old.alteracoes) or jsonb_array_length(new.alteracoes) < jsonb_array_length(old.alteracoes) then
    raise exception 'historico_de_alteracoes_nao_pode_ser_apagado';
  end if;
  return new;
end $$;
drop trigger if exists contratos_hist_guarda on contratos;
create trigger contratos_hist_guarda before update on contratos for each row execute function contratos_hist_guarda();

-- conferência
select 'Colunas de reajuste' as item,
       case when count(*) = 8 then 'ok' else 'FALTANDO' end as situacao
  from information_schema.columns
 where table_name = 'contratos' and column_name in ('venc_regra','indice','indice_pct','mes_base','renova','aviso_dias','valor_vigente','alteracoes')
union all
select 'Trava do histórico', case when exists(select 1 from pg_trigger where tgname = 'contratos_hist_guarda') then 'ok' else 'FALTANDO' end;
