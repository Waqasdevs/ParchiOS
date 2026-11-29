'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { getClientPreset } from '@/lib/presets';
import { PosDemoWorkspace } from '@/components/Demo/PosDemoWorkspace';

export default function ClientDemoPage() {
  const params = useParams<{ slug?: string }>();
  const slug = typeof params?.slug === 'string' ? params.slug : '';
  const preset = getClientPreset(slug);

  if (!preset) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-100 dark:bg-[#15130F] px-4 text-center">
        <div className="max-w-md w-full bg-white dark:bg-[#27231D] rounded-3xl p-8 border border-black/10 dark:border-white/10 shadow-apple-modal space-y-4">
          <div className="text-xs font-bold uppercase tracking-wider text-rush">parchiOS Custom Preview</div>
          <h1 className="text-xl font-bold text-neutral-900 dark:text-neutral-100">
            Demo Link Not Found
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            No custom menu preview matches <span className="font-mono font-semibold">{slug || 'this URL'}</span>.
          </p>
          <Link
            href="/demo"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-apple-blue hover:bg-apple-blue-hover text-white text-xs font-bold transition-all"
          >
            Open Standard parchiOS Demo →
          </Link>
        </div>
      </div>
    );
  }

  return <PosDemoWorkspace preset={preset} />;
}
