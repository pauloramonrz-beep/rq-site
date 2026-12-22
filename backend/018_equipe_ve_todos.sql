-- =====================================================================
-- 018 — Toda a equipe ativa vê todos os clientes (decisão do administrador, 22/12/2026)
-- Aplicado no Supabase (projeto RQ Contabilidade SP). Inclui a base de "acessos adicionais" do 012.
-- Contratos, faturas e registro de acessos continuam restritos (admin/gestor ou acesso adicional).
-- =====================================================================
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
drop policy if exists perfis_upd_self on perfis;
create policy perfis_upd_self on perfis for update using (id = auth.uid())
  with check (id = auth.uid() and tipo = meu_tipo()
              and nivel_eq is not distinct from nivel_eq()
              and acessos_extra is not distinct from meus_extras());
create or replace function equipe_ve_empresa(e uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select eh_equipe()
$$;

-- Honorários (contratos e faturas): só quem tem acesso ao Financeiro da RQ (admin, gestor ou acesso adicional 'contratos').
-- O cliente continua vendo os próprios contratos e faturas no portal.
create or replace function ve_financeiro() returns boolean
language sql stable security definer set search_path = public as $$
  select eh_equipe() and (nivel_eq() in ('admin','gestor') or tem_extra('contratos'))
$$;
grant execute on function ve_financeiro() to authenticated;
drop policy if exists ct_sel on contratos;
create policy ct_sel on contratos for select using ((equipe_ve_empresa(empresa_id) and ve_financeiro()) or (nivel_cli(empresa_id) is not null and status <> 'rascunho'));
drop policy if exists ct_eq on contratos;
create policy ct_eq on contratos for all using (equipe_ve_empresa(empresa_id) and ve_financeiro()) with check (equipe_ve_empresa(empresa_id) and ve_financeiro());
drop policy if exists ft_sel on faturas;
create policy ft_sel on faturas for select using ((equipe_ve_empresa(empresa_id) and ve_financeiro()) or nivel_cli(empresa_id) in ('titular','financeiro'));
drop policy if exists ft_eq on faturas;
create policy ft_eq on faturas for all using (equipe_ve_empresa(empresa_id) and ve_financeiro()) with check (equipe_ve_empresa(empresa_id) and ve_financeiro());
