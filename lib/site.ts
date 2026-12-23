// Set NEXT_PUBLIC_SITE_URL once the domain is chosen.
export const CANONICAL_ORIGIN = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

// Who runs the business, and where customers write. Shown on the legal pages and after a payment.
export const OWNER_NAME = "Diego Linares";
export const CONTACT = "diegolinaresd10@gmail.com";
