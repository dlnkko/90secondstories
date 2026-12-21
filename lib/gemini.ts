import { getSecrets } from "./config";

const MODEL = "gemini-3.8-flash";

// One JSON answer from Gemini Flash. Cheap and quick, for small jobs like preparing image prompts.
export async function geminiJson<T>(instructions: string, input: string, signal?: AbortSignal): Promise<T> {
  const key = getSecrets().geminiApiKey;
  if (!key) throw new Error("GEMINI_API_KEY is missing.");
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(60_000)]) : AbortSignal.timeout(60_000),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: instructions }] },
      contents: [{ role: "user", parts: [{ text: input }] }],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: "application/json",
        maxOutputTokens: 4096,
        // Low thinking answers in about 5 seconds instead of 10 to 30.
        thinkingConfig: { thinkingLevel: "low" },
      },
    }),
  });
  const json = (await response.json().catch(() => ({}))) as {
    error?: { message?: string };
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  if (!response.ok) throw new Error(json.error?.message?.slice(0, 180) || `Gemini returned ${response.status}.`);
  const text = (json.candidates?.[0]?.content?.parts || []).map((part) => part.text || "").join("");
  return JSON.parse(text) as T;
}
