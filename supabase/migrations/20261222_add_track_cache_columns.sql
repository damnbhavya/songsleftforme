-- Optional columns to cache track metadata & 30s preview URLs per dedication
-- so the home feed renders immediately with zero extra API calls.
ALTER TABLE public.submissions
  ADD COLUMN IF NOT EXISTS track_name text,
  ADD COLUMN IF NOT EXISTS artist_name text,
  ADD COLUMN IF NOT EXISTS album_art text,
  ADD COLUMN IF NOT EXISTS preview_url text;
