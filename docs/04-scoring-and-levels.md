# Placement scoring and level mapping (provisional)

Calibrate every number below with real test takers before launch.

## Per-skill score

Each skill is scored 0 to 100.

| Skill | Questions | How scored |
|---|---|---|
| Grammar | 9 | correct answers / 9 x 100 |
| Vocabulary and Reading | 8 | correct answers / 8 x 100 |
| Listening | 8 | correct answers / 8 x 100 |
| Speaking | 5 | average pronunciation score from Azure (accuracy, fluency, completeness), 0 to 100 |

"Don't know" counts as a wrong answer with no penalty beyond that.

## Band-weighted correctness

Questions are 5 per CEFR band. Harder bands count more, so one lucky A1 answer cannot lift the level:

| Band | Weight per correct question |
|---|---|
| A1 | 1 |
| A2 | 1.5 |
| B1 | 2 |
| B2 | 2.5 |
| C1 | 3 |
| C2 | 3.5 |

Overall score = weighted correct points / maximum points x 100 (speaking items use score/100 as the fraction correct).

## Overall weights

Grammar 30%, Vocabulary and Reading 25%, Listening 25%, Speaking 20%. Overall score is the weighted mean of the four skill scores.

## Overall score to numeric level

| Overall score | Level | CEFR |
|---|---|---|
| 0 to 9 | 1 | A1 |
| 10 to 16 | 2 | A1 |
| 17 to 23 | 3 | A2 |
| 24 to 30 | 4 | A2 |
| 31 to 37 | 5 | B1 |
| 38 to 43 | 6 | B1 |
| 44 to 49 | 7 | B1 |
| 50 to 55 | 8 | B2 |
| 56 to 61 | 9 | B2 |
| 62 to 67 | 10 | B2 |
| 68 to 73 | 11 | C1 |
| 74 to 79 | 12 | C1 |
| 80 to 85 | 13 | C1 |
| 86 to 90 | 14 | C2 |
| 91 to 95 | 15 | C2 |
| 96 to 100 | 16 | C2 |

## Safety rules

- If the weakest skill is more than 3 levels below the overall level, show a warning on the result page and suggest practice in that skill. The overall level does not change.
- Speaking is skipped if the microphone is not allowed. Then overall score uses the other three skills (weights rescaled), and the result is flagged "speaking not assessed".
- A retake never lowers a learner's current level. It can only raise it, or the learner can choose to start at the lower level.

## Result page content

Overall score, CEFR band, numeric level (for example "B1 Level 6"), the four skill scores with a short comment each, the weakest skill, and the first unit to study.
