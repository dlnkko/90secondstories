import Script from "next/script";

// Counts visits without cookies, so it needs no yes. The plain script.js sets cookies for a year and would.
// Only the landing and the form load it. A story's address is private and must never reach it.
export function DataFast() {
  return (
    <Script
      id="datafast"
      strategy="afterInteractive"
      data-website-id="dfid_V4kQKfytmIqzAY8ASTh39"
      data-domain="90secondstories.com"
      src="https://datafa.st/js/script.cookieless.js"
    />
  );
}
