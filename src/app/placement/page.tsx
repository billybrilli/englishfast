"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import { blobToWav16k } from "@/lib/audio";
import type { PlacementResult, ScoredSkill } from "@/lib/scoring";

interface Question {
  id: string;
  band: string;
  skill: "grammar" | "vocabulary" | "reading" | "listening" | "speaking";
  type: "mcq" | "typein" | "open";
  q?: string;
  prompt?: string;
  passage?: string;
  script?: string;
  dialogue?: { s: string; t: string }[];
  audio?: string;
  options?: string[];
  plays?: number;
  min_seconds?: number;
}

type AnswerMap = Record<string, number | string | null>; // undefined = unanswered, null = "I don't know"
type Phase = "loading" | "intro" | "test" | "submitting" | "result" | "error";

interface Saved {
  answers: AnswerMap;
  index: number;
  plays: Record<string, number>;
  spoken: Record<string, "recorded" | "skipped">;
}

const storageKey = (attemptId: string) => `ef_placement_${attemptId}`;

export default function PlacementPage() {
  const { t } = useT();
  const [phase, setPhase] = useState<Phase>("loading");
  const [attemptId, setAttemptId] = useState("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [resumed, setResumed] = useState(false);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [index, setIndex] = useState(0);
  const [plays, setPlays] = useState<Record<string, number>>({});
  const [spoken, setSpoken] = useState<Record<string, "recorded" | "skipped">>({});
  const [result, setResult] = useState<PlacementResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load or resume an attempt.
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/placement/start", { method: "POST" });
        if (!res.ok) throw new Error("start");
        const data = await res.json();
        setAttemptId(data.attemptId);
        setQuestions(data.questions);
        setResumed(Boolean(data.resumed));
        try {
          const raw = localStorage.getItem(storageKey(data.attemptId));
          if (raw) {
            const saved: Saved = JSON.parse(raw);
            setAnswers(saved.answers ?? {});
            setIndex(Math.min(saved.index ?? 0, data.questions.length - 1));
            setPlays(saved.plays ?? {});
            setSpoken(saved.spoken ?? {});
          }
        } catch {
          // ignore corrupted local progress
        }
        setPhase("intro");
      } catch {
        setError(t("login.error.generic"));
        setPhase("error");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save progress locally so a refresh does not lose answers.
  useEffect(() => {
    if (!attemptId || phase !== "test") return;
    const saved: Saved = { answers, index, plays, spoken };
    try {
      localStorage.setItem(storageKey(attemptId), JSON.stringify(saved));
    } catch {
      // storage may be full or blocked
    }
  }, [attemptId, answers, index, plays, spoken, phase]);

  const total = questions.length;
  const q = questions[index];

  const isAnswered = useCallback(
    (qq: Question) => {
      if (qq.skill === "speaking") return spoken[qq.id] !== undefined;
      return answers[qq.id] !== undefined;
    },
    [answers, spoken],
  );
  const answeredCount = useMemo(() => questions.filter(isAnswered).length, [questions, isAnswered]);

  async function finish() {
    const missing = total - answeredCount;
    if (missing > 0 && !window.confirm(t("placement.unanswered", { n: missing }))) return;
    setPhase("submitting");
    try {
      const res = await fetch("/api/placement/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attemptId, answers }),
      });
      if (!res.ok) throw new Error("submit");
      const data = await res.json();
      setResult(data.result);
      try {
        localStorage.removeItem(storageKey(attemptId));
      } catch {
        // ignore
      }
      setPhase("result");
    } catch {
      setError(t("login.error.generic"));
      setPhase("test");
    }
  }

  if (phase === "loading") return <div className="card center">{t("placement.loading")}</div>;
  if (phase === "error") return <div className="card"><div className="error">{error}</div></div>;

  if (phase === "intro") {
    return (
      <div className="card">
        <h1>{t("placement.introTitle")}</h1>
        <p className="muted">{t("placement.introText")}</p>
        <ul>
          <li>{t("placement.tips1")}</li>
          <li>{t("placement.tips2")}</li>
          <li>{t("placement.tips3")}</li>
          <li>{t("placement.tips4")}</li>
        </ul>
        <button className="btn block" onClick={() => setPhase("test")}>
          {resumed && answeredCount > 0 ? t("placement.resume") : t("placement.start")}
        </button>
      </div>
    );
  }

  if (phase === "submitting") return <div className="card center">{t("placement.submitting")}</div>;

  if (phase === "result" && result) return <ResultView result={result} />;

  if (!q) return null;
  const isLast = index === total - 1;
  const pct = Math.round((answeredCount / total) * 100);

  return (
    <div className="card">
      <div className="q-meta">
        <span>{t("placement.question", { n: index + 1, total })}</span>
        <span>{t("placement.answeredCount", { n: answeredCount, total })}</span>
      </div>
      <div className="progress" aria-hidden="true"><div style={{ width: `${pct}%` }} /></div>

      {error && <div className="error" role="alert">{error}</div>}

      {q.skill === "reading" && q.passage && <div className="passage">{q.passage}</div>}
      {q.skill === "listening" && (
        <ListeningPlayer
          key={q.id}
          question={q}
          used={plays[q.id] ?? 0}
          onPlay={() => setPlays((p) => ({ ...p, [q.id]: (p[q.id] ?? 0) + 1 }))}
        />
      )}

      <div className="q-text">{q.q ?? q.prompt}</div>

      {q.type === "mcq" && (
        <div className="options" role="radiogroup">
          {q.options!.map((opt, i) => (
            <label key={i} className={`option ${answers[q.id] === i ? "selected" : ""}`}>
              <input type="radio" name={q.id} checked={answers[q.id] === i} onChange={() => setAnswers((a) => ({ ...a, [q.id]: i }))} />
              <span>{opt}</span>
            </label>
          ))}
        </div>
      )}

      {q.type === "typein" && (
        <input
          type="text"
          placeholder={t("placement.typeHere")}
          value={typeof answers[q.id] === "string" ? (answers[q.id] as string) : ""}
          onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
        />
      )}

      {q.skill === "speaking" && (
        <SpeakingRecorder
          key={q.id}
          attemptId={attemptId}
          question={q}
          state={spoken[q.id]}
          onDone={(s) => setSpoken((m) => ({ ...m, [q.id]: s }))}
        />
      )}

      <div className="nav-row">
        <div className="group">
          <button className="btn secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>
            {t("placement.back")}
          </button>
          {q.skill !== "speaking" && (
            <button className="btn secondary" onClick={() => setAnswers((a) => ({ ...a, [q.id]: null }))}>
              {t("placement.dontKnow")}
            </button>
          )}
        </div>
        {isLast ? (
          <button className="btn" onClick={finish}>{t("placement.finish")}</button>
        ) : (
          <button className="btn" onClick={() => setIndex(index + 1)}>{t("placement.next")}</button>
        )}
      </div>
      {isLast && answeredCount < total && (
        <p className="hint">{t("placement.unanswered", { n: total - answeredCount })}</p>
      )}
    </div>
  );
}

// Preferred natural-sounding English voices, best first (macOS, iOS, Chrome, Edge, Android).
const VOICE_HINTS = [
  /natural|neural|premium|enhanced/i,
  /samantha|daniel|karen|moira|serena|oliver|google (us|uk) english|aria|jenny|guy|libby|ryan/i,
];

function pickVoices(): SpeechSynthesisVoice[] {
  const all = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("en"));
  const score = (v: SpeechSynthesisVoice) => VOICE_HINTS.reduce((n, re, i) => n + (re.test(v.name) ? 10 - i * 3 : 0), 0) + (v.localService ? 0 : 1);
  return [...all].sort((x, y) => score(y) - score(x));
}

function ListeningPlayer({ question, used, onPlay }: { question: Question; used: number; onPlay: () => void }) {
  const { t } = useT();
  const max = question.plays ?? 2;
  const left = Math.max(0, max - used);
  const [playing, setPlaying] = useState(false);
  const [voicesReady, setVoicesReady] = useState(false);
  const cancelled = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    if (!supported) return;
    const load = () => setVoicesReady(window.speechSynthesis.getVoices().length > 0);
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => {
      cancelled.current = true;
      window.speechSynthesis.removeEventListener("voiceschanged", load);
      window.speechSynthesis.cancel();
      audioRef.current?.pause();
    };
  }, [supported]);

  function play() {
    if (left <= 0 || playing) return;
    onPlay();
    setPlaying(true);
    cancelled.current = false;

    // A recorded audio file always wins when one exists for this question.
    if (question.audio) {
      const el = new Audio(question.audio);
      audioRef.current = el;
      el.onended = () => setPlaying(false);
      el.onerror = () => setPlaying(false);
      void el.play().catch(() => setPlaying(false));
      return;
    }
    if (!supported) return setPlaying(false);

    const lines = question.dialogue ?? [{ s: "Speaker", t: question.script ?? "" }];
    const speakers = [...new Set(lines.map((l) => l.s))];
    const voices = pickVoices();
    const slow = question.band === "A1" || question.band === "A2";
    window.speechSynthesis.cancel();

    let i = 0;
    const next = () => {
      if (cancelled.current || i >= lines.length) return setPlaying(false);
      const line = lines[i++];
      const idx = speakers.indexOf(line.s);
      const u = new SpeechSynthesisUtterance(line.t);
      u.lang = "en-US";
      // Different voice and pitch for each speaker so a conversation sounds like one.
      const v = voices[idx % Math.max(voices.length, 1)];
      if (v) u.voice = v;
      u.pitch = speakers.length > 1 ? (idx === 0 ? 1.1 : 0.85) : 1;
      u.rate = slow ? 0.85 : 0.97;
      u.onend = () => setTimeout(next, 450);
      u.onerror = () => setPlaying(false);
      window.speechSynthesis.speak(u);
    };
    next();
  }

  const speakerCount = question.dialogue ? new Set(question.dialogue.map((l) => l.s)).size : 1;

  return (
    <div className="audio-box">
      {supported || question.audio ? (
        <>
          <div className="audio-row">
            <button className="btn secondary" onClick={play} disabled={left <= 0 || playing || (!question.audio && !voicesReady)}>
              {playing ? t("placement.playing") : t("placement.play")}
            </button>
            <div className={`wave ${playing ? "on" : ""}`} aria-hidden="true">
              {Array.from({ length: 14 }, (_, i) => (
                <span key={i} style={{ animationDelay: `${(i % 7) * 0.09}s` }} />
              ))}
            </div>
            <span className="muted">{t("placement.playsLeft", { n: left })}</span>
          </div>
          <p className="hint" style={{ margin: "8px 0 0" }}>
            {speakerCount > 1 ? t("placement.listenConversation") : t("placement.listenOnce")}
          </p>
        </>
      ) : (
        <>
          <p className="muted">{t("placement.noAudio")}</p>
          <p>{question.script}</p>
        </>
      )}
    </div>
  );
}

function SpeakingRecorder({
  attemptId,
  question,
  state,
  onDone,
}: {
  attemptId: string;
  question: Question;
  state: "recorded" | "skipped" | undefined;
  onDone: (s: "recorded" | "skipped") => void;
}) {
  const { t } = useT();
  const [status, setStatus] = useState<"idle" | "recording" | "uploading" | "denied">("idle");
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const min = question.min_seconds ?? 20;

  useEffect(() => {
    return () => {
      if (timer.current) clearInterval(timer.current);
      stream.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  async function start() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = s;
      chunks.current = [];
      const rec = new MediaRecorder(s);
      rec.ondataavailable = (e) => e.data.size > 0 && chunks.current.push(e.data);
      rec.onstop = upload;
      rec.start();
      recorder.current = rec;
      setSeconds(0);
      setStatus("recording");
      timer.current = setInterval(() => setSeconds((x) => x + 1), 1000);
    } catch {
      setStatus("denied");
    }
  }

  function stop() {
    if (timer.current) clearInterval(timer.current);
    recorder.current?.stop();
    stream.current?.getTracks().forEach((tr) => tr.stop());
  }

  async function upload() {
    setStatus("uploading");
    try {
      const blob = new Blob(chunks.current, { type: recorder.current?.mimeType || "audio/webm" });
      const wav = await blobToWav16k(blob);
      const form = new FormData();
      form.set("attemptId", attemptId);
      form.set("questionId", question.id);
      form.set("audio", wav, "answer.wav");
      const res = await fetch("/api/placement/speaking", { method: "POST", body: form });
      if (!res.ok) throw new Error("upload");
      onDone("recorded");
      setStatus("idle");
    } catch {
      setStatus("idle");
    }
  }

  return (
    <div className="rec-box">
      <p className="muted">{t("placement.minSeconds", { n: min })}</p>
      {status === "recording" && (
        <p><span className="rec-dot" />{t("placement.recording")} {seconds}s</p>
      )}
      {status === "uploading" && <p>{t("placement.uploading")}</p>}
      {status === "denied" && <div className="warn">{t("placement.micDenied")}</div>}
      {state === "recorded" && status === "idle" && <div className="success">{t("placement.recorded")}</div>}
      {state === "skipped" && status === "idle" && <div className="warn">{t("placement.skipSpeaking")} ✓</div>}

      <div className="group" style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
        {status !== "recording" && status !== "uploading" && (
          <button className="btn" onClick={start}>
            {state === "recorded" ? t("placement.rerecord") : t("placement.record")}
          </button>
        )}
        {status === "recording" && (
          <button className="btn" onClick={stop} disabled={seconds < 3}>
            {t("placement.stop")}
          </button>
        )}
        {status !== "recording" && status !== "uploading" && state !== "recorded" && (
          <button className="btn secondary" onClick={() => onDone("skipped")}>
            {t("placement.skipSpeaking")}
          </button>
        )}
      </div>
    </div>
  );
}

function ResultView({ result }: { result: PlacementResult }) {
  const { t } = useT();
  const order: ScoredSkill[] = ["grammar", "vocab_reading", "listening", "speaking"];
  return (
    <div className="card">
      <h1>{t("placement.result.title")}</h1>
      <div className="muted">{t("placement.result.level")}</div>
      <div className="level-big">{result.label}</div>
      <div className="muted">
        {t("placement.result.overall")}: <strong>{result.overall}</strong> / 100
      </div>

      <h2 style={{ marginTop: 24 }}>{t("placement.result.skills")}</h2>
      {order.map((k) => {
        const s = result.skills[k];
        return (
          <div className="skill-row" key={k}>
            <span>{t(`placement.result.${k}` as never)}</span>
            <div className="bar"><div style={{ width: `${s.score ?? 0}%` }} /></div>
            <strong>{s.score === null ? t("placement.result.notAssessed") : Math.round(s.score)}</strong>
          </div>
        );
      })}

      {!result.speakingAssessed && <div className="warn">{t("placement.result.noSpeaking")}</div>}
      {result.weakestSkill && (
        <div className="hint" style={{ marginTop: 14 }}>
          {t("placement.result.weakest", { skill: t(`placement.result.${result.weakestSkill}` as never) })}
        </div>
      )}
      {result.skillGapWarning && <div className="warn">{t("placement.result.gap")}</div>}

      <Link href="/dashboard" className="btn block center">{t("placement.result.start")}</Link>
    </div>
  );
}
