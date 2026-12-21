-- Add two additional creator-selected themes to Connection Theory experiences.
alter table public.experiences
  drop constraint if exists experiences_theme_check;

alter table public.experiences
  add constraint experiences_theme_check
  check (theme = any (array[
    'rose'::text,
    'sage'::text,
    'midnight'::text,
    'ocean'::text,
    'amber'::text
  ]));
