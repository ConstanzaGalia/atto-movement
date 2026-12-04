-- Datos bancarios que Juli carga y el cliente ve en los pasos de la transferencia.
INSERT INTO site_settings (key, value) VALUES
  ('bank_details', '{"holder":"","bank":"","alias":"","cbu":"","cuit":""}')
ON CONFLICT (key) DO NOTHING;
