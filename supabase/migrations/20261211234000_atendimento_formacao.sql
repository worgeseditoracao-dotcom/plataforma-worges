create table public.interesses_cursos (
 titular uuid not null default auth.uid() references auth.users on delete cascade,
 tema text not null check(tema in ('escrita','pesquisa','publicacao')),
 criado_em timestamptz not null default now(), primary key(titular,tema)
);
alter table public.interesses_cursos enable row level security;
revoke all on public.interesses_cursos from public,anon,authenticated;
grant select,insert(tema),delete on public.interesses_cursos to authenticated;
create policy meus_interesses on public.interesses_cursos for all to authenticated using(titular=auth.uid()) with check(titular=auth.uid());
create policy equipe_interesses on public.interesses_cursos for select to authenticated using(editorial_privado.admin());

create table public.pedidos_atendimento (
 id uuid primary key, titular uuid not null references auth.users,
 nome text not null, telefone text not null, obra text not null, selecao jsonb not null,
 resumo text not null, criado_em timestamptz not null default now()
);
alter table public.pedidos_atendimento enable row level security;
revoke all on public.pedidos_atendimento from public,anon,authenticated;
grant select,insert on public.pedidos_atendimento to service_role;
create table public.vinculos_atendimento (
 codigo uuid primary key, titular uuid not null references auth.users, projeto uuid references public.projetos_painel,
 pedido uuid references public.pedidos_atendimento, telefone text,
 vence timestamptz not null default now()+interval '15 minutes'
);
alter table public.vinculos_atendimento enable row level security;
revoke all on public.vinculos_atendimento from public,anon,authenticated;
grant select,insert,update,delete on public.vinculos_atendimento to service_role;
