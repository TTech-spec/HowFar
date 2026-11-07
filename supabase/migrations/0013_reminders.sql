-- Free reminders: Telegram chats, per-host reminder settings, WhatsApp tap-to-send tracking.
alter table public.bookings
  add column if not exists telegram_chat_id bigint,
  add column if not exists whatsapp_sent_at timestamptz;

alter table public.profiles
  add column if not exists telegram_chat_id bigint,
  add column if not exists reminder_prefs jsonb not null default '{"email": true, "day": true, "hour": true, "ten": false}'::jsonb,
  add column if not exists reminded_10m_at timestamptz;

alter table public.bookings add column if not exists reminded_10m_at timestamptz;
