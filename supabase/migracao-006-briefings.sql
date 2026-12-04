-- ============================================================
-- MIGRAÇÃO 006 — Briefings, notificações e cadastro único de clientes
-- Rode no Supabase: SQL Editor > New query > cole tudo > Run
-- (seguro de rodar mais de uma vez)
-- ============================================================

-- 1) CLIENTES E EMPRESAS: valor do contrato e data do pagamento ---------
alter table public.clientes add column if not exists valor_contrato numeric;
alter table public.clientes add column if not exists data_pagamento date;
alter table public.empresas add column if not exists data_pagamento date;
-- (nas empresas, o valor do contrato usa a coluna valor_padrao, que já existe)

-- 2) BRIEFINGS ------------------------------------------------------------
create table if not exists public.briefings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  titulo text not null,
  tipo text,                                   -- Identidade visual, Landing page...
  descricao text,
  perguntas jsonb not null default '[]'::jsonb, -- [{id, texto, tipo: texto|texto_longo|anexo, obrigatoria}]
  token uuid not null unique default gen_random_uuid(), -- vai no link público
  ativo boolean not null default true,
  created_at timestamptz default now()
);
alter table public.briefings enable row level security;
drop policy if exists "own rows" on public.briefings;
create policy "own rows" on public.briefings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.briefing_respostas (
  id uuid primary key default gen_random_uuid(),
  briefing_id uuid references public.briefings(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade, -- dono do briefing
  nome_cliente text,
  email_cliente text,
  respostas jsonb not null default '[]'::jsonb, -- [{pergunta_id, pergunta, tipo, resposta, arquivos: [{path, nome}]}]
  lida boolean not null default false,
  created_at timestamptz default now()
);
alter table public.briefing_respostas enable row level security;
drop policy if exists "own rows" on public.briefing_respostas;
create policy "own rows" on public.briefing_respostas for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 3) NOTIFICAÇÕES ---------------------------------------------------------
create table if not exists public.notificacoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  tipo text,
  titulo text not null,
  descricao text,
  link text,
  lida boolean not null default false,
  created_at timestamptz default now()
);
alter table public.notificacoes enable row level security;
drop policy if exists "own rows" on public.notificacoes;
create policy "own rows" on public.notificacoes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 4) ACESSO PÚBLICO PELO LINK (o cliente não tem login) ------------------
-- Só estas funções ficam abertas; as tabelas continuam fechadas.

-- Lê o briefing pelo token do link
create or replace function public.briefing_publico(p_token uuid)
returns json
language sql
security definer
set search_path = public
as $$
  select json_build_object('titulo', b.titulo, 'tipo', b.tipo, 'descricao', b.descricao, 'perguntas', b.perguntas)
  from public.briefings b
  where b.token = p_token and b.ativo
$$;

-- Diz se uma pasta de upload pertence a um briefing ativo (usada na regra do storage)
create or replace function public.briefing_token_valido(p_token text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (select 1 from public.briefings where token::text = p_token and ativo)
$$;

-- Grava a resposta, avisa no sino e cria um cartão no quadro de Demandas
create or replace function public.responder_briefing(p_token uuid, p_nome text, p_email text, p_respostas jsonb)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.briefings;
  v_nome text := left(coalesce(nullif(trim(p_nome), ''), 'Cliente'), 120);
  v_resumo text;
begin
  select * into b from public.briefings where token = p_token and ativo;
  if not found then raise exception 'Briefing não encontrado'; end if;
  if jsonb_typeof(p_respostas) <> 'array' or octet_length(p_respostas::text) > 200000 then
    raise exception 'Respostas inválidas';
  end if;
  -- trava contra envio em massa: no máximo 20 respostas por hora em cada briefing
  if (select count(*) from public.briefing_respostas
      where briefing_id = b.id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Muitas respostas em pouco tempo. Tente mais tarde.';
  end if;

  insert into public.briefing_respostas (briefing_id, user_id, nome_cliente, email_cliente, respostas)
  values (b.id, b.user_id, v_nome, left(nullif(trim(p_email), ''), 200), p_respostas);

  insert into public.notificacoes (user_id, tipo, titulo, descricao, link)
  values (b.user_id, 'briefing', v_nome || ' respondeu o briefing', b.titulo, '/briefings?aba=respostas');

  select string_agg(coalesce(r->>'pergunta', '') || E'\n' || coalesce(r->>'resposta', ''), E'\n\n')
    into v_resumo
  from jsonb_array_elements(p_respostas) r
  where coalesce(r->>'tipo', '') <> 'anexo';

  insert into public.quadro_cards (user_id, titulo, descricao, status, posicao)
  values (b.user_id, left(v_nome || ' · ' || coalesce(b.tipo, b.titulo), 200),
          left('Briefing: ' || b.titulo || E'\n\n' || coalesce(v_resumo, ''), 5000), 'nao_iniciado', 0);

  return true;
end;
$$;

revoke all on function public.briefing_publico(uuid) from public;
revoke all on function public.briefing_token_valido(text) from public;
revoke all on function public.responder_briefing(uuid, text, text, jsonb) from public;
grant execute on function public.briefing_publico(uuid) to anon, authenticated;
grant execute on function public.briefing_token_valido(text) to anon, authenticated;
grant execute on function public.responder_briefing(uuid, text, text, jsonb) to anon, authenticated;

-- 5) ARQUIVOS ENVIADOS PELO CLIENTE ---------------------------------------
-- Bucket privado, até 10 MB por arquivo. O cliente só consegue ENVIAR,
-- e só para a pasta de um briefing ativo. Ler, só o dono do briefing.
insert into storage.buckets (id, name, public, file_size_limit)
values ('briefings', 'briefings', false, 10485760)
on conflict (id) do update set file_size_limit = 10485760;

drop policy if exists "briefing upload publico" on storage.objects;
create policy "briefing upload publico" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'briefings' and public.briefing_token_valido((storage.foldername(name))[1]));

drop policy if exists "briefing arquivos do dono" on storage.objects;
create policy "briefing arquivos do dono" on storage.objects for select to authenticated
  using (bucket_id = 'briefings' and exists (
    select 1 from public.briefings b where b.user_id = auth.uid() and b.token::text = (storage.foldername(name))[1]));

drop policy if exists "briefing apagar do dono" on storage.objects;
create policy "briefing apagar do dono" on storage.objects for delete to authenticated
  using (bucket_id = 'briefings' and exists (
    select 1 from public.briefings b where b.user_id = auth.uid() and b.token::text = (storage.foldername(name))[1]));

-- 6) AUDITORIA nas tabelas novas (se a migração 005 foi rodada)
do $$
declare t text;
begin
  if to_regprocedure('public.audit_trigger()') is not null then
    foreach t in array array['briefings','briefing_respostas'] loop
      execute format('drop trigger if exists audit_%1$s on public.%1$I', t);
      execute format('create trigger audit_%1$s after insert or update or delete on public.%1$I
                      for each row execute function public.audit_trigger()', t);
    end loop;
  end if;
end $$;
