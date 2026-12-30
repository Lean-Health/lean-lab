-- A specimen with no block cannot leave grossing unless it is marked not processed.
alter table public.specimens
  add column if not exists unprocessed_reason text;

create or replace function public.guard_grossing_finish()
returns trigger
language plpgsql
as $$
declare
  missing text;
  block_count integer;
begin
  if new.status = 'macro_done' and old.status is distinct from new.status then
    select count(*) into block_count
    from public.blocks b
    join public.specimens s on s.id = b.specimen_id
    where s.case_id = new.id;

    if coalesce(block_count, 0) = 0 then
      raise exception 'Grossing needs at least one block.';
    end if;

    select string_agg(s.label, ', ' order by s.label) into missing
    from public.specimens s
    where s.case_id = new.id
      and not exists (select 1 from public.blocks b where b.specimen_id = s.id)
      and (s.unprocessed_reason is null or btrim(s.unprocessed_reason) = '');

    if missing is not null then
      raise exception 'Specimen % has no block. Add a block, or mark the specimen not processed with a reason.', missing;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_grossing_finish on public.cases;
create trigger guard_grossing_finish
before update on public.cases
for each row execute function public.guard_grossing_finish();
