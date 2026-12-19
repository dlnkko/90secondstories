import { timingSafeEqual } from "node:crypto";

function same(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

// The database's one-minute clock sends this secret. The same one guards every route that spends money without a payment.
export function isInternal(request: Request) {
  const secret = process.env.CRON_SECRET || "";
  return Boolean(secret) && same(request.headers.get("authorization") || "", `Bearer ${secret}`);
}
