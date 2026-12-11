create table public.autorizacoes_original(
 projeto_id uuid primary key references public.projetos_painel,
 arquivo text not null,
 registrado_por uuid not null,
 canal text not null check(canal in ('site','whatsapp')),
 autorizado_em timestamptz not null default now()
);
alter table public.autorizacoes_original enable row level security;
revoke all on public.autorizacoes_original from public,anon,authenticated;
grant select on public.autorizacoes_original to authenticated;
create policy ver_versao on public.autorizacoes_original for select to authenticated
 using(exists(select 1 from public.projetos_painel p where p.id=projeto_id));

create policy respeitar_autorizacao on storage.objects as restrictive for insert to authenticated
 with check(bucket_id<>'originais-worges' or editorial_privado.admin() or not exists(
  select 1 from public.autorizacoes_original a where a.projeto_id::text=(storage.foldername(name))[1]
 ));

create function public.autorizar_versao(projeto uuid, arquivo_final text, confirmacao boolean)
returns void language plpgsql security definer set search_path='' as $$
declare equipe boolean:=editorial_privado.admin(); p public.projetos_painel;
begin
 if confirmacao is not true or auth.uid() is null then raise exception 'Confirmação necessária'; end if;
 select * into p from public.projetos_painel where id=projeto and tipo_projeto='livro'
  and (equipe or titular_id=auth.uid() or (titular_id is null and email=editorial_privado.email())) for update;
 if not found or p.original_final_em is not null or p.etapa_editorial in ('finalizada','publicada') then raise exception 'Obra indisponível'; end if;
 if arquivo_final !~* '^[a-f0-9-]{36}_[a-z0-9._-]+\.(docx?|pdf)$' or not exists(
  select 1 from storage.objects where bucket_id='originais-worges' and name=projeto::text||'/'||arquivo_final
 ) then raise exception 'Original indisponível'; end if;
 insert into public.autorizacoes_original(projeto_id,arquivo,registrado_por,canal)
 values(projeto,arquivo_final,auth.uid(),case when equipe then 'whatsapp' else 'site' end);
 update public.projetos_painel set original_final_em=(now() at time zone 'America/Belem')::date,
 etapa_editorial=case when situacao_comercial='pago' and (etapa_editorial is null or etapa_editorial='aguardando_original') then 'triagem' else etapa_editorial end
 where id=projeto;
end $$;
revoke all on function public.autorizar_versao(uuid,text,boolean) from public,anon;
grant execute on function public.autorizar_versao(uuid,text,boolean) to authenticated;
