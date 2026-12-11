alter table public.pedidos_atendimento add column valor integer check(valor>0),add column transacao text unique,add column link text,add column pago_em timestamptz;
grant update on public.pedidos_atendimento to service_role;
grant select on public.pedidos_atendimento to authenticated;
create policy pedidos_proprios on public.pedidos_atendimento for select to authenticated using(titular=auth.uid() or editorial_privado.admin());
