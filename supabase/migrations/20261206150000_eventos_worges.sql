create table public.eventos_worges (
 slug text primary key check (slug ~ '^[a-z0-9-]{1,80}$'),
 nome text not null,
 tipo text not null check (tipo in ('congresso','simposio')),
 inicio date not null,
 fim date not null check (fim >= inicio),
 horas smallint not null check (horas > 0),
 inscricao_centavos integer not null check (inscricao_centavos >= 100),
 dupla_centavos integer not null check (dupla_centavos >= 100),
 capitulo_centavos integer not null check (capitulo_centavos >= 100),
 doi_centavos integer not null check (doi_centavos >= 0),
 inscricoes_ate timestamptz,
 submissoes_ate timestamptz,
 banner_ate timestamptz,
 publicacao_ate timestamptz
);
create table public.eventos_pedidos (
 id uuid primary key,
 evento text not null references public.eventos_worges,
 titular uuid not null references auth.users(id),
 produto text not null check (produto in ('individual','dupla','capitulo')),
 nome text not null,
 parceiro_nome text,
 parceiro_email text,
 submissao uuid,
 doi boolean not null default false,
 cupom text,
 valor integer not null check (valor >= 100),
 criado_em timestamptz not null default now(),
 pago_em timestamptz,
 transacao text unique,
 link text
);
create table public.eventos_trabalhos (
 id uuid primary key,
 evento text not null references public.eventos_worges,
 titular uuid not null references auth.users(id),
 titulo text not null check (length(trim(titulo)) between 1 and 240),
 autores text not null check (length(trim(autores)) between 1 and 500),
 eixo text not null,
 modalidade text not null check (modalidade in ('simples','expandido','completo')),
 coletanea text,
 arquivo text not null,
 identificado text,
 banner text,
 status text not null default 'recebido' check (status in ('recebido','ajustes','aprovado','recusado')),
 parecer text,
 criado_em timestamptz not null default now()
);
alter table public.eventos_pedidos add foreign key (submissao) references public.eventos_trabalhos(id);
create unique index evento_capitulo_pedido on public.eventos_pedidos(submissao) where produto='capitulo';
create table public.eventos_certificados (
 id uuid primary key default gen_random_uuid(),
 evento text not null references public.eventos_worges,
 titular uuid not null references auth.users(id),
 pedido uuid references public.eventos_pedidos,
 trabalho uuid references public.eventos_trabalhos,
 tipo text not null check (tipo in ('participacao','apresentacao','publicacao')),
 arquivo text not null,
 emitido_em timestamptz not null default now()
);
create unique index evento_certificado_unico on public.eventos_certificados (evento,titular,tipo,pedido,trabalho) nulls not distinct;
create table public.eventos_cupons (
 evento text not null references public.eventos_worges,
 codigo text not null,
 percentual smallint not null check (percentual between 1 and 95),
 valido_ate timestamptz not null,
 primary key(evento,codigo)
);
alter table public.eventos_worges enable row level security;
alter table public.eventos_pedidos enable row level security;
alter table public.eventos_trabalhos enable row level security;
alter table public.eventos_certificados enable row level security;
alter table public.eventos_cupons enable row level security;
revoke all on public.eventos_worges,public.eventos_pedidos,public.eventos_trabalhos,public.eventos_certificados,public.eventos_cupons from anon,authenticated;
grant select on public.eventos_worges to anon,authenticated;
grant update(inscricoes_ate,submissoes_ate,banner_ate,publicacao_ate,fim) on public.eventos_worges to authenticated;
create policy eventos_config_equipe on public.eventos_worges for update to authenticated
 using ((select editorial_privado.admin())) with check ((select editorial_privado.admin()));
grant select,insert,update on public.eventos_cupons to authenticated;
create policy eventos_cupons_equipe on public.eventos_cupons for all to authenticated
 using ((select editorial_privado.admin())) with check ((select editorial_privado.admin()));
create policy eventos_catalogo on public.eventos_worges for select to anon,authenticated using (true);
grant select on public.eventos_pedidos,public.eventos_trabalhos,public.eventos_certificados to authenticated;
grant update(status,parecer) on public.eventos_trabalhos to authenticated;
grant insert on public.eventos_certificados to authenticated;
create policy eventos_pedidos_leitura on public.eventos_pedidos for select to authenticated
 using (titular=(select auth.uid()) or (produto='dupla' and pago_em is not null and parceiro_email=editorial_privado.email()) or (select editorial_privado.admin()));
create policy eventos_trabalhos_leitura on public.eventos_trabalhos for select to authenticated
 using (titular=(select auth.uid()) or (select editorial_privado.admin()));
create policy eventos_parecer_equipe on public.eventos_trabalhos for update to authenticated
 using ((select editorial_privado.admin())) with check ((select editorial_privado.admin()));
create policy eventos_certificados_leitura on public.eventos_certificados for select to authenticated
 using (titular=(select auth.uid()) or (select editorial_privado.admin()));
create policy eventos_certificados_equipe on public.eventos_certificados for insert to authenticated
 with check ((select editorial_privado.admin()));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('eventos-trabalhos','eventos-trabalhos',false,10485760,array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
       ('eventos-certificados','eventos-certificados',false,10485760,array['application/pdf']);
create policy eventos_trabalhos_arquivos on storage.objects for select to authenticated
 using (bucket_id='eventos-trabalhos' and ((select editorial_privado.admin()) or (storage.foldername(name))[1]=(select auth.uid())::text));
create policy eventos_certificados_arquivos on storage.objects for select to authenticated
 using (bucket_id='eventos-certificados' and ((select editorial_privado.admin()) or exists(
  select 1 from public.eventos_certificados c where c.arquivo=storage.objects.name and c.titular=(select auth.uid()))));
create policy eventos_certificados_upload on storage.objects for insert to authenticated
 with check (bucket_id='eventos-certificados' and (select editorial_privado.admin()));
insert into public.eventos_worges(slug,nome,tipo,inicio,fim,horas,inscricao_centavos,dupla_centavos,capitulo_centavos,doi_centavos)
values ('saude-multidisciplinar-2027','I Congresso Worges de Saúde Multidisciplinar','congresso','2027-03-19','2027-03-19',50,8000,14000,13990,4000);

create function public.evento_destinatario_dupla(pedido_id uuid)
returns uuid language sql stable security definer set search_path='' as $$
 select u.id from public.eventos_pedidos p
 join auth.users u on lower(u.email)=p.parceiro_email and u.email_confirmed_at is not null
 where p.id=pedido_id and p.produto='dupla' and p.pago_em is not null and editorial_privado.admin()
$$;
revoke all on function public.evento_destinatario_dupla(uuid) from public;
grant execute on function public.evento_destinatario_dupla(uuid) to authenticated;
create function public.evento_validar_certificado()
returns trigger language plpgsql set search_path='' as $$
begin
 if new.tipo='participacao' then
  if new.trabalho is not null or not exists (
   select 1 from public.eventos_pedidos p
   where p.id=new.pedido and p.evento=new.evento and p.produto in ('individual','dupla') and p.pago_em is not null
   and (p.titular=new.titular or public.evento_destinatario_dupla(p.id)=new.titular)
  ) then raise exception 'Selecione uma inscrição confirmada para esta pessoa'; end if;
 elsif not exists (
  select 1 from public.eventos_trabalhos t where t.id=new.trabalho and t.evento=new.evento
  and t.titular=new.titular and t.status='aprovado'
  and ((new.tipo='apresentacao' and new.pedido is null and t.modalidade<>'completo' and t.banner is not null)
   or (new.tipo='publicacao' and t.modalidade='completo' and exists (
    select 1 from public.eventos_pedidos p where p.id=new.pedido and p.submissao=t.id and p.pago_em is not null)))
 ) then raise exception 'Trabalho ainda não elegível para este certificado';
 end if;
 return new;
end;
$$;
create trigger evento_validar_certificado before insert on public.eventos_certificados
for each row execute function public.evento_validar_certificado();
create policy eventos_certificados_remocao_equipe on storage.objects for delete to authenticated
 using (bucket_id='eventos-certificados' and (select editorial_privado.admin())
 and not exists(select 1 from public.eventos_certificados c where c.arquivo=storage.objects.name));
