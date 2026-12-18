'use client';

import React, { useState, useMemo } from 'react';
import type { DemoPreset } from '@/lib/presets';
import type { Category, MenuItem, ModifierOption } from '@/types';
import {
  Search,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Phone,
  MapPin,
  CheckCircle2,
  X,
  ShieldCheck,
  Clock,
  MessageCircle,
} from 'lucide-react';
import { sound } from '@/lib/sound';

interface CartEntry {
  key: string;
  menuItem: MenuItem;
  unitPrice: number;
  selectedModifiers: string[];
  quantity: number;
}

interface OnlineOrderPageProps {
  slug: string;
  brandTitle: string;
  logoUrl?: string;
  themeKey?: string;
  phone: string;
  address: string;
  tagline?: string;
  currency: string;
  deliveryFee: number;
  categories: Category[];
  menuItems: MenuItem[];
}

function getFoodImage(item: MenuItem): string {
  if (item.image) return item.image;
  const hay = `${item.name} ${item.categoryName}`.toLowerCase();
  if (hay.includes('deal') || hay.includes('offer') || hay.includes('combo') || hay.includes('platter')) {
    return '/food/deal.svg';
  }
  if (hay.includes('pizza') || hay.includes('crust')) return '/food/pizza.svg';
  if (hay.includes('burger') || hay.includes('sandwich')) return '/food/burger.svg';
  if (hay.includes('roll') || hay.includes('shawarma') || hay.includes('paratha')) return '/food/roll.svg';
  if (hay.includes('fries') || hay.includes('nugget') || hay.includes('wing') || hay.includes('broast') || hay.includes('strip') || hay.includes('ball')) {
    return '/food/fries.svg';
  }
  if (hay.includes('tikka') || hay.includes('boti') || hay.includes('kabab') || hay.includes('bar.b.q') || hay.includes('bbq')) {
    return '/food/bbq.svg';
  }
  if (hay.includes('karahi') || hay.includes('biryani') || hay.includes('handi')) return '/food/karahi.svg';
  if (hay.includes('rice') || hay.includes('chowmein') || hay.includes('chomian') || hay.includes('manchurian') || hay.includes('shashlik') || hay.includes('soup') || hay.includes('chinese')) {
    return '/food/chinese.svg';
  }
  if (hay.includes('naan') || hay.includes('roti') || hay.includes('chapati')) return '/food/naan.svg';
  if (hay.includes('shake') || hay.includes('soda') || hay.includes('drink') || hay.includes('water') || hay.includes('ice cream') || hay.includes('juice')) {
    return '/food/drink.svg';
  }
  return '/food/deal.svg';
}

export const OnlineOrderPage: React.FC<OnlineOrderPageProps> = ({
  slug,
  brandTitle,
  logoUrl,
  themeKey,
  phone,
  address,
  tagline,
  currency,
  deliveryFee,
  categories,
  menuItems,
}) => {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [modifierItem, setModifierItem] = useState<MenuItem | null>(null);
  const [selectedChoices, setSelectedChoices] = useState<Record<string, { name: string; price: number }>>({});
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  // Customer checkout fields + anti-spam honeypot
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState<number>(0);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems
      .filter((item) => {
        if (!item.isAvailable) return false;
        if (selectedCategoryId && item.categoryId !== selectedCategoryId) return false;
        if (q) {
          return (
            item.name.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q) ||
            String(item.itemNumber || '').includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => (a.itemNumber || 9999) - (b.itemNumber || 9999));
  }, [menuItems, selectedCategoryId, searchQuery]);

  const subtotal = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.unitPrice * entry.quantity, 0),
    [cart]
  );
  const totalCount = useMemo(() => cart.reduce((sum, entry) => sum + entry.quantity, 0), [cart]);
  const grandTotal = subtotal + (cart.length > 0 ? deliveryFee : 0);

  const openItemOrAdd = (item: MenuItem) => {
    sound.playTap();
    if (item.modifierGroups && item.modifierGroups.length > 0) {
      const defaults: Record<string, { name: string; price: number }> = {};
      for (const group of item.modifierGroups) {
        if (group.choices.length > 0) {
          defaults[group.id] = { name: group.choices[0].name, price: group.choices[0].price };
        }
      }
      setSelectedChoices(defaults);
      setModifierItem(item);
      return;
    }

    addToCart(item, item.price, []);
  };

  const addToCart = (item: MenuItem, unitPrice: number, modifiers: string[]) => {
    const key = `${item.id}::${modifiers.join('|')}`;
    setCart((prev) => {
      const existing = prev.find((e) => e.key === key);
      if (existing) {
        return prev.map((e) => (e.key === key ? { ...e, quantity: e.quantity + 1 } : e));
      }
      return [...prev, { key, menuItem: item, unitPrice, selectedModifiers: modifiers, quantity: 1 }];
    });
  };

  const updateQty = (key: string, delta: number) => {
    sound.playTap();
    setCart((prev) =>
      prev
        .map((e) => (e.key === key ? { ...e, quantity: e.quantity + delta } : e))
        .filter((e) => e.quantity > 0)
    );
  };

  const handleConfirmModifiers = () => {
    if (!modifierItem) return;
    const modList: string[] = [];
    let extra = 0;
    for (const grp of modifierItem.modifierGroups || []) {
      const picked = selectedChoices[grp.id];
      if (picked && picked.name !== 'No Extra Topping') {
        modList.push(picked.name);
        extra += picked.price;
      }
    }
    addToCart(modifierItem, modifierItem.price + extra, modList);
    setModifierItem(null);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (Date.now() < cooldownUntil) {
      const waitSec = Math.ceil((cooldownUntil - Date.now()) / 1000);
      setSubmitError(`Please wait ${waitSec}s before placing another order.`);
      return;
    }

    const cleanPhone = customerPhone.replace(/[\s\-().]/g, '');
    if (!/^(\+92|92|0)?3[0-9]{9}$/.test(cleanPhone)) {
      setSubmitError('Please enter a valid Pakistani mobile number (e.g. 0310-1234567).');
      return;
    }
    if (customerAddress.trim().length < 8) {
      setSubmitError('Please enter your complete house/street & area address.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        restaurant_slug: slug,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        customer_address: customerAddress.trim(),
        customer_notes: customerNotes.trim(),
        company_website: honeypot,
        delivery_fee: deliveryFee,
        items: cart.map((entry) => ({
          menuItemId: entry.menuItem.id,
          name:
            entry.selectedModifiers.length > 0
              ? `${entry.menuItem.name} (${entry.selectedModifiers.join(', ')})`
              : entry.menuItem.name,
          price: entry.unitPrice,
          quantity: entry.quantity,
        })),
      };

      const res = await fetch('/api/online-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || 'Could not place order. Please try again.');
        setIsSubmitting(false);
        return;
      }

      sound.playSuccess();
      setCooldownUntil(Date.now() + 60_000);
      setPlacedOrderId(data.order?.id || `ORD-${Date.now().toString().slice(-4)}`);

      // Broadcast instantaneously to any open POS tab on the same device
      try {
        const ch = new BroadcastChannel('parchios-online-orders');
        ch.postMessage({ type: 'NEW_ONLINE_ORDER', slug, order: data.order });
        ch.close();
      } catch {
        // ignore if unsupported
      }

      setCart([]);
      setIsCheckoutOpen(false);
    } catch {
      setSubmitError('Network error. Please check your internet connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const waDigits = phone.replace(/[^\d]/g, '').replace(/^0/, '92');

  return (
    <div
      data-client-theme={themeKey || undefined}
      className="min-h-screen bg-apple-bg text-apple-text pb-28"
    >
      {/* Restaurant Hero Header */}
      <header className="sticky top-0 z-30 bg-apple-card/95 backdrop-blur-md border-b border-apple-border shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {logoUrl && (
              <img
                src={logoUrl}
                alt={brandTitle}
                className="w-11 h-11 rounded-xl object-contain bg-black/5 p-0.5 border border-apple-border shrink-0"
              />
            )}
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight truncate">
                {brandTitle}
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-neutral-500">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span className="truncate max-w-[200px] sm:max-w-xs">{address}</span>
                </span>
                <a
                  href={`tel:${phone}`}
                  className="inline-flex items-center gap-1 font-semibold text-apple-blue hover:underline"
                >
                  <Phone className="w-3 h-3 shrink-0" />
                  <span>{phone}</span>
                </a>
              </div>
            </div>
          </div>

          <button
            onClick={() => {
              sound.playTap();
              setIsCheckoutOpen(true);
            }}
            disabled={cart.length === 0}
            className="relative px-3.5 py-2 rounded-xl bg-apple-blue hover:bg-apple-blue-hover text-white text-xs font-bold flex items-center gap-2 shadow-sm disabled:opacity-50 shrink-0"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Cart ({totalCount})</span>
            {grandTotal > 0 && (
              <span className="hidden sm:inline font-mono">
                • {currency} {grandTotal.toLocaleString()}
              </span>
            )}
          </button>
        </div>

        {/* Search + Category Pills */}
        <div className="max-w-5xl mx-auto px-4 pb-3 space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${brandTitle} menu (e.g. Zinger, Pizza, Karahi, Deal)...`}
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-apple-bg border border-apple-border text-sm focus:outline-none focus:ring-2 focus:ring-apple-blue/30"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
            <button
              onClick={() => {
                sound.playTap();
                setSelectedCategoryId(null);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-all ${
                selectedCategoryId === null
                  ? 'bg-apple-blue text-white border-apple-blue shadow-sm'
                  : 'bg-apple-card border-apple-border hover:border-apple-blue/50'
              }`}
            >
              All Menu ({menuItems.filter((m) => m.isAvailable).length})
            </button>
            {categories.map((cat) => {
              const active = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => {
                    sound.playTap();
                    setSelectedCategoryId(cat.id);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-all ${
                    active
                      ? 'bg-apple-blue text-white border-apple-blue shadow-sm'
                      : 'bg-apple-card border-apple-border hover:border-apple-blue/50'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Order Confirmation Banner */}
      {placedOrderId && (
        <div className="max-w-5xl mx-auto px-4 pt-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-emerald-950">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-extrabold">
                  Order Sent to {brandTitle}!
                </h2>
                <p className="text-xs text-emerald-800 mt-0.5">
                  Ref <span className="font-mono font-bold">#{placedOrderId.slice(0, 8)}</span>. The kitchen counter has received your order and will confirm shortly via call or WhatsApp.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {waDigits && (
                <a
                  href={`https://wa.me/${waDigits}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp Us</span>
                </a>
              )}
              <button
                onClick={() => setPlacedOrderId(null)}
                className="p-1.5 rounded-lg hover:bg-emerald-200/60"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Visual Menu Grid */}
      <main className="max-w-5xl mx-auto px-4 pt-5">
        {tagline && (
          <p className="text-xs font-semibold text-neutral-500 mb-3">
            {tagline} • Tap any dish to add to your delivery bag
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredItems.map((item) => {
            const imgSrc = getFoodImage(item);
            const inCartQty = cart
              .filter((e) => e.menuItem.id === item.id)
              .reduce((s, e) => s + e.quantity, 0);

            return (
              <div
                key={item.id}
                onClick={() => openItemOrAdd(item)}
                className="group bg-apple-card rounded-2xl border border-apple-border shadow-sm hover:shadow-md transition-all cursor-pointer overflow-hidden flex flex-col justify-between active:scale-[0.99]"
              >
                <div>
                  <div className="relative h-32 w-full bg-black/[0.03] overflow-hidden">
                    <img
                      src={imgSrc}
                      alt={item.name}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    {item.itemNumber && (
                      <span className="absolute top-2.5 left-2.5 font-mono text-[10px] font-black px-2 py-0.5 rounded-md bg-black/75 text-white">
                        #{item.itemNumber}
                      </span>
                    )}
                    {inCartQty > 0 && (
                      <span className="absolute top-2.5 right-2.5 text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-apple-blue text-white shadow-sm">
                        {inCartQty} in bag
                      </span>
                    )}
                  </div>
                  <div className="p-3.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                      {item.categoryName}
                    </div>
                    <h3 className="text-sm font-extrabold leading-snug mt-0.5">
                      {item.name}
                    </h3>
                    <p className="text-xs text-neutral-500 mt-1 line-clamp-2">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="px-3.5 pb-3.5 pt-1 flex items-center justify-between">
                  <div>
                    <span className="text-sm font-extrabold font-mono text-apple-blue">
                      {currency} {item.price.toLocaleString()}
                    </span>
                    {item.modifierGroups && item.modifierGroups.length > 0 && (
                      <span className="text-[10px] text-neutral-500 ml-1">+ options</span>
                    )}
                  </div>
                  <span className="px-3 py-1.5 rounded-xl bg-apple-blue text-white text-xs font-bold inline-flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </main>

      {/* Sticky Bottom Cart Bar */}
      {cart.length > 0 && (
        <div className="fixed bottom-4 left-0 right-0 z-30 px-4">
          <div className="max-w-xl mx-auto">
            <button
              onClick={() => {
                sound.playTap();
                setIsCheckoutOpen(true);
              }}
              className="w-full py-3.5 px-5 rounded-2xl bg-apple-blue hover:bg-apple-blue-hover text-white shadow-xl flex items-center justify-between font-bold text-sm transition-all active:scale-[0.99]"
            >
              <span className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4" />
                <span>View Order ({totalCount} items)</span>
              </span>
              <span className="font-mono">
                {currency} {grandTotal.toLocaleString()} →
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Modifier Modal */}
      {modifierItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-apple-card rounded-3xl max-w-md w-full p-5 border border-apple-border shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold">{modifierItem.name}</h3>
                <p className="text-xs text-neutral-500">{modifierItem.description}</p>
              </div>
              <button
                onClick={() => setModifierItem(null)}
                className="p-1.5 rounded-full hover:bg-black/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
              {(modifierItem.modifierGroups || []).map((grp: ModifierOption) => (
                <div key={grp.id} className="space-y-1.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                    {grp.name}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {grp.choices.map((ch) => {
                      const active = selectedChoices[grp.id]?.name === ch.name;
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() =>
                            setSelectedChoices((prev) => ({
                              ...prev,
                              [grp.id]: { name: ch.name, price: ch.price },
                            }))
                          }
                          className={`px-3 py-2 rounded-xl border text-left text-xs font-semibold flex items-center justify-between transition-all ${
                            active
                              ? 'border-apple-blue bg-apple-blue/10 text-apple-blue'
                              : 'border-apple-border hover:bg-black/[0.03]'
                          }`}
                        >
                          <span>{ch.name}</span>
                          <span className="font-mono">
                            {currency} {(modifierItem.price + ch.price).toLocaleString()}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={handleConfirmModifiers}
              className="w-full py-3 rounded-xl bg-apple-blue hover:bg-apple-blue-hover text-white text-sm font-bold"
            >
              Add to Bag
            </button>
          </div>
        </div>
      )}

      {/* Checkout & Anti-Spam Verification Drawer/Modal */}
      {isCheckoutOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-apple-card rounded-t-3xl sm:rounded-3xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-5 border border-apple-border shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Confirm Delivery Order</h2>
              <button
                onClick={() => setIsCheckoutOpen(false)}
                className="p-1.5 rounded-full hover:bg-black/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Cart Items List */}
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {cart.map((entry) => (
                <div
                  key={entry.key}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-apple-bg border border-apple-border text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate">{entry.menuItem.name}</div>
                    {entry.selectedModifiers.length > 0 && (
                      <div className="text-[11px] text-neutral-500">
                        {entry.selectedModifiers.join(', ')}
                      </div>
                    )}
                    <div className="font-mono font-semibold text-apple-blue mt-0.5">
                      {currency} {(entry.unitPrice * entry.quantity).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateQty(entry.key, -1)}
                      className="w-7 h-7 rounded-lg bg-apple-card border border-apple-border flex items-center justify-center"
                    >
                      {entry.quantity === 1 ? <Trash2 className="w-3.5 h-3.5 text-red-500" /> : <Minus className="w-3.5 h-3.5" />}
                    </button>
                    <span className="w-5 text-center font-bold">{entry.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(entry.key, 1)}
                      className="w-7 h-7 rounded-lg bg-apple-card border border-apple-border flex items-center justify-center"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="p-3 rounded-xl bg-apple-bg border border-apple-border space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-neutral-500">Subtotal</span>
                <span className="font-mono font-semibold">{currency} {subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Delivery Fee</span>
                <span className="font-mono font-semibold">
                  {deliveryFee === 0 ? 'FREE' : `${currency} ${deliveryFee.toLocaleString()}`}
                </span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-apple-border text-sm font-extrabold">
                <span>Total (Cash on Delivery)</span>
                <span className="font-mono text-apple-blue">{currency} {grandTotal.toLocaleString()}</span>
              </div>
            </div>

            {/* Verified Customer Form */}
            <form onSubmit={handlePlaceOrder} className="space-y-3">
              {/* Hidden honeypot field */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                className="hidden"
                aria-hidden="true"
              />

              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Verified number & complete address required to prevent spam orders.</span>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Ali Raza"
                  className="w-full px-3 py-2 rounded-xl bg-apple-bg border border-apple-border text-sm focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Mobile Number * (03XX-XXXXXXX)</label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="0310-1234567"
                  className="w-full px-3 py-2 rounded-xl bg-apple-bg border border-apple-border text-sm font-mono focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Complete Delivery Address *</label>
                <textarea
                  required
                  minLength={8}
                  rows={2}
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="House #, Street #, Mohallah / Bazar & Nearest Landmark"
                  className="w-full px-3 py-2 rounded-xl bg-apple-bg border border-apple-border text-sm focus:outline-none resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Order Notes (Optional)</label>
                <input
                  type="text"
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="Extra spicy, call on gate, etc."
                  className="w-full px-3 py-2 rounded-xl bg-apple-bg border border-apple-border text-sm focus:outline-none"
                />
              </div>

              {submitError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                  {submitError}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || cart.length === 0}
                className="w-full py-3.5 rounded-xl bg-apple-blue hover:bg-apple-blue-hover text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Clock className="w-4 h-4 animate-spin" />
                    <span>Sending to Kitchen...</span>
                  </>
                ) : (
                  <span>Place Order • {currency} {grandTotal.toLocaleString()}</span>
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
