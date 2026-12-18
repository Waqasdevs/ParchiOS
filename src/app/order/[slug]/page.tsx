'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { getClientPreset } from '@/lib/presets';
import { HFC_CATEGORIES, HFC_MENU_ITEMS } from '@/lib/initialCatalog';
import { OnlineOrderPage } from '@/components/Order/OnlineOrderPage';

export default function CustomerOnlineOrderRoute() {
  const params = useParams<{ slug?: string }>();
  const slug = typeof params?.slug === 'string' ? params.slug.trim().toLowerCase() : '';

  if (slug === 'demo' || slug === 'parchios-demo') {
    return (
      <OnlineOrderPage
        slug="parchios-demo"
        brandTitle="parchiOS Demo Restaurant"
        phone="0300-0000000"
        address="Main Commercial Market"
        tagline="Order Fresh Online"
        currency="Rs."
        deliveryFee={150}
        categories={HFC_CATEGORIES}
        menuItems={HFC_MENU_ITEMS}
      />
    );
  }

  const preset = getClientPreset(slug);
  if (!preset) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-100 px-4 text-center">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-black/10 shadow-lg space-y-4">
          <div className="text-xs font-bold uppercase tracking-wider text-red-600">
            Online Ordering
          </div>
          <h1 className="text-xl font-bold text-neutral-900">Restaurant Menu Not Found</h1>
          <p className="text-sm text-neutral-500">
            No online menu matches <span className="font-mono font-semibold">{slug || 'this link'}</span>.
          </p>
          <Link
            href="/order/demo"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-neutral-900 text-white text-xs font-bold"
          >
            Open Sample Menu →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <OnlineOrderPage
      slug={preset.slug}
      brandTitle={preset.settings.restaurantName}
      logoUrl={preset.logoUrl}
      themeKey={preset.themeKey}
      phone={preset.settings.phone}
      address={preset.settings.address}
      tagline={preset.settings.tagline}
      currency={preset.settings.currency}
      deliveryFee={preset.settings.defaultDeliveryFee}
      categories={preset.categories}
      menuItems={preset.menuItems}
    />
  );
}
