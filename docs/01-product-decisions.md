# Product decisions (7 Dec 2026)

## Level map

| CEFR | Levels | Units per level |
|---|---|---|
| A1 | 1, 2 | 4 each |
| A2 | 3, 4 | 4 each |
| B1 | 5, 6, 7 | 3 each |
| B2 | 8, 9, 10 | 3 each |
| C1 | 11, 12, 13 | 3 each |
| C2 | 14, 15, 16 | 3 each |

16 levels, 52 units. Result label format: `B1 Level 6`.

## Flow

1. Sign up or log in.
2. Placement test returns CEFR band, numeric level and a score per skill.
3. Dashboard shows the units of the learner's level.
4. Complete all units in the level.
5. A graded Level-up test unlocks (for example B1 Level 5 to Level 6). Passing moves the learner up.
6. Retaking the placement test never removes progress.

## Login

Password + OTP on a new device. No OTP on a trusted device. A "trust this device" tick stores a long-lived device token. OTP is asked again for a new device, an expired token, or sensitive actions (password change, payment).

## Placement test (fixed length, not adaptive)

- The student answers all 30 questions first. The result appears only after the last answer. No early stop, nothing scored mid-test.
- Proposed blueprint (to confirm):

| Skill | Questions |
|---|---|
| Grammar | 9 |
| Vocabulary and Reading | 8 (5 vocabulary + 3 reading) |
| Listening | 8 |
| Speaking | 5 (recorded answer, pronunciation scored, Azure candidate) |

- 5 questions per CEFR band (A1 to C2), spread evenly.
- Result page: score per skill (0 to 100), overall score, CEFR band, numeric level, weak-area review.
- Score-to-level mapping needs calibration with real test takers.
- "Don't know" button so guessing is not forced.
- Progress is saved so the student can resume. Result stays hidden until all 30 are answered.
- Retake uses a different question set (bank should be about 3 times the test size).

## Level-up test

Graded test, same skills as the placement test, but questions are specific to the level and cover all its units. Pass gives a certificate and a badge.

## Unit and lesson template

Every unit has 4 lessons. Unit numbers restart at 1 inside each level. Curriculum files: `curriculum/level-XX.json`.

Every unit has a theme. Each lesson = explanation, vocabulary, grammar, listening, speaking (writing task and dictation removed). Speaking in every unit has pronunciation scoring.

Example: Unit 13 "Manners and etiquette"
- Lesson 1: Giving cultural advice to a colleague
- Lesson 2: Asking someone for a favor
- Lesson 3: Discussing office etiquette
- Lesson 4: Expressing sympathy

## Pricing

- Free: placement test and vocabulary list.
- Paid: all other features.
- Certificates: a certificate can be issued for the placement test. Paid users pay half price, free users pay full price.

## Language

Top-right switch between English and Bahasa Indonesia. Default is English.

## Approved features

Numbered levels with roadmap 1 to 16, level-up certificate and badge, AI feedback on writing and journal entries (grammar fixes and level estimate), adaptive review (wrong quiz answers feed the flashcard queue), per-skill scores, learning reminders, study plan generator, streak freeze, level-up celebration.

## AI Class (new idea, to decide)

Conversation with an AI, paid with credit points that can be topped up. Cost model: credits per minute, a small monthly allowance in the paid plan, session length and daily caps, and a price set after measuring real cost per minute (speech-to-text, language model, text-to-speech, plus Azure pronunciation scoring per audio minute).

## Tech stack

Next.js + Supabase (see `06-tech-and-data-model.md`).

## Open items

- Confirm the 30-question blueprint and ordering.
- Score-to-level mapping.
- Platform language for explanations per level.
- Business and ops (admin panel, group dashboards, analytics): later.


## Update 2026-12-07: login simplified
OTP / trusted-device step removed for now: login is email + password only (Supabase 'Confirm email' off). Reason: Supabase's default email sender cannot send 6-digit codes without custom SMTP. Can be re-added later with custom SMTP (the trusted_devices table is kept in the migration).
