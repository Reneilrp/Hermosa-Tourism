import Link from 'next/link';
import { Compass } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-[70dvh] flex flex-col items-center justify-center px-4 text-center space-y-4">
      <div className="w-16 h-16 rounded-3xl bg-[#433458] text-[#FECB00] flex items-center justify-center shadow-lg">
        <Compass className="w-8 h-8" />
      </div>
      <h1 className="text-2xl font-extrabold" style={{ fontFamily: 'var(--font-hero), sans-serif' }}>
        Destination Not Found
      </h1>
      <p className="text-sm text-[var(--vg-ink-muted)] max-w-md">
        This page does not exist in the VintaGo Zamboanga & BARMM tourism guide.
      </p>
      <Link
        href="/explore"
        className="inline-flex items-center justify-center min-h-[48px] px-6 rounded-2xl bg-[#BF1F46] text-white font-extrabold text-sm"
      >
        Explore Verified Places →
      </Link>
    </div>
  );
}
