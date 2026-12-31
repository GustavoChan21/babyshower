begin;

alter table public.lia_expenses
  add column if not exists tag text check (tag = btrim(tag) and char_length(tag) between 1 and 80);
alter table public.lia_expense_payments
  add column if not exists tag text check (tag = btrim(tag) and char_length(tag) between 1 and 80);

grant insert(tag), update(tag) on public.lia_expenses to authenticated;
grant insert(tag), update(tag) on public.lia_expense_payments to authenticated;

commit;
