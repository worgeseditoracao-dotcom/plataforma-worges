create or replace function public.evento_anexar_trabalho(
 pedido_id uuid, pessoa uuid, dados jsonb, antes_do_pagamento boolean
) returns boolean
language plpgsql set search_path=''
as $$
declare p public.eventos_pedidos%rowtype;
begin
 select * into p from public.eventos_pedidos where id=pedido_id and titular=pessoa for update;
 if not found or p.submissao is not null then return false; end if;
 if antes_do_pagamento and p.pago_em is not null then return false; end if;
 if not antes_do_pagamento and (p.pago_em is null or now() > p.pago_em + interval '240 hours') then return false; end if;
 insert into public.eventos_trabalhos(id,evento,titular,titulo,autores,eixo,modalidade,coletanea,arquivo,identificado)
 values(pedido_id,p.evento,pessoa,dados->>'titulo',dados->>'autores',dados->>'eixo',dados->>'modalidade',
   dados->>'coletanea',dados->>'arquivo',dados->>'identificado');
 update public.eventos_pedidos set submissao=pedido_id where id=pedido_id;
 return true;
end;
$$;
revoke all on function public.evento_anexar_trabalho(uuid,uuid,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.evento_anexar_trabalho(uuid,uuid,jsonb,boolean) to service_role;

create or replace function public.evento_bloquear_parecer_pendente()
returns trigger language plpgsql set search_path='' as $$
begin
 if new.status is distinct from old.status and exists (
  select 1 from public.eventos_pedidos p where p.id=old.id and p.submissao=old.id and p.pago_em is null
 ) then raise exception 'Aguarde o pagamento do trabalho'; end if;
 return new;
end;
$$;
create trigger evento_bloquear_parecer_pendente before update on public.eventos_trabalhos
for each row execute function public.evento_bloquear_parecer_pendente();

-- Fecha a venda inicial com antecedência de dez dias do congresso.
-- A equipe pode ajustar os encerramentos no painel de eventos.
update public.eventos_worges
set inscricoes_ate = coalesce(inscricoes_ate, '2027-03-08 23:59:00-03'::timestamptz),
    publicacao_ate = coalesce(publicacao_ate, '2027-03-08 23:59:00-03'::timestamptz)
where slug = 'saude-multidisciplinar-2027';
