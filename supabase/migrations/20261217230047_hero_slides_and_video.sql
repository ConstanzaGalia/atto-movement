-- El hero deja de ser un collage fijo de 6 fotos.
-- Cada fila es una pieza (foto o video) ordenada por display_order.
-- Solo puede haber un video.

DO $$
DECLARE
  constraint_name text;
BEGIN
  FOR constraint_name IN
    SELECT con.conname
    FROM pg_constraint con
    WHERE con.conrelid = 'hero_images'::regclass
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) ILIKE '%slot_index%'
  LOOP
    EXECUTE format('ALTER TABLE hero_images DROP CONSTRAINT %I', constraint_name);
  END LOOP;
END $$;

ALTER TABLE hero_images
  ADD COLUMN IF NOT EXISTS media_type TEXT NOT NULL DEFAULT 'image';

ALTER TABLE hero_images
  DROP CONSTRAINT IF EXISTS hero_images_media_type_check;

ALTER TABLE hero_images
  ADD CONSTRAINT hero_images_media_type_check
  CHECK (media_type IN ('image', 'video'));

CREATE UNIQUE INDEX IF NOT EXISTS hero_images_single_video
  ON hero_images (media_type)
  WHERE media_type = 'video';

-- Si el bucket limita tipos, aceptar mp4 y webm. Si no limita, no tocarlo.
UPDATE storage.buckets
SET
  file_size_limit = CASE
    WHEN file_size_limit IS NULL THEN file_size_limit
    WHEN file_size_limit < 52428800 THEN 52428800
    ELSE file_size_limit
  END,
  allowed_mime_types = CASE
    WHEN allowed_mime_types IS NULL THEN NULL
    WHEN 'video/mp4' = ANY (allowed_mime_types) AND 'video/webm' = ANY (allowed_mime_types) THEN allowed_mime_types
    ELSE (
      SELECT ARRAY(
        SELECT DISTINCT unnest(allowed_mime_types || ARRAY['video/mp4', 'video/webm']::text[])
      )
    )
  END
WHERE id = 'product-images';
