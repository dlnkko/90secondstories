import { createHash } from "node:crypto";
import { percentOff } from "./price";
import { CANONICAL_ORIGIN, CONTACT, OWNER_NAME } from "./site";

// The address in lower case, or nothing when it can't be one.
export function readEmail(value: unknown) {
  const email = String(value || "").trim().toLowerCase();
  return email.length <= 254 && /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email) ? email : "";
}

// False when another run is sending this same email right now. That run records it, so this one has nothing to do.
async function send(to: string, subject: string, text: string, html: string, key: string, headers?: Record<string, string>) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) throw new Error("RESEND_API_KEY or EMAIL_FROM is missing.");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    // Resend ignores a repeat of the same key, so a retry never sends the email twice.
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify({ from, to: [to], subject, text, html, headers }),
    signal: AbortSignal.timeout(20_000),
  });
  if (response.ok) return true;
  const { name } = (await response.json().catch(() => ({}))) as { name?: string };
  if (response.status === 409 && name === "concurrent_idempotent_requests") return false;
  // This key already sent an email, with an older wording. It must not go out twice.
  if (response.status === 409 && name === "invalid_idempotent_request") return true;
  throw new Error(`Resend returned ${response.status}${name ? ` (${name})` : ""}.`);
}

// Once, to someone who opened the payment page and didn't pay. The button goes straight to the payment page for their own story.
export async function sendOffer(to: string, storyId: string, price: number, regular: number) {
  const page = `${CANONICAL_ORIGIN}/story/${storyId}`;
  const off = `${percentOff(price, regular)}% off`;
  return send(
    to,
    `${off}: your film for $${price}`,
    `Your story is ready to become a film.\n\nWe saved your story and your characters. Finish your order now and get ${off}: US$${price} instead of US$${regular}.\n\nMake my film for $${price}:\n${page}/pay\n\nAs soon as you pay, we start on your 90-second film. It usually takes less than 30 minutes, and we'll email it to you. There's nothing to fill in again. If you don't like it, you get your money back.\n\nSee your characters again:\n${page}\n\nDid something go wrong when you tried to pay? Write to ${CONTACT}.\n\nYou're getting this one email because you started an order at 90 Second Stories, run by ${OWNER_NAME}. Stop offers: ${page}/stop`,
    `<div style="font-family:Georgia,serif;max-width:480px;margin:0 auto;padding:32px 16px;color:#241c15">
<h1 style="font-size:26px;font-weight:normal">Your story is ready to become a film.</h1>
<p style="font-size:16px;line-height:1.6">We saved your story and your characters. Finish your order now and get <strong>${off}</strong>.</p>
<p style="font-size:28px;margin:20px 0"><strong>US$${price}</strong> <s style="font-size:18px;color:#75695d">US$${regular}</s></p>
<p style="margin:28px 0"><a href="${page}/pay" style="background:#ffc233;color:#10282a;font-weight:bold;padding:14px 24px;text-decoration:none;border-radius:6px">Make my film for $${price}</a></p>
<p style="font-size:16px;line-height:1.6">As soon as you pay, we start on your 90-second film. It usually takes less than 30 minutes, and we&#39;ll email it to you. There&#39;s nothing to fill in again. If you don&#39;t like it, you get your money back.</p>
<p style="font-size:16px"><a href="${page}" style="color:#241c15">See your characters again</a></p>
<p style="font-size:16px;line-height:1.6">Did something go wrong when you tried to pay? Write to <a href="mailto:${CONTACT}" style="color:#241c15">${CONTACT}</a>.</p>
<p style="font-size:13px;color:#75695d">You&#39;re getting this one email because you started an order at 90 Second Stories, run by ${OWNER_NAME}. <a href="${page}/stop" style="color:#75695d">Stop offers</a></p></div>`,
    `story-offer/${storyId}/${to}`,
    { "List-Unsubscribe": `<${CANONICAL_ORIGIN}/api/stories/${storyId}/stop>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  );
}

export async function sendStoryStarted(to: string, storyId: string) {
  const page = `${CANONICAL_ORIGIN}/story/${storyId}`;
  return send(
    to,
    "Your film is on its way",
    `Your film is on its way.\n\nWe're turning your story into a 90-second film right now. It usually takes less than 30 minutes, and we'll email you the moment it's ready.\n\nYou can also watch for it here:\n${page}\n\nThis link is private. Share it only with the people you want to see your film.`,
    `<div style="font-family:Georgia,serif;max-width:480px;margin:0 auto;padding:32px 16px;color:#241c15">
<h1 style="font-size:26px;font-weight:normal">Your film is on its way.</h1>
<p style="font-size:16px;line-height:1.6">We&#39;re turning your story into a 90-second film right now. It usually takes less than 30 minutes, and we&#39;ll email you the moment it&#39;s ready.</p>
<p style="margin:28px 0"><a href="${page}" style="background:#241c15;color:#fff;padding:14px 24px;text-decoration:none;border-radius:6px">See my characters</a></p>
<p style="font-size:13px;color:#75695d">This link is private. Share it only with the people you want to see your film.</p></div>`,
    `story-started/${storyId}/${to}`,
  );
}

export async function sendStoryReady(to: string, storyId: string) {
  const page = `${CANONICAL_ORIGIN}/story/${storyId}`;
  const film = `${CANONICAL_ORIGIN}/api/stories/${storyId}/download`;
  return send(
    to,
    "Your film is ready",
    `Your 90-second film is ready.\n\nWatch it, download it, or share it:\n${page}\n\nDownload it:\n${film}?save=1\n\nThis page is only for you. To send your film to someone, open it and tap Share link.`,
    `<div style="font-family:Georgia,serif;max-width:480px;margin:0 auto;padding:32px 16px;color:#241c15">
<h1 style="font-size:26px;font-weight:normal">Your film is ready.</h1>
<p style="font-size:16px;line-height:1.6">Your 90-second film is finished. Watch it, download it, and share it with the people who were there.</p>
<p style="margin:28px 0"><a href="${page}" style="background:#241c15;color:#fff;padding:14px 24px;text-decoration:none;border-radius:6px">Watch and save my film</a></p>
<p style="font-size:16px"><a href="${film}?save=1" style="color:#241c15">Download it</a></p>
<p style="font-size:13px;color:#75695d">This page is only for you. To send your film to someone, open it and tap Share link.</p></div>`,
    `story-ready/${storyId}/${to}`,
  );
}

export async function alertOwner(storyId: string, reason: string) {
  const to = process.env.ALERT_EMAIL;
  if (!to) throw new Error("ALERT_EMAIL is missing.");
  const text = `A paid film needs attention.\n\nStory: ${storyId}\nReason: ${reason}`;
  const key = createHash("sha256").update(reason).digest("hex").slice(0, 16);
  return send(to, "A paid film needs attention", text, `<pre>${text.replace(/[<>&]/g, " ")}</pre>`, `story-alert/${storyId}/${key}`);
}
