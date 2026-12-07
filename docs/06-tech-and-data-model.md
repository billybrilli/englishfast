# Tech stack and data model

## Stack (chosen 7 Dec 2026)

- **Frontend and server:** Next.js (App Router, TypeScript), Tailwind CSS.
- **Backend services:** Supabase (Postgres, Auth, Storage, Row Level Security).
- **Speech:** Azure Speech pronunciation assessment for the speaking questions. Audio recorded in the browser and sent through a server route.
- **Audio for listening:** text-to-speech from the scripts in the question bank, stored in Supabase Storage.
- **i18n:** next-intl; English default, Bahasa Indonesia switch in the top-right corner.
- **Payments:** to decide (Midtrans or Xendit for Indonesia, Stripe for international).
- **Hosting:** Vercel for the app, Supabase cloud for data.

## Login rules

- Password sign-in; email OTP required on a new device. A "trust this device" tick stores a long-lived device token, after which the same device skips OTP.
- OTP is asked again for sensitive actions (change password, payment) and when a trusted token expires.
- Implementation notes: store a hashed device token in the `trusted_devices` table, bound to the user, with an expiry date; revoke from settings.

## Tables (first version)

```sql
profiles(id uuid pk references auth.users, display_name text, ui_language text default 'en',
         plan text default 'free', current_level int, created_at timestamptz)
trusted_devices(id uuid pk, user_id uuid, token_hash text, label text, last_used_at timestamptz,
                expires_at timestamptz, revoked boolean default false)

levels(level int pk, cefr text)                       -- 1..16
units(id serial pk, level int, unit_no int, theme text)   -- 52 rows
lessons(id serial pk, unit_id int, lesson_no int, title text, goal text, grammar text,
        vocab text, listening text, speaking text)    -- 208 rows

placement_questions(id text pk, set_no int, band text, skill text, type text, prompt jsonb, answer jsonb)
placement_attempts(id uuid pk, user_id uuid, started_at, finished_at, grammar_score numeric,
                   vocab_reading_score numeric, listening_score numeric, speaking_score numeric,
                   overall numeric, level int)
placement_answers(attempt_id uuid, question_id text, answer jsonb, correct boolean, speaking_audio_path text,
                  pronunciation jsonb)

level_tests(id serial pk, level int, set_no int)
level_test_questions(id text pk, level int, unit_id int, skill text, band text, type text, prompt jsonb, answer jsonb)
level_test_attempts(id uuid pk, user_id uuid, level int, started_at, finished_at, scores jsonb, overall numeric, passed boolean)

lesson_progress(user_id uuid, lesson_id int, status text, score numeric, completed_at timestamptz)
unit_progress(user_id uuid, unit_id int, status text)

vocabulary(id serial pk, word text, level int, meaning_en text, meaning_id text, example text, audio_path text)
flashcards(user_id uuid, vocab_id int, due_at timestamptz, interval_days int, ease numeric)

certificates(id uuid pk, user_id uuid, kind text, level int, price_idr int, paid boolean, issued_at timestamptz)
subscriptions(id uuid pk, user_id uuid, plan text, status text, current_period_end timestamptz)

ai_credit_ledger(id uuid pk, user_id uuid, delta int, reason text, created_at timestamptz)
ai_sessions(id uuid pk, user_id uuid, lesson_id int, started_at, minutes numeric, credits_used int)
```

Row Level Security: a user can read and write only their own attempts, answers, progress, flashcards, certificates and credits. Content tables (levels, units, lessons, vocabulary) are read-only to signed-in users. Free plan can read the placement test and vocabulary list only; everything else checks `profiles.plan`.

## Free and paid gates

- Free: placement test, vocabulary list.
- Paid: units and lessons, level-up tests, speaking practice, AI class, flashcard review, journal.
- Certificates: placement certificate at half price for paid users and full price for free users.

## Build order

1. Project setup, i18n, design system.
2. Login (password + OTP + trusted device).
3. Placement test (30 questions, listening audio, speaking recording, Azure scoring, result page).
4. Dashboard with level roadmap (1 to 16) and unit list.
5. Lesson player (explanation, vocabulary, grammar, listening, speaking).
6. Level-up test and certificates.
7. Vocabulary list and flashcards.
8. Payments and plan gates.
9. AI class with credits.
10. Reminders, study plan, streak freeze, celebration.
