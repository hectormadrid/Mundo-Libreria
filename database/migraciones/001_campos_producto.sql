-- =====================================================================
-- Migración 001: campos nuevos de producto (18-12-2026)
--
-- Para una base que ya existe (la de Supabase). Una base nueva no la necesita:
-- database/schema.sql ya trae estas columnas.
--
-- Se puede ejecutar más de una vez sin error. Los productos que ya existen quedan con:
--   unidad_venta = 'Unidad', stock_minimo = 10 (igual que el aviso fijo de antes),
--   y formato, precio_costo y precio_oferta vacíos.
--
-- Cómo aplicarla: Supabase > SQL Editor > pegar este archivo > Run.
-- =====================================================================

begin;

alter table public.productos
  add column if not exists unidad_venta text not null default 'Unidad',
  add column if not exists formato text,
  add column if not exists precio_costo integer,
  add column if not exists precio_oferta integer,
  add column if not exists stock_minimo integer not null default 10;

alter table public.productos
  drop constraint if exists productos_unidad_venta_check,
  drop constraint if exists productos_formato_check,
  drop constraint if exists productos_precio_costo_check,
  drop constraint if exists productos_precio_oferta_check,
  drop constraint if exists productos_stock_minimo_check,
  drop constraint if exists productos_oferta_menor_check;

alter table public.productos
  add constraint productos_unidad_venta_check check (char_length(unidad_venta) between 1 and 50),
  add constraint productos_formato_check check (char_length(formato) <= 100),
  add constraint productos_precio_costo_check check (precio_costo >= 0),
  add constraint productos_precio_oferta_check check (precio_oferta >= 0),
  add constraint productos_stock_minimo_check check (stock_minimo between 0 and 1000000),
  add constraint productos_oferta_menor_check check (precio_oferta < precio);

commit;
