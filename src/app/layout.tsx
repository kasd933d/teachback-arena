import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Unbounded } from 'next/font/google';
import { Atkinson_Hyperlegible } from 'next/font/google';
import './globals.css';

const unbounded = Unbounded({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-unbounded' });
const atkinson = Atkinson_Hyperlegible({ subsets: ['latin'], weight: ['400', '700'], style: ['normal', 'italic'], variable: '--font-atkinson' });

export const metadata: Metadata = {
  title: 'TeachBack Arena — Teach the monster. Defeat the misconception.',
  description: 'Voice-first educational battles against ZORB, a confused alien learner.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${unbounded.variable} ${atkinson.variable}`}>
      <body>{children}</body>
    </html>
  );
}
