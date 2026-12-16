alter table public.exchange_listings
  add column size_stock jsonb,
  add constraint exchange_listings_size_stock_check check (
    size_stock is null or (
      jsonb_typeof(size_stock) = 'object'
      and size_stock <> '{}'::jsonb
      and not jsonb_path_exists(size_stock, '$.* ? (@.type() != "number" || @ < 0 || @ > 99 || @ != @.floor())')
    )
  );
