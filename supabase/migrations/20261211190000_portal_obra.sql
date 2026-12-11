insert into storage.buckets(id,name,public) values ('documentos-editoriais','documentos-editoriais',false);
create policy documentos_equipe on storage.objects for insert to authenticated with check (
 bucket_id='documentos-editoriais' and editorial_privado.admin() and
 exists(select 1 from public.projetos_painel p where p.id::text=(storage.foldername(name))[1]));
create policy documentos_leitura on storage.objects for select to authenticated using (
 bucket_id='documentos-editoriais' and exists(select 1 from public.projetos_painel p
 where p.id::text=(storage.foldername(name))[1] and (editorial_privado.admin() or p.titular_id=auth.uid() or
 (p.titular_id is null and p.email=editorial_privado.email()))));
create table public.reemissoes_worges(
 id uuid primary key default gen_random_uuid(), projeto uuid not null references public.projetos_painel(id),
 titular uuid not null, valor integer not null default 3990 check(valor=3990),
 transacao text unique, link text, pago_em timestamptz, usado_em timestamptz,
 check (usado_em is null or pago_em is not null));
create unique index reemissao_ativa on public.reemissoes_worges(projeto,titular) where usado_em is null;
alter table public.reemissoes_worges enable row level security;
revoke all on public.reemissoes_worges from anon,authenticated;
grant select,insert,update on public.reemissoes_worges to service_role;
revoke execute on function public.emitir_certificado_obra(uuid,uuid) from public,anon,authenticated;
create function public.certificado_editorial(obra_id uuid, consumir boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare p public.projetos_painel; c public.catalogo_publicado; adm boolean:=editorial_privado.admin();
 pedido uuid; estado text:='gratis';
begin
 select * into p from public.projetos_painel where id=obra_id and
 (adm or titular_id=auth.uid() or (titular_id is null and email=editorial_privado.email()))
 and (etapa_editorial='publicada' or (etapa_editorial is null and lower(trim(andamento)) in
 ('publicado','publicada','obra publicada','livro publicado','capítulo publicado'))) for update;
 if not found then raise exception 'Obra indisponível'; end if;
 if (select count(*) from public.catalogo_publicado where lower(trim(title))=lower(trim(p.obra)))=1 then
 select * into c from public.catalogo_publicado where lower(trim(title))=lower(trim(p.obra));
 end if;
 if not adm and exists(select from public.emissoes_obra where projeto=p.id) then
 select id into pedido from public.reemissoes_worges where projeto=p.id and titular=auth.uid() and pago_em is not null and usado_em is null for update;
 estado=case when pedido is null then 'pagar' else 'pago' end;
 end if;
 if consumir then
  if estado='pagar' then raise exception 'Primeira emissão utilizada'; end if;
  if estado='pago' then update public.reemissoes_worges set usado_em=now() where id=pedido;
  elsif not adm then insert into public.emissoes_obra(projeto,tentativa) values(p.id,gen_random_uuid()); end if;
 end if;
 return jsonb_build_object('estado',estado,'titulo',p.obra,'autor',p.autor,'isbn',c.isbn,'doi',c.doi,'data',coalesce(c.date::text,c.year::text),'codigo',p.id,'catalogo',c.id,'kind',c.kind);
end $$;
revoke all on function public.certificado_editorial(uuid,boolean) from public,anon;
grant execute on function public.certificado_editorial(uuid,boolean) to authenticated;
