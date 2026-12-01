-- Track resolution status for harvested content gaps.
alter table public.content_gaps
  add column if not exists status text not null default 'open' check (status in ('open', 'resolved')),
  add column if not exists resolved_by text;
