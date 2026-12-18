import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const SUPABASE_URL =
  process.env.OUTREACH_SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  'https://uczyhuujjvcvoqiooocn.supabase.co';

const SUPABASE_KEY =
  process.env.OUTREACH_SUPABASE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_yTt_bJfL9IhUR2oXnVJ_NQ_a3jQokRl';

const PAK_MOBILE_REGEX = /^(\+92|92|0)?3[0-9]{9}$/;

function normalizePakPhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-().]/g, '');
  if (!PAK_MOBILE_REGEX.test(digits)) return null;
  if (digits.startsWith('+92')) return `0${digits.slice(3)}`;
  if (digits.startsWith('92')) return `0${digits.slice(2)}`;
  if (digits.startsWith('3')) return `0${digits}`;
  return digits;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = (searchParams.get('slug') || '').trim().toLowerCase();
    if (!slug) {
      return NextResponse.json({ error: 'Missing slug parameter' }, { status: 400 });
    }

    const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const url = `${SUPABASE_URL}/rest/v1/parchios_online_orders?restaurant_slug=eq.${encodeURIComponent(
      slug
    )}&status=eq.pending&created_at=gte.${encodeURIComponent(
      sinceIso
    )}&order=created_at.desc&limit=25`;

    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        apikey: SUPABASE_KEY,
        Accept: 'application/json',
      },
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      return NextResponse.json({ error: `Failed to fetch orders: ${detail}` }, { status: 500 });
    }

    const orders = await res.json();
    return NextResponse.json({ orders: Array.isArray(orders) ? orders : [] });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Internal error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Anti-spam honeypot check
    if (body.company_website && String(body.company_website).trim().length > 0) {
      return NextResponse.json({ error: 'Invalid submission.' }, { status: 400 });
    }

    const restaurantSlug = String(body.restaurant_slug || '').trim().toLowerCase();
    const customerName = String(body.customer_name || '').trim();
    const normalizedPhone = normalizePakPhone(String(body.customer_phone || ''));
    const customerAddress = String(body.customer_address || '').trim();
    const customerNotes = String(body.customer_notes || '').trim().slice(0, 200);
    const items = Array.isArray(body.items) ? body.items : [];
    const deliveryFee = Math.max(0, Number(body.delivery_fee || 0));

    if (!restaurantSlug || restaurantSlug.length < 2 || restaurantSlug.length > 64) {
      return NextResponse.json({ error: 'Invalid restaurant link.' }, { status: 400 });
    }
    if (customerName.length < 2 || customerName.length > 80) {
      return NextResponse.json({ error: 'Please enter your full name.' }, { status: 400 });
    }
    if (!normalizedPhone) {
      return NextResponse.json(
        { error: 'Enter a valid Pakistani mobile number (e.g. 0310-1234567).' },
        { status: 400 }
      );
    }
    if (customerAddress.length < 8 || customerAddress.length > 300) {
      return NextResponse.json(
        { error: 'Please enter a complete delivery address (house/street & area).' },
        { status: 400 }
      );
    }
    if (items.length === 0 || items.length > 50) {
      return NextResponse.json({ error: 'Your cart cannot be empty.' }, { status: 400 });
    }

    const cleanItems = items.map((it: any) => ({
      menuItemId: String(it.menuItemId || ''),
      name: String(it.name || '').slice(0, 120),
      price: Math.max(1, Number(it.price || 0)),
      quantity: Math.min(50, Math.max(1, Math.round(Number(it.quantity || 1)))),
      modifiers: Array.isArray(it.modifiers) ? it.modifiers : undefined,
    }));

    const subtotal = cleanItems.reduce((sum: number, it: any) => sum + it.price * it.quantity, 0);
    const total = subtotal + deliveryFee;

    // Server-side anti-spam rate limiting check by restaurant + phone
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const checkUrl = `${SUPABASE_URL}/rest/v1/parchios_online_orders?restaurant_slug=eq.${encodeURIComponent(
      restaurantSlug
    )}&customer_phone=eq.${encodeURIComponent(
      normalizedPhone
    )}&created_at=gte.${encodeURIComponent(oneDayAgo)}&select=id,status,created_at&order=created_at.desc&limit=10`;

    const checkRes = await fetch(checkUrl, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        apikey: SUPABASE_KEY,
        Accept: 'application/json',
      },
    });

    if (checkRes.ok) {
      const recent = (await checkRes.json()) as Array<{ status: string; created_at: string }>;
      if (recent.length > 0) {
        const newestAgeSec = (Date.now() - new Date(recent[0].created_at).getTime()) / 1000;
        if (newestAgeSec < 60) {
          return NextResponse.json(
            { error: 'Please wait 60 seconds before placing another order from this number.' },
            { status: 429 }
          );
        }
        const pendingCount = recent.filter((r) => r.status === 'pending').length;
        if (pendingCount >= 3) {
          return NextResponse.json(
            {
              error:
                'You already have 3 unconfirmed orders waiting. Please call the restaurant directly to confirm.',
            },
            { status: 429 }
          );
        }
      }
    }

    const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/parchios_online_orders`, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        apikey: SUPABASE_KEY,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify({
        restaurant_slug: restaurantSlug,
        customer_name: customerName,
        customer_phone: normalizedPhone,
        customer_address: customerAddress,
        customer_notes: customerNotes,
        items: cleanItems,
        subtotal,
        delivery_fee: deliveryFee,
        total,
        status: 'pending',
      }),
    });

    if (!insertRes.ok) {
      const detail = await insertRes.text().catch(() => '');
      return NextResponse.json({ error: `Could not place order: ${detail}` }, { status: 500 });
    }

    const createdRows = await insertRes.json();
    const created = Array.isArray(createdRows) ? createdRows[0] : createdRows;

    return NextResponse.json({ ok: true, order: created }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Internal error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const id = String(body.id || '').trim();
    const status = String(body.status || '').trim();

    if (!id || (status !== 'confirmed' && status !== 'rejected')) {
      return NextResponse.json({ error: 'Invalid order update payload.' }, { status: 400 });
    }

    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/parchios_online_orders?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        cache: 'no-store',
        headers: {
          apikey: SUPABASE_KEY,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify({ status }),
      }
    );

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      return NextResponse.json({ error: `Failed to update order: ${detail}` }, { status: 500 });
    }

    const rows = await res.json();
    return NextResponse.json({ ok: true, order: Array.isArray(rows) ? rows[0] : rows });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Internal error' }, { status: 500 });
  }
}
