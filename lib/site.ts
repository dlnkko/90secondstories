// Set NEXT_PUBLIC_SITE_URL once the domain is chosen.
export const CANONICAL_ORIGIN = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
