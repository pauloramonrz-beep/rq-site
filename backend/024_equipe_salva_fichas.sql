-- Toda a equipe ativa pode ALTERAR fichas de clientes (CND, dados, obrigações).
-- Antes só admin/gestor/analista podiam: para atendimento e assistente o banco
-- recusava em silêncio e a ficha "voltava" ao recarregar.
-- Excluir e criar clientes continuam só para admin (política emp_admin).
drop policy if exists emp_eq_upd on empresas;
create policy emp_eq_upd on empresas for update
  using (equipe_ve_empresa(id) and nivel_eq() is not null)
  with check (equipe_ve_empresa(id) and nivel_eq() is not null);
