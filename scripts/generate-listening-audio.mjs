// Generates natural two-voice listening audio with Azure neural text-to-speech and links it into the placement sets.
// Usage: AZURE_SPEECH_KEY=... AZURE_SPEECH_REGION=... node scripts/generate-listening-audio.mjs
// Output: public/audio/placement/<id>.mp3 and an "audio" field on each listening question.
// NOTE: not yet run with a real key. Check one file by ear before committing the whole batch.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const key = process.env.AZURE_SPEECH_KEY;
const region = process.env.AZURE_SPEECH_REGION;
if (!key || !region) {
  console.error("Set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION first.");
  process.exit(1);
}

const VOICES = ["en-US-JennyNeural", "en-US-GuyNeural", "en-GB-SoniaNeural", "en-GB-RyanNeural"];
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function ssml(question) {
  const lines = question.dialogue ?? [{ s: "Speaker", t: question.script }];
  const speakers = [...new Set(lines.map((l) => l.s))];
  const slow = question.band === "A1" || question.band === "A2";
  const parts = lines.map((l) => {
    const voice = VOICES[speakers.indexOf(l.s) % VOICES.length];
    return `<voice name="${voice}"><prosody rate="${slow ? "-12%" : "0%"}">${esc(l.t)}</prosody></voice><break time="450ms"/>`;
  });
  return `<speak version="1.0" xml:lang="en-US">${parts.join("")}</speak>`;
}

mkdirSync("public/audio/placement", { recursive: true });
for (const n of [1, 2, 3]) {
  const path = `placement/set-${n}.json`;
  const data = JSON.parse(readFileSync(path, "utf8"));
  for (const q of data.questions) {
    if (q.skill !== "listening") continue;
    const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
        "User-Agent": "englishfast",
      },
      body: ssml(q),
    });
    if (!res.ok) throw new Error(`${q.id}: ${res.status} ${await res.text()}`);
    writeFileSync(`public/audio/placement/${q.id}.mp3`, Buffer.from(await res.arrayBuffer()));
    q.audio = `/audio/placement/${q.id}.mp3`;
    console.log("done", q.id);
  }
  writeFileSync(path, JSON.stringify(data, null, 1));
}
