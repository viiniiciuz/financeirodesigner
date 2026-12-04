-- ============================================================
-- MIGRAÇÃO 007 — Aparência do briefing (formato, idioma, cor, tema, "Para")
-- Rode no Supabase: SQL Editor > New query > cole tudo > Run
-- (precisa da migração 006 antes; seguro de rodar mais de uma vez)
-- ============================================================

alter table public.briefings add column if not exists para text;                    -- nome do cliente, aparece na abertura
alter table public.briefings add column if not exists formato text default 'passo';  -- 'passo' (uma pergunta por tela) ou 'conversa'
alter table public.briefings add column if not exists idioma text default 'pt';      -- 'pt', 'en' ou 'es'
alter table public.briefings add column if not exists cor text;                      -- cor de destaque (#RRGGBB); vazio = cor da plataforma
alter table public.briefings add column if not exists tema text default 'claro';     -- 'claro' ou 'escuro'

-- A página pública passa a receber também a aparência e quem enviou o briefing
create or replace function public.briefing_publico(p_token uuid)
returns json
language sql
security definer
set search_path = public
as $$
  select json_build_object(
    'titulo', b.titulo, 'tipo', b.tipo, 'descricao', b.descricao, 'perguntas', b.perguntas,
    'para', b.para, 'formato', coalesce(b.formato, 'passo'), 'idioma', coalesce(b.idioma, 'pt'),
    'cor', b.cor, 'tema', coalesce(b.tema, 'claro'),
    'remetente', nullif(trim(c.nome), ''), 'remetente_sub', nullif(trim(c.nome_profissional), '')
  )
  from public.briefings b
  left join public.config c on c.user_id = b.user_id
  where b.token = p_token and b.ativo
$$;

revoke all on function public.briefing_publico(uuid) from public;
grant execute on function public.briefing_publico(uuid) to anon, authenticated;
