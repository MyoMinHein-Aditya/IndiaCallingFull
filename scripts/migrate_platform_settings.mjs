import pg from 'pg';

async function runPlatformSettingsMigration() {
  const pool = new pg.Pool({ connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2' });

  const statements = [
    `CREATE TABLE IF NOT EXISTS public.platform_settings (
      key VARCHAR(100) PRIMARY KEY,
      value JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
      updated_by VARCHAR(100)
    );`,
    `INSERT INTO public.platform_settings (key, value) VALUES
      ('max_organizations_capacity', '100'::jsonb),
      ('default_telephony_rate_per_min', '3.50'::jsonb),
      ('calling_window', '{"start": "09:00", "end": "21:00", "timezone": "Asia/Kolkata"}'::jsonb),
      ('auto_suspension_overdue_days', '7'::jsonb),
      ('platform_mode', '"PRODUCTION"'::jsonb)
    ON CONFLICT (key) DO NOTHING;`
  ];

  for (const stmt of statements) {
    try {
      await pool.query(stmt);
      console.log('Executed migration statement.');
    } catch (e) {
      console.warn('Notice:', e.message);
    }
  }

  await pool.end();
  console.log('Platform settings migration completed.');
}

runPlatformSettingsMigration();
