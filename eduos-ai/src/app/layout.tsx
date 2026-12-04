import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EduOS AI",
  description: "AI-native operating system for schools and colleges",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
