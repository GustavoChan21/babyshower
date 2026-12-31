begin;

create table if not exists public.lia_expense_tags (
  name text primary key check (name = btrim(name) and char_length(name) between 1 and 80)
);

alter table public.lia_expense_tags enable row level security;
revoke all on public.lia_expense_tags from public, anon, authenticated;
grant select, insert(name) on public.lia_expense_tags to authenticated;

drop policy if exists lia_expense_tags_select_admin on public.lia_expense_tags;
create policy lia_expense_tags_select_admin on public.lia_expense_tags for select to authenticated
  using ((select lia_private.is_admin()));
drop policy if exists lia_expense_tags_insert_admin on public.lia_expense_tags;
create policy lia_expense_tags_insert_admin on public.lia_expense_tags for insert to authenticated
  with check ((select lia_private.is_admin()));

create or replace function lia_private.remember_expense_tag() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.tag is not null then
    insert into public.lia_expense_tags(name) values (new.tag) on conflict do nothing;
  end if;
  return new;
end;
$$;

revoke all on function lia_private.remember_expense_tag() from public, anon, authenticated;
grant execute on function lia_private.remember_expense_tag() to authenticated;

drop trigger if exists lia_expense_remember_tag on public.lia_expenses;
create trigger lia_expense_remember_tag after insert or update of tag on public.lia_expenses
for each row execute function lia_private.remember_expense_tag();

drop trigger if exists lia_payment_remember_tag on public.lia_expense_payments;
create trigger lia_payment_remember_tag after insert or update of tag on public.lia_expense_payments
for each row execute function lia_private.remember_expense_tag();

insert into public.lia_expense_tags(name)
select tag from public.lia_expenses where tag is not null
union
select tag from public.lia_expense_payments where tag is not null
on conflict do nothing;

notify pgrst, 'reload schema';
commit;
