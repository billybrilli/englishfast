import "server-only";

export interface PronunciationResult {
  score: number; // 0 to 100, overall pronunciation score
  accuracy: number | null;
  fluency: number | null;
  completeness: number | null;
  prosody: number | null;
}

// Azure Speech short-audio REST API with pronunciation assessment.
// Input must be 16 kHz, 16-bit, mono PCM WAV (the browser converts recordings to this).
// Returns null when Azure is not configured or the call fails; the caller then marks speaking as not assessed.
export async function assessPronunciation(wav: ArrayBuffer, referenceText?: string): Promise<PronunciationResult | null> {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) return null;

  const config: Record<string, unknown> = {
    GradingSystem: "HundredMark",
    Granularity: "Word",
    Dimension: "Comprehensive",
    EnableMiscue: Boolean(referenceText),
    EnableProsodyAssessment: "True",
  };
  if (referenceText) config.ReferenceText = referenceText;

  const url = `https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=en-US&format=detailed`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000",
        Accept: "application/json",
        "Pronunciation-Assessment": Buffer.from(JSON.stringify(config)).toString("base64"),
      },
      body: wav,
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      RecognitionStatus?: string;
      NBest?: Array<Record<string, unknown> & { PronunciationAssessment?: Record<string, number> }>;
    };
    if (json.RecognitionStatus !== "Success" || !json.NBest?.length) return null;
    const best = json.NBest[0];
    const pa = (best.PronunciationAssessment ?? best) as Record<string, number | undefined>;
    const num = (v: unknown) => (typeof v === "number" ? v : null);
    const score = num(pa.PronScore) ?? num(pa.AccuracyScore);
    if (score === null) return null;
    return {
      score,
      accuracy: num(pa.AccuracyScore),
      fluency: num(pa.FluencyScore),
      completeness: num(pa.CompletenessScore),
      prosody: num(pa.ProsodyScore),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
