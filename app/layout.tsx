import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "90 Second Stories",
  description: "The best stories of your life were never filmed. Tell us one, and we'll turn it into a 90-second animated film.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
