-- Valor por hora das empresas (opcional). Usado quando o contrato é por hora trabalhada.
alter table public.empresas add column if not exists valor_hora numeric;
alter table public.empresas drop constraint if exists empresas_valor_hora_check;
alter table public.empresas add constraint empresas_valor_hora_check check (valor_hora is null or valor_hora >= 0) not valid;
