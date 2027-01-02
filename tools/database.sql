-- The tables behind api/, in the Rising Ground Neon project "ezRGDocs".
-- On Vercel, api/ needs DATABASE_URL, SCHEDULE_PIN and SESSION_SECRET (32 letters or more).
create schema forms;
-- "staff", "menu-2026-12-26" or "schedule-2026-12-19", with what's typed in each box.
create table forms.sheets (
  sheet text primary key,
  data jsonb not null,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);
-- Earlier versions, in case something's cleared by mistake.
create table forms.history (
  id bigint generated always as identity primary key,
  sheet text not null,
  version integer not null,
  data jsonb not null,
  saved_at timestamptz not null default now()
);
create index history_sheet on forms.history (sheet, saved_at desc);
-- Wrong PINs, to stop guessing.
create table forms.pin_tries (
  id bigint generated always as identity primary key,
  who text not null,
  at timestamptz not null default now()
);
create index pin_tries_at on forms.pin_tries (at);
