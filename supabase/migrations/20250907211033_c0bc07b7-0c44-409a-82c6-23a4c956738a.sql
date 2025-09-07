-- Insert seed post
INSERT INTO public.posts (id, slug, title, content, status, visibility, published_at)
VALUES (
  gen_random_uuid(),
  'ritual-de-la-abundancia',
  'Ritual de la Abundancia',
  'Un espacio sagrado para atraer prosperidad, abrir caminos y conectar con la energía de la abundancia. A través del uso de sahumerios, velas y la intención consciente, este ritual ayuda a liberar bloqueos y a manifestar nuevas oportunidades en tu vida.',
  'published',
  'premium',
  now()
) ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  content = EXCLUDED.content,
  status = EXCLUDED.status,
  visibility = EXCLUDED.visibility,
  published_at = EXCLUDED.published_at;