# EnglishFast

All-in-one English learning platform. Learners take a placement test, get a CEFR band plus a numeric level (1 to 16, for example "B1 Level 6"), study themed units, and pass a graded level-up test to move on.

This repository holds the research, product decisions, curriculum, placement test bank and (later) the code.

## Docs

| File | Content |
|---|---|
| docs/01-product-decisions.md | Confirmed decisions, level map, flow, pricing |
| docs/02-volingo-teardown.md | Feature inventory of app.volingo.my.id |
| docs/03-ef-english-live-review.md | Structure review of school.englishlive.ef.com |
| docs/04-scoring-and-levels.md | Placement scoring and score-to-level mapping (provisional) |
| docs/05-level-up-test.md | Level-up test specification |
| docs/06-tech-and-data-model.md | Tech stack (Next.js + Supabase), data model, build order |
| docs/07-content-guidelines.md | Lesson template and writing rules |

## Material

| Folder | Content |
|---|---|
| curriculum/level-01.json to level-16.json | 16 levels, 52 units, 208 lessons: theme, goal, grammar, vocabulary, listening task, speaking task |
| curriculum/OVERVIEW.md | Readable list of every unit and lesson |
| placement/set-1.json to set-3.json | Placement test bank: 3 sets of 30 questions (grammar 9, vocabulary 5, reading 3, listening 8, speaking 5; 5 per CEFR band) |

## Structure

- Levels 1 to 4 (A1 and A2): 4 units each. Levels 5 to 16 (B1 to C2): 3 units each. Every unit has 4 lessons.
- Unit numbers restart at 1 inside each level.
- Each lesson: explanation, vocabulary, grammar, listening, speaking.

Reference sites were studied for structure and ideas only. All lesson text, audio scripts and questions here are written from scratch.

## Status

Material first, build next. The curriculum map and the placement bank are complete. Full lesson exercises (vocabulary lists, grammar practice, listening audio, quiz items) are written level by level during the build, and the level-up test banks (90 questions per level) are still to write.

## Running the app (login + placement test)

1. Create a Supabase project. In the SQL editor run `supabase/migrations/0001_init.sql`.
2. In Supabase Authentication → Sign In / Providers → Email: enable Email and turn **Confirm email off** (login is email + password only, no code).
3. Copy `.env.example` to `.env.local` and fill in: Supabase URL, anon key, service-role key, `AUTH_COOKIE_SECRET` (random, 16+ chars), and optionally `AZURE_SPEECH_KEY` / `AZURE_SPEECH_REGION` (without them speaking is recorded but not scored, and the result says so).
4. `npm install`, then `npm test` (scoring logic), then `npm run dev` and open http://localhost:3000.

Status: login (email + password), 30-question fixed placement test (3 rotating sets), result with per-skill scores + CEFR + numeric level, and a dashboard that lists the units of the learner's level. Listening currently uses browser text-to-speech until recorded audio exists.

### Better listening audio
By default listening uses the browser's text-to-speech with two different voices per conversation. For natural neural voices, run once with your Azure key: `AZURE_SPEECH_KEY=... AZURE_SPEECH_REGION=... node scripts/generate-listening-audio.mjs`. It writes mp3 files to `public/audio/placement/` and the player uses them automatically.
