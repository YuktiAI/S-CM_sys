"use client";

export function PageTransition({ children }: { children: React.ReactNode }) {
  // We removed Framer Motion AnimatePresence here because it actively fights with
  // Next.js App Router concurrent rendering, causing multi-second delays on navigation.
  // Pages already use Tailwind `animate-in fade-in` for smooth entrance animations!
  return <>{children}</>;
}
