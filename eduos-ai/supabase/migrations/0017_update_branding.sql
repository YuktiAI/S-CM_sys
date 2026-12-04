-- ==============================================================================
-- Migration 0017: Update Institution Branding
-- ==============================================================================

update institutions 
set 
  name = 'VEERABHADRESHWARA INTERNATIONAL SCHOOL',
  branding = '{"logo": "/logo.png", "primary_color": "#1e3a8a", "secondary_color": "#fbbf24"}'::jsonb
where name = 'Bengaluru Public School';
