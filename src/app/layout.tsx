import type { Metadata } from 'next';
import './globals.css';
import { Navbar } from '@/components/Navbar';

export const metadata: Metadata = {
  title: 'CloudWise — ABES Cloud Service-Model & Cost Advisor',
  description:
    'Recommend IaaS, PaaS, or SaaS and deployment models, compare ABES Cloud monthly costs, and simulate 24-hour elastic scaling.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
        <footer className="border-t border-slate-200/80 bg-white/80 py-5 text-xs text-slate-500">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6 lg:px-8">
            <p>
              <span className="font-semibold text-slate-700">CloudWise</span> · Cloud Hackathon 2026
              (Problem 2) · ABES Engineering College, Ghaziabad (25VA302)
            </p>
            <div className="flex items-center gap-4">
              <span>All costs use the fictional ABES Cloud rate card (zero real charges).</span>
              <a
                href="/health"
                target="_blank"
                rel="noreferrer"
                className="font-mono text-brand-600 hover:underline"
              >
                /health
              </a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
