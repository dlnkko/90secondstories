import { getSecrets } from "./config";
import { sonnetText } from "./sonnet";

export type LabelledImage = { label: string; mime: string; data: string };

const MODEL = "gemini-3.8-flash";
// It usually answers in about 5 seconds.
const TIMEOUT_MS = 20_000;

// One JSON answer for small jobs like preparing image prompts. Gemini Flash is cheap and quick. Claude answers when Gemini fails or is slow.
export async function geminiJson<T>(instructions: string, input: string, signal?: AbortSignal, images: LabelledImage[] = []): Promise<T> {
  try {
    return await askGemini<T>(instructions, input, signal, images);
  } catch (error) {
    if (signal?.aborted) throw error;
    console.warn("small job on Claude", error instanceof Error ? error.message : error);
    const question = `${input}\n\nReturn the JSON only.`;
    const content = images.length
      ? [
          ...images.flatMap((image) => [
            { type: "text", text: image.label },
            { type: "image", source: { type: "base64", media_type: image.mime, data: image.data } },
          ]),
          { type: "text", text: question },
        ]
      : question;
    const text = await sonnetText(instructions, content, { maxTokens: 8192, effort: false, signal });
    return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as T;
  }
}

async function askGemini<T>(instructions: string, input: string, signal?: AbortSignal, images: LabelledImage[] = []): Promise<T> {
  const key = getSecrets().geminiApiKey;
  if (!key) throw new Error("GEMINI_API_KEY is missing.");
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]) : AbortSignal.timeout(TIMEOUT_MS),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: instructions }] },
      contents: [{ role: "user", parts: [...images.flatMap((image) => [{ text: image.label }, { inlineData: { mimeType: image.mime, data: image.data } }]), { text: input }] }],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: "application/json",
        maxOutputTokens: 8192,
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
