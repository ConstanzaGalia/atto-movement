-- Cada foto del hero puede tener una versión vertical para el celular.
ALTER TABLE hero_images
  ADD COLUMN IF NOT EXISTS mobile_image_url TEXT;
