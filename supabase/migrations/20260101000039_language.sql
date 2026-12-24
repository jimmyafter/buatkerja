-- 039 Customers choose English or Bahasa Malaysia. Saved on the profile so it follows them to a new phone.
alter table public.profiles
  add column language text check (language in ('en','ms'));
