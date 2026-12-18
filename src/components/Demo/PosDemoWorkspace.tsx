'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Link from 'next/link';
import { Bell, Phone, MapPin, CheckCircle2, X, RefreshCw, ExternalLink } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db as defaultDb, getDemoDatabase, seedInitialData } from '@/lib/db';
import { HFC_MENU_ITEMS } from '@/lib/initialCatalog';
import type { DemoPreset } from '@/lib/presets';
import { syncManager } from '@/lib/sync';
import { sound } from '@/lib/sound';
import type {
  MenuItem,
  Category,
  OrderItem,
  OrderType,
  PaymentMethod,
  PaymentStatus,
  CustomerInfo,
  Order,
  Table,
  Employee,
  OrderStatus,
  RestaurantSettings,
  StockItem,
} from '@/types';

import { AppleSidebar, type NavTab } from '@/components/Navigation/AppleSidebar';
import { TopStatusBar } from '@/components/Navigation/TopStatusBar';
import { CategoryPills } from '@/components/POS/CategoryPills';
import { MenuGrid } from '@/components/POS/MenuGrid';
import { CartDrawer } from '@/components/POS/CartDrawer';
import { ItemModifierModal } from '@/components/POS/ItemModifierModal';
import { LiveOrdersList } from '@/components/POS/LiveOrdersList';
import { TableGrid } from '@/components/Tables/TableGrid';
import { DeliveryManager } from '@/components/Delivery/DeliveryManager';
import { StockManager } from '@/components/Inventory/StockManager';
import { EmployeeManager } from '@/components/Employees/EmployeeManager';
import { SalesAnalytics } from '@/components/Reports/SalesAnalytics';
import { RestaurantSettingsModal } from '@/components/Settings/RestaurantSettingsModal';
import { PinQuickSwitchModal } from '@/components/Auth/PinQuickSwitchModal';
import { ThermalReceiptModal } from '@/components/Receipt/ThermalReceiptModal';
import { InstallModal } from '@/components/Install/InstallModal';
import { CatalogManager } from '@/components/Catalog/CatalogManager';
import { QuickItemKeyer } from '@/components/POS/QuickItemKeyer';

interface PosDemoWorkspaceProps {
  preset?: DemoPreset | null;
}

interface OnlineOrderRecord {
  id: string;
  restaurant_slug: string;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  customer_notes?: string;
  items: Array<{ menuItemId?: string; name: string; price: number; quantity: number }>;
  subtotal: number;
  delivery_fee: number;
  total: number;
  status: 'pending' | 'confirmed' | 'rejected';
  created_at: string;
}

export const PosDemoWorkspace: React.FC<PosDemoWorkspaceProps> = ({ preset = null }) => {
  const activeDb = useMemo(
    () => (preset ? getDemoDatabase(preset.dbName) : defaultDb),
    [preset]
  );

  // Navigation & View state
  const [currentTab, setCurrentTab] = useState<NavTab>('pos');
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [isMobileCartOpen, setIsMobileCartOpen] = useState<boolean>(false);

  // Cart & POS Order state
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [orderType, setOrderType] = useState<OrderType>('dine_in');
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo>({
    name: '',
    phone: '',
    address: '',
    landmark: '',
  });
  const [deliveryCharge, setDeliveryCharge] = useState<number>(
    preset?.settings.defaultDeliveryFee ?? 150
  );
  const [discountPercentage, setDiscountPercentage] = useState<number>(0);

  // Modals state
  const [modifierModalItem, setModifierModalItem] = useState<MenuItem | null>(null);
  const [activeReceiptOrder, setActiveReceiptOrder] = useState<Order | null>(null);
  const [isPinSwitchOpen, setIsPinSwitchOpen] = useState<boolean>(false);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState<boolean>(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [currentStaff, setCurrentStaff] = useState<Employee | null>(null);
  const [focusedOrderId, setFocusedOrderId] = useState<string | null>(null);

  // Incoming Online Orders state
  const orderSlug = preset?.slug || 'parchios-demo';
  const orderLinkPath = preset ? `/order/${preset.slug}` : '/order/demo';
  const [onlineOrders, setOnlineOrders] = useState<OnlineOrderRecord[]>([]);
  const [isOnlineOrdersOpen, setIsOnlineOrdersOpen] = useState<boolean>(false);
  const [isFetchingOnline, setIsFetchingOnline] = useState<boolean>(false);
  const seenOnlineIdsRef = useRef<Set<string>>(new Set());
  const initialOnlineLoadedRef = useRef<boolean>(false);

  // Initialize Dexie Seed Data, Sync Context & PWA Install Listener on mount
  useEffect(() => {
    let isMounted = true;
    const init = async () => {
      await syncManager.configureContext({
        db: activeDb,
        sandboxOnly: Boolean(preset?.sandboxOnly),
      });
      if (isMounted) {
        await seedInitialData(activeDb, preset);
      }
    };
    init();

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => {
      isMounted = false;
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, [activeDb, preset]);

  // Fetch pending online orders on mount, window focus, and BroadcastChannel events
  const fetchOnlineOrders = useCallback(async (ringIfNew = true) => {
    setIsFetchingOnline(true);
    try {
      const res = await fetch(`/api/online-orders?slug=${encodeURIComponent(orderSlug)}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      const list: OnlineOrderRecord[] = Array.isArray(data.orders) ? data.orders : [];
      setOnlineOrders(list);

      let hasUnseen = false;
      for (const ord of list) {
        if (!seenOnlineIdsRef.current.has(ord.id)) {
          if (initialOnlineLoadedRef.current) hasUnseen = true;
          seenOnlineIdsRef.current.add(ord.id);
        }
      }
      initialOnlineLoadedRef.current = true;

      if (hasUnseen && ringIfNew) {
        if (soundEnabled) sound.playBell();
        setIsOnlineOrdersOpen(true);
      }
    } catch {
      // ignore offline fetch failures
    } finally {
      setIsFetchingOnline(false);
    }
  }, [orderSlug, soundEnabled]);

  useEffect(() => {
    fetchOnlineOrders(false);

    const handleFocus = () => {
      fetchOnlineOrders(true);
    };
    window.addEventListener('focus', handleFocus);

    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('parchios-online-orders');
      channel.onmessage = (event) => {
        if (event.data?.type === 'NEW_ONLINE_ORDER' && event.data?.slug === orderSlug) {
          if (soundEnabled) sound.playBell();
          fetchOnlineOrders(false);
          setIsOnlineOrdersOpen(true);
        }
      };
    } catch {
      // BroadcastChannel unsupported
    }

    return () => {
      window.removeEventListener('focus', handleFocus);
      if (channel) channel.close();
    };
  }, [fetchOnlineOrders, orderSlug, soundEnabled]);

  // Sync Dark Mode class with <html>
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // Reactive Dexie Live Queries (0ms latency local IndexedDB)
  const menuItems = useLiveQuery(() => activeDb.menuItems.toArray(), [activeDb]) || [];
  const categories = useLiveQuery(() => activeDb.categories.orderBy('order').toArray(), [activeDb]) || [];
  const tables = useLiveQuery(() => activeDb.diningTables.toArray(), [activeDb]) || [];
  const stockItems = useLiveQuery(() => activeDb.stock.toArray(), [activeDb]) || [];
  const employees = useLiveQuery(() => activeDb.employees.toArray(), [activeDb]) || [];
  const orders = useLiveQuery(() => activeDb.orders.reverse().toArray(), [activeDb]) || [];
  const currentShift = useLiveQuery(() => activeDb.shifts.get('shift-current'), [activeDb]) || null;
  const dbSettings = useLiveQuery(() => activeDb.settings.get('default'), [activeDb]);

  // Default fallback settings
  const settings: RestaurantSettings = dbSettings || preset?.settings || {
    id: 'default',
    restaurantName: 'HFC (Hot & Fast Chicken)',
    tagline: 'Freshly Fried, Crispy & Delicious',
    address: 'Main Commercial Avenue, Block 4',
    phone: '+92 300 1234567',
    currency: 'Rs.',
    taxRate: 0,
    defaultDeliveryFee: 150,
    receiptHeader: '*** THANK YOU FOR DINING WITH HFC ***',
    receiptFooter: 'For Home Delivery Call: +92 300 1234567\nOrder Online: hfc-orders.vercel.app',
    soundEnabled: true,
    autoPrintReceipt: true,
  };

  // Set default cashier if none active
  useEffect(() => {
    if (!currentStaff && employees.length > 0) {
      const cashier = employees.find(e => e.role === 'cashier') || employees[0];
      setCurrentStaff(cashier);
    }
  }, [employees, currentStaff]);

  // Create quick stock map for fast lookup
  const stockMap = useMemo(() => {
    const map: Record<string, StockItem> = {};
    stockItems.forEach(item => {
      map[item.id] = item;
    });
    return map;
  }, [stockItems]);

  const seedMenuItems = preset ? preset.menuItems : HFC_MENU_ITEMS;

  // Ensure every item has its itemNumber from catalog and preserve numeric order (e.g. DEAL-1, DEAL-2..DEAL-10)
  const enrichedMenuItems = useMemo(() => {
    const catalogMap = new Map<string, number>();
    seedMenuItems.forEach(i => {
      if (i.itemNumber) catalogMap.set(i.id, i.itemNumber);
    });

    let nextNum = seedMenuItems.length + 1;
    const mapped = menuItems.map(item => {
      if (item.itemNumber) return item;
      if (catalogMap.has(item.id)) {
        return { ...item, itemNumber: catalogMap.get(item.id) };
      }
      return { ...item, itemNumber: nextNum++ };
    });

    return mapped.sort((a, b) => {
      const numDiff = (a.itemNumber ?? 999999) - (b.itemNumber ?? 999999);
      if (numDiff !== 0) return numDiff;
      return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
    });
  }, [menuItems, seedMenuItems]);

  // Filter menu items by search and category
  const filteredMenuItems = useMemo(() => {
    return enrichedMenuItems.filter(item => {
      const matchesCategory = selectedCategoryId ? item.categoryId === selectedCategoryId : true;
      const cleanSearch = searchQuery.trim().replace(/^#+/, '');
      const matchesSearch = cleanSearch
        ? item.name.toLowerCase().includes(cleanSearch.toLowerCase()) ||
          item.description.toLowerCase().includes(cleanSearch.toLowerCase()) ||
          (item.itemNumber && String(item.itemNumber) === cleanSearch) ||
          (item.itemNumber && String(item.itemNumber).startsWith(cleanSearch))
        : true;
      return matchesCategory && matchesSearch;
    });
  }, [enrichedMenuItems, selectedCategoryId, searchQuery]);

  // Badge Counts
  const activeOrders = useMemo(() => {
    return orders.filter(o => o.status !== 'delivered' && o.status !== 'cancelled');
  }, [orders]);

  const activeDeliveryCount = useMemo(() => {
    return orders.filter(o => o.type === 'delivery' && o.status !== 'delivered' && o.status !== 'cancelled').length;
  }, [orders]);

  const lowStockCount = useMemo(() => {
    return stockItems.filter(s => s.currentStock <= s.minThreshold).length;
  }, [stockItems]);

  const riders = useMemo(() => {
    return employees.filter(e => e.role === 'rider');
  }, [employees]);

  const cartItemCount = useMemo(() => {
    return cart.reduce((total, i) => total + i.quantity, 0);
  }, [cart]);

  // --- Handlers ---
  const handleTriggerInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        setDeferredPrompt(null);
        setIsInstallModalOpen(false);
      }
    }
  };

  const handleItemClick = (item: MenuItem, initialQty: number = 1) => {
    if (item.modifierGroups && item.modifierGroups.length > 0) {
      setModifierModalItem(item);
    } else {
      handleAddToCart(item, initialQty, [], '');
    }
  };

  const handleAddToCart = (
    item: MenuItem,
    quantity: number,
    selectedModifiers: { groupName: string; choiceName: string; price: number }[],
    notes: string
  ) => {
    const extraPrice = selectedModifiers.reduce((sum, m) => sum + m.price, 0);
    const effectivePrice = item.price + extraPrice;

    setCart(prev => {
      const existingIdx = prev.findIndex(ci =>
        ci.menuItemId === item.id &&
        JSON.stringify(ci.selectedModifiers) === JSON.stringify(selectedModifiers) &&
        ci.notes === notes
      );

      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx].quantity += quantity;
        return next;
      } else {
        const newCartItem: OrderItem = {
          id: crypto.randomUUID(),
          menuItemId: item.id,
          name: item.name,
          price: effectivePrice,
          quantity,
          selectedModifiers,
          notes,
        };
        return [...prev, newCartItem];
      }
    });
  };

  const handleUpdateQuantity = (index: number, delta: number) => {
    setCart(prev => {
      const next = [...prev];
      const updatedQty = next[index].quantity + delta;
      if (updatedQty <= 0) {
        return next.filter((_, i) => i !== index);
      } else {
        next[index].quantity = updatedQty;
        return next;
      }
    });
  };

  const handleRemoveCartItem = (index: number) => {
    setCart(prev => prev.filter((_, i) => i !== index));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const handleNewOrder = () => {
    setCart([]);
    setSelectedTable(null);
    setCustomerInfo({ name: '', phone: '', address: '', landmark: '' });
    setDiscountPercentage(0);
    setCurrentTab('pos');
  };

  // --- Complete Order & Commit to Local DB + Sync Queue ---
  const handleCompleteOrder = async (
    paymentMethod: PaymentMethod,
    paymentStatus: PaymentStatus = 'paid'
  ) => {
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const discountAmount = Math.round((subtotal * discountPercentage) / 100);
    const taxableAmount = Math.max(0, subtotal - discountAmount);
    const taxAmount = Math.round((taxableAmount * settings.taxRate) / 100);
    const effectiveDelivery = orderType === 'delivery' ? deliveryCharge : 0;
    const grandTotal = taxableAmount + taxAmount + effectiveDelivery;

    const allOrders = await activeDb.orders.toArray();

    // Check if Dine-In selected table already has an active unpaid seated order -> append Round 2
    const existingSeatedOrder =
      orderType === 'dine_in' && selectedTable
        ? allOrders.find(
            o =>
              o.type === 'dine_in' &&
              o.tableNumber === selectedTable &&
              o.status !== 'delivered' &&
              o.status !== 'cancelled'
          )
        : undefined;

    if (existingSeatedOrder) {
      const mergedItems = [...(existingSeatedOrder.items || [])];
      for (const cartItem of cart) {
        const matchIdx = mergedItems.findIndex(
          mi =>
            mi.menuItemId === cartItem.menuItemId &&
            JSON.stringify(mi.selectedModifiers) === JSON.stringify(cartItem.selectedModifiers) &&
            (mi.notes || '') === (cartItem.notes || '')
        );
        if (matchIdx >= 0) {
          mergedItems[matchIdx] = {
            ...mergedItems[matchIdx],
            quantity: mergedItems[matchIdx].quantity + cartItem.quantity,
          };
        } else {
          mergedItems.push({ ...cartItem });
        }
      }

      const mergedSubtotal = mergedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
      const mergedDiscount = Math.max(existingSeatedOrder.discount || 0, discountAmount);
      const mergedTaxable = Math.max(0, mergedSubtotal - mergedDiscount);
      const mergedTax = Math.round((mergedTaxable * settings.taxRate) / 100);
      const mergedTotal = mergedTaxable + mergedTax + (existingSeatedOrder.deliveryCharge || 0);

      const updatedOrder: Order = {
        ...existingSeatedOrder,
        items: mergedItems,
        subtotal: mergedSubtotal,
        discount: mergedDiscount,
        tax: mergedTax,
        total: mergedTotal,
        status: existingSeatedOrder.status === 'served' ? 'preparing' : existingSeatedOrder.status,
        updatedAt: new Date().toISOString(),
      };

      await activeDb.orders.put(updatedOrder);
      await syncManager.queueMutation('orders', 'UPDATE', updatedOrder);

      for (const item of cart) {
        const menuItem = menuItems.find(m => m.id === item.menuItemId);
        if (menuItem?.stockItemId) {
          const stockRecord = stockMap[menuItem.stockItemId];
          if (stockRecord) {
            const newStock = Math.max(0, stockRecord.currentStock - item.quantity);
            await activeDb.stock.update(stockRecord.id, { currentStock: newStock });
            await syncManager.queueMutation('stock', 'UPDATE', { id: stockRecord.id, currentStock: newStock });
          }
        }
      }

      sound.playSuccess();
      setCart([]);
      setSelectedTable(null);
      setDiscountPercentage(0);
      return;
    }

    const tokenPrefix = preset?.tokenPrefix || 'HFC';
    const maxTokenNum = allOrders.reduce((max, o) => {
      const match = o.token?.match(/\d+/);
      const val = match ? parseInt(match[0], 10) : 0;
      return val > max ? val : max;
    }, 100);
    const token = `${tokenPrefix}-${maxTokenNum + 1}`;

    const newOrder: Order = {
      id: crypto.randomUUID(),
      token,
      type: orderType,
      status: 'pending',
      items: [...cart],
      subtotal,
      tax: taxAmount,
      deliveryCharge: effectiveDelivery,
      discount: discountAmount,
      total: grandTotal,
      paymentStatus,
      paymentMethod,
      tableNumber: orderType === 'dine_in' ? selectedTable || undefined : undefined,
      customer: orderType === 'delivery' ? { ...customerInfo } : undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      serverName: currentStaff?.name || 'Counter',
    };

    await activeDb.orders.put(newOrder);

    if (orderType === 'dine_in' && selectedTable) {
      const tbl = tables.find(t => t.number === selectedTable);
      if (tbl) {
        const updatedTable: Table = {
          ...tbl,
          status: 'occupied',
          currentOrderId: newOrder.id,
        };
        await activeDb.diningTables.update(tbl.id, updatedTable);
        await syncManager.queueMutation('tables', 'UPDATE', updatedTable);
      }
    }

    for (const item of cart) {
      const menuItem = menuItems.find(m => m.id === item.menuItemId);
      if (menuItem?.stockItemId) {
        const stockRecord = stockMap[menuItem.stockItemId];
        if (stockRecord) {
          const newStock = Math.max(0, stockRecord.currentStock - item.quantity);
          await activeDb.stock.update(stockRecord.id, { currentStock: newStock });
          await syncManager.queueMutation('stock', 'UPDATE', { id: stockRecord.id, currentStock: newStock });
        }
      }
    }

    await syncManager.queueMutation('orders', 'CREATE', newOrder);

    if (paymentStatus === 'paid') {
      setActiveReceiptOrder(newOrder);
    } else if (orderType === 'dine_in') {
      sound.playSuccess();
    } else {
      setActiveReceiptOrder(newOrder);
    }

    setCart([]);
    setSelectedTable(null);
    setCustomerInfo({ name: '', phone: '', address: '', landmark: '' });
  };

  // --- Confirm or Reject Incoming Online Order ---
  const handleConfirmOnlineOrder = async (rec: OnlineOrderRecord) => {
    try {
      const allOrders = await activeDb.orders.toArray();
      const prefix = preset?.tokenPrefix || 'ON';
      const nextNum = allOrders.length + 101;
      const newOrder: Order = {
        id: `online-${rec.id}`,
        token: `${prefix}-W${nextNum}`,
        type: 'delivery',
        status: 'preparing',
        paymentStatus: 'pending',
        paymentMethod: 'cash',
        customer: {
          name: rec.customer_name,
          phone: rec.customer_phone,
          address: rec.customer_address,
          landmark: rec.customer_notes || '',
        },
        items: rec.items.map((it, idx) => ({
          id: `oi-web-${idx}-${Date.now()}`,
          menuItemId: it.menuItemId || `web-${idx}`,
          name: it.name,
          price: it.price,
          quantity: it.quantity,
        })),
        subtotal: rec.subtotal,
        tax: 0,
        discount: 0,
        deliveryCharge: rec.delivery_fee,
        total: rec.total,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        serverName: 'Online Order Link',
      };

      await activeDb.orders.put(newOrder);
      await syncManager.queueMutation('orders', 'CREATE', newOrder);

      await fetch('/api/online-orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: rec.id, status: 'confirmed' }),
      });

      setOnlineOrders((prev) => prev.filter((o) => o.id !== rec.id));
      if (soundEnabled) sound.playSuccess();
      setFocusedOrderId(newOrder.id);
      setCurrentTab('orders');
      setIsOnlineOrdersOpen(false);
    } catch {
      alert('Could not confirm online order. Please try again.');
    }
  };

  const handleRejectOnlineOrder = async (rec: OnlineOrderRecord) => {
    try {
      await fetch('/api/online-orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: rec.id, status: 'rejected' }),
      });
      setOnlineOrders((prev) => prev.filter((o) => o.id !== rec.id));
      if (soundEnabled) sound.playTap();
    } catch {
      // ignore
    }
  };

  // --- Settle Bill (Dine-In counter checkout) ---
  const handleSettleBill = async (
    orderId: string,
    tableId: string,
    paymentMethod: PaymentMethod = 'cash'
  ) => {
    const order = await activeDb.orders.get(orderId);
    if (!order) return;

    const updatedOrder: Order = {
      ...order,
      paymentStatus: 'paid',
      paymentMethod,
      status: 'delivered',
      updatedAt: new Date().toISOString(),
    };

    await activeDb.orders.put(updatedOrder);
    await syncManager.queueMutation('orders', 'UPDATE', updatedOrder);

    const targetTable = tableId
      ? await activeDb.diningTables.get(tableId)
      : (order.tableNumber ? tables.find(t => t.number === order.tableNumber) : null);

    if (targetTable) {
      const updatedTable: Table = {
        ...targetTable,
        status: 'available',
        currentOrderId: undefined,
      };
      await activeDb.diningTables.update(targetTable.id, updatedTable);
      await syncManager.queueMutation('tables', 'UPDATE', updatedTable);
    }

    setActiveReceiptOrder(updatedOrder);
  };

  // --- Edit Existing Order (before payment settlement) ---
  const handleEditOrder = async (updatedOrder: Order, previousTableNumber?: string) => {
    await activeDb.orders.put(updatedOrder);

    if (previousTableNumber !== updatedOrder.tableNumber) {
      if (previousTableNumber) {
        const oldTbl = tables.find(t => t.number === previousTableNumber);
        if (oldTbl && oldTbl.currentOrderId === updatedOrder.id) {
          const updatedOld: Table = {
            ...oldTbl,
            status: 'available',
            currentOrderId: undefined,
          };
          await activeDb.diningTables.update(oldTbl.id, updatedOld);
          await syncManager.queueMutation('tables', 'UPDATE', updatedOld);
        }
      }
      if (updatedOrder.tableNumber && updatedOrder.type === 'dine_in') {
        const newTbl = tables.find(t => t.number === updatedOrder.tableNumber);
        if (newTbl) {
          const updatedNew: Table = {
            ...newTbl,
            status: 'occupied',
            currentOrderId: updatedOrder.id,
          };
          await activeDb.diningTables.update(newTbl.id, updatedNew);
          await syncManager.queueMutation('tables', 'UPDATE', updatedNew);
        }
      }
    }

    await syncManager.queueMutation('orders', 'UPDATE', updatedOrder);
  };

  // --- Table Layout Management Handlers ---
  const handleAddTable = async (tableData: Omit<Table, 'id'>) => {
    const newTable: Table = {
      ...tableData,
      id: `tbl-${crypto.randomUUID().slice(0, 8)}`,
    };
    await activeDb.diningTables.put(newTable);
    await syncManager.queueMutation('tables', 'CREATE', newTable);
  };

  const handleUpdateTableDetails = async (table: Table) => {
    await activeDb.diningTables.put(table);
    await syncManager.queueMutation('tables', 'UPDATE', table);
  };

  const handleDeleteTable = async (tableId: string) => {
    await activeDb.diningTables.delete(tableId);
    await syncManager.queueMutation('tables', 'DELETE', { id: tableId });
  };

  // --- Order Status Lifecycle Transitions ---
  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    const order = await activeDb.orders.get(orderId);
    const updates: Partial<Order> = {
      status,
      updatedAt: new Date().toISOString(),
    };

    if (status === 'delivered') {
      updates.paymentStatus = 'paid';
    }

    await activeDb.orders.update(orderId, updates);
    const fullOrder = order ? { ...order, ...updates } : { id: orderId, ...updates };
    await syncManager.queueMutation('orders', 'UPDATE', fullOrder);

    if (status === 'delivered' || status === 'cancelled') {
      const tableNum = order?.tableNumber;
      if (tableNum) {
        const tbl = tables.find(t => t.number === tableNum);
        if (tbl) {
          const updatedTbl: Table = { ...tbl, status: 'available', currentOrderId: undefined };
          await activeDb.diningTables.update(tbl.id, updatedTbl);
          await syncManager.queueMutation('tables', 'UPDATE', updatedTbl);
        }
      }
    }
  };

  const handleUpdateTableStatus = async (tableId: string, status: Table['status']) => {
    const existing = tables.find(t => t.id === tableId);
    if (existing) {
      const updatedTable: Table = { ...existing, status };
      await activeDb.diningTables.update(tableId, updatedTable);
      await syncManager.queueMutation('tables', 'UPDATE', updatedTable);
    } else {
      await activeDb.diningTables.update(tableId, { status });
      await syncManager.queueMutation('tables', 'UPDATE', { id: tableId, status });
    }
  };

  const handleAssignRider = async (orderId: string, riderId: string, riderName: string) => {
    sound.playTap();
    const existingOrder = orders.find(o => o.id === orderId);
    const updates = {
      assignedRiderId: riderId,
      assignedRiderName: riderName,
      status: 'out_for_delivery' as const,
      updatedAt: new Date().toISOString(),
    };
    await activeDb.orders.update(orderId, updates);
    const fullUpdated = existingOrder ? { ...existingOrder, ...updates } : { id: orderId, ...updates };
    await syncManager.queueMutation('orders', 'UPDATE', fullUpdated);
  };

  const handleUpdateStock = async (id: string, newStock: number) => {
    await activeDb.stock.update(id, { currentStock: newStock, lastRestocked: new Date().toISOString() });
    await syncManager.queueMutation('stock', 'UPDATE', { id, currentStock: newStock });
  };

  const handleAddStockItem = async (item: Omit<StockItem, 'id' | 'lastRestocked'>) => {
    const newItem: StockItem = {
      ...item,
      id: `stk-${Date.now()}`,
      lastRestocked: new Date().toISOString(),
    };
    await activeDb.stock.put(newItem);
    await syncManager.queueMutation('stock', 'CREATE', newItem);
  };

  const handleAddEmployee = async (emp: Omit<Employee, 'id'>) => {
    const newEmp: Employee = {
      ...emp,
      id: `emp-${Date.now()}`,
    };
    await activeDb.employees.put(newEmp);
    await syncManager.queueMutation('employees', 'CREATE', newEmp);
  };

  const handleClockIn = async (employeeId: string, employeeName: string, role: Employee['role'], openingCash: number) => {
    const shift = {
      id: 'shift-current',
      employeeId,
      employeeName,
      role,
      clockIn: new Date().toISOString(),
      openingCash,
      expectedCash: openingCash,
      notes: `${employeeName} active on shift`,
    };
    await activeDb.shifts.put(shift);
    const emp = employees.find(e => e.id === employeeId);
    if (emp) setCurrentStaff(emp);
  };

  const handleSwitchStaff = async (emp: Employee) => {
    setCurrentStaff(emp);
    await activeDb.shifts.put({
      id: 'shift-current',
      employeeId: emp.id,
      employeeName: emp.name,
      role: emp.role,
      clockIn: new Date().toISOString(),
      openingCash: currentShift?.openingCash || 5000,
      expectedCash: currentShift?.expectedCash || 5000,
      notes: `${emp.name} active on duty`,
    });
  };

  const handleUpdateOpeningCash = async (newOpeningCash: number) => {
    const shift = await activeDb.shifts.get('shift-current');
    if (shift) {
      const prevExpected = shift.expectedCash !== undefined ? shift.expectedCash : shift.openingCash;
      const salesDuringShift = prevExpected - shift.openingCash;
      const updated = {
        ...shift,
        openingCash: newOpeningCash,
        expectedCash: newOpeningCash + salesDuringShift,
      };
      await activeDb.shifts.put(updated);
      await syncManager.queueMutation('shifts', 'UPDATE', updated);
    }
  };

  const handleClockOut = async (closingCash: number, notes: string) => {
    if (currentShift) {
      await activeDb.shifts.update(currentShift.id, {
        clockOut: new Date().toISOString(),
        closingCash,
        notes,
      });
      alert(`Shift closed. Drawer balanced: ${settings.currency} ${closingCash.toLocaleString()}`);
    }
  };

  const handleSaveSettings = async (newSettings: RestaurantSettings) => {
    await activeDb.settings.put(newSettings);
    await syncManager.queueMutation('settings', 'UPDATE', newSettings);
    await syncManager.reconnectCloud();
  };

  // --- Catalog (Menu & Categories) Handlers ---
  const handleSaveMenuItem = async (item: MenuItem) => {
    const existing = await activeDb.menuItems.get(item.id);
    await activeDb.menuItems.put(item);
    await syncManager.queueMutation('menuItems', existing ? 'UPDATE' : 'CREATE', item);
  };

  const handleDeleteMenuItem = async (id: string) => {
    await activeDb.menuItems.delete(id);
    await syncManager.queueMutation('menuItems', 'DELETE', { id });
  };

  const handleToggleItemAvailability = async (id: string, isAvailable: boolean) => {
    await activeDb.menuItems.update(id, { isAvailable });
    await syncManager.queueMutation('menuItems', 'UPDATE', { id, isAvailable });
  };

  const handleSaveCategory = async (category: Category) => {
    const existing = await activeDb.categories.get(category.id);
    await activeDb.categories.put(category);
    await syncManager.queueMutation('categories', existing ? 'UPDATE' : 'CREATE', category);
  };

  const handleDeleteCategory = async (id: string) => {
    await activeDb.categories.delete(id);
    await syncManager.queueMutation('categories', 'DELETE', { id });
  };

  const bannerTitle = preset?.bannerTitle || 'parchiOS Live Demo Sandbox';
  const bannerSubtitle = preset?.bannerSubtitle || 'Local Browser DB';
  const bannerTag = preset?.bannerTag || 'Item Numbers [#1]–[#135] Enabled';
  const sidebarBadge = preset?.badgeText || 'Demo';
  const sidebarSubtitle = preset?.sidebarSubtitle || 'Restaurant POS & KOT';
  const sidebarLogoUrl = preset?.logoUrl || '/icon-192.png';
  const sidebarBrandTitle = preset?.brandTitle || 'parchiOS';
  const isNeutralTheme = Boolean(preset?.themeKey);

  return (
    <div
      data-client-theme={preset?.themeKey}
      className={`flex h-[100dvh] w-full overflow-hidden font-sans ${
        isNeutralTheme
          ? 'bg-[#F8F2EA] dark:bg-[#200A0C] text-[#2D0D10] dark:text-[#FAF2E8]'
          : 'bg-neutral-100 dark:bg-[#15130F] text-neutral-900 dark:text-neutral-100'
      }`}
    >
      {/* 1. Apple macOS / iPadOS Frosted Sidebar - Desktop */}
      <div className="hidden lg:flex shrink-0">
        <AppleSidebar
          currentTab={currentTab}
          onSelectTab={(tab) => {
            if (soundEnabled) sound.playTap();
            setCurrentTab(tab);
          }}
          activeOrdersCount={activeOrders.length}
          activeDeliveryCount={activeDeliveryCount}
          lowStockCount={lowStockCount}
          currentStaff={currentStaff}
          onOpenPinSwitch={() => setIsPinSwitchOpen(true)}
          onOpenInstall={() => setIsInstallModalOpen(true)}
          badgeText={sidebarBadge}
          subtitle={sidebarSubtitle}
          logoUrl={sidebarLogoUrl}
          brandTitle={sidebarBrandTitle}
        />
      </div>

      {/* Mobile Sidebar Drawer Overlay */}
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full shadow-2xl z-10 flex flex-col bg-white dark:bg-[#201D18]">
            <AppleSidebar
              currentTab={currentTab}
              onSelectTab={(tab) => {
                if (soundEnabled) sound.playTap();
                setCurrentTab(tab);
                setIsMobileSidebarOpen(false);
              }}
              activeOrdersCount={activeOrders.length}
              activeDeliveryCount={activeDeliveryCount}
              lowStockCount={lowStockCount}
              currentStaff={currentStaff}
              onOpenPinSwitch={() => {
                setIsMobileSidebarOpen(false);
                setIsPinSwitchOpen(true);
              }}
              onOpenInstall={() => {
                setIsMobileSidebarOpen(false);
                setIsInstallModalOpen(true);
              }}
              onCloseMobile={() => setIsMobileSidebarOpen(false)}
              badgeText={sidebarBadge}
              subtitle={sidebarSubtitle}
              logoUrl={sidebarLogoUrl}
              brandTitle={sidebarBrandTitle}
            />
          </div>
        </div>
      )}

      {/* 2. Main Central Work Area */}
      <main className="flex-1 min-w-0 flex flex-col h-[100dvh] overflow-hidden">
        {/* parchiOS Interactive Demo Top Banner */}
        {!preset?.hideTopBanner && (
          <div className="bg-[#201D18] text-neutral-200 px-3 sm:px-4 py-1.5 2xl:py-2 border-b border-white/10 flex items-center justify-between text-[11px] 2xl:text-xs font-medium z-30 shrink-0 gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-2 w-2 relative shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rush opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-rush" />
              </span>
              <span className="text-white font-semibold tracking-tight truncate">{bannerTitle}</span>
              <span className="text-neutral-400 hidden sm:inline shrink-0">• {bannerSubtitle}</span>
              <span className="hidden lg:inline px-2 py-0.5 rounded bg-white/10 text-neutral-200 font-mono text-[10px] 2xl:text-[11px] shrink-0">
                {bannerTag}
              </span>
            </div>

            {!preset?.hideBackToOverview ? (
              <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 2xl:py-1 rounded-md bg-white/10 hover:bg-white/20 text-white text-[10px] 2xl:text-[11px] font-semibold transition-colors whitespace-nowrap"
                >
                  ← Back to parchiOS Overview
                </Link>
              </div>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2.5 py-0.5 rounded-md bg-white/10 text-neutral-200 text-[10px] font-semibold whitespace-nowrap">
                  Powered by parchiOS
                </span>
              </div>
            )}
          </div>
        )}

        {/* Apple Top Status Bar */}
        <TopStatusBar
          onNewOrder={handleNewOrder}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode(!darkMode)}
          soundEnabled={soundEnabled}
          onToggleSound={() => setSoundEnabled(!soundEnabled)}
          onOpenInstall={() => setIsInstallModalOpen(true)}
          onOpenSettings={() => setCurrentTab('settings')}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen(prev => !prev)}
          onToggleMobileCart={() => setIsMobileCartOpen(prev => !prev)}
          cartItemCount={cartItemCount}
          orderLinkPath={orderLinkPath}
          pendingOnlineCount={onlineOrders.length}
          onOpenOnlineOrders={() => {
            fetchOnlineOrders(false);
            setIsOnlineOrdersOpen(true);
          }}
        />

        {/* Tab Content Router */}
        <div className="flex-1 overflow-y-auto min-w-0">
          {currentTab === 'pos' && (
            <div className="p-3 sm:p-4 2xl:p-6 space-y-3 2xl:space-y-4 min-w-0 max-w-full">
              <QuickItemKeyer
                menuItems={enrichedMenuItems}
                onAddItem={(item, qty) => handleItemClick(item, qty)}
                currency={settings.currency}
              />

              <CategoryPills
                categories={categories}
                selectedCategoryId={selectedCategoryId}
                onSelectCategory={(id) => {
                  if (soundEnabled) sound.playTap();
                  setSelectedCategoryId(id);
                }}
                onOpenCatalog={() => setCurrentTab('catalog')}
              />

              <MenuGrid
                items={filteredMenuItems}
                stockMap={stockMap}
                currency={settings.currency}
                onItemClick={handleItemClick}
              />
            </div>
          )}

          {currentTab === 'catalog' && (
            <CatalogManager
              menuItems={enrichedMenuItems}
              categories={categories}
              stockItems={stockItems}
              currency={settings.currency}
              onSaveMenuItem={handleSaveMenuItem}
              onDeleteMenuItem={handleDeleteMenuItem}
              onToggleItemAvailability={handleToggleItemAvailability}
              onSaveCategory={handleSaveCategory}
              onDeleteCategory={handleDeleteCategory}
            />
          )}

          {currentTab === 'orders' && (
            <LiveOrdersList
              orders={orders}
              tables={tables}
              currency={settings.currency}
              menuItems={menuItems}
              taxRate={settings.taxRate}
              deliveryFee={settings.defaultDeliveryFee}
              onUpdateStatus={handleUpdateOrderStatus}
              onViewReceipt={(order) => setActiveReceiptOrder(order)}
              onSettleBill={handleSettleBill}
              onSaveOrder={handleEditOrder}
              focusedOrderId={focusedOrderId}
              onClearFocusedOrder={() => setFocusedOrderId(null)}
            />
          )}

          {currentTab === 'tables' && (
            <TableGrid
              tables={tables}
              activeOrders={activeOrders}
              currency={settings.currency}
              onSelectTableForOrder={(tableNumber) => {
                setSelectedTable(tableNumber);
                setOrderType('dine_in');
                setCurrentTab('pos');
              }}
              onUpdateTableStatus={handleUpdateTableStatus}
              onViewOrderReceipt={(order) => setActiveReceiptOrder(order)}
              onAddTable={handleAddTable}
              onUpdateTableDetails={handleUpdateTableDetails}
              onDeleteTable={handleDeleteTable}
              onSettleBill={handleSettleBill}
              onUpdateOrderStatus={handleUpdateOrderStatus}
            />
          )}

          {currentTab === 'delivery' && (
            <DeliveryManager
              orders={orders}
              riders={riders}
              currency={settings.currency}
              onAssignRider={handleAssignRider}
              onUpdateStatus={handleUpdateOrderStatus}
            />
          )}

          {currentTab === 'inventory' && (
            <StockManager
              stockItems={stockItems}
              currency={settings.currency}
              onUpdateStock={handleUpdateStock}
              onAddStockItem={handleAddStockItem}
            />
          )}

          {currentTab === 'employees' && (
            <EmployeeManager
              employees={employees}
              currentShift={currentShift}
              orders={orders}
              currency={settings.currency}
              onAddEmployee={handleAddEmployee}
              onClockIn={handleClockIn}
              onClockOut={handleClockOut}
              onUpdateOpeningCash={handleUpdateOpeningCash}
            />
          )}

          {currentTab === 'reports' && (
            <SalesAnalytics
              orders={orders}
              currency={settings.currency}
              onViewReceipt={(order) => setActiveReceiptOrder(order)}
              ownerPhone={settings.phone}
              restaurantName={settings.restaurantName}
            />
          )}

          {currentTab === 'settings' && (
            <RestaurantSettingsModal
              settings={settings}
              onSaveSettings={handleSaveSettings}
            />
          )}
        </div>
      </main>

      {/* 3. POS Order Cart Drawer (Visible when on POS tab) - Desktop */}
      {currentTab === 'pos' && (
        <div className="hidden lg:flex shrink-0">
          <CartDrawer
            cart={cart}
            orderType={orderType}
            onChangeOrderType={setOrderType}
            selectedTable={selectedTable}
            onSelectTable={setSelectedTable}
            availableTables={tables}
            customerInfo={customerInfo}
            onChangeCustomerInfo={setCustomerInfo}
            deliveryCharge={deliveryCharge}
            onChangeDeliveryCharge={setDeliveryCharge}
            discountPercentage={discountPercentage}
            onChangeDiscount={setDiscountPercentage}
            currency={settings.currency}
            taxRate={settings.taxRate}
            currentStaff={currentStaff}
            onUpdateQuantity={handleUpdateQuantity}
            onRemoveItem={handleRemoveCartItem}
            onClearCart={handleClearCart}
            onCompleteOrder={handleCompleteOrder}
            neutralTheme={isNeutralTheme}
            activeOrders={activeOrders}
            onOpenOrderInLiveOrders={(orderId) => {
              setFocusedOrderId(orderId);
              setCurrentTab('orders');
            }}
          />
        </div>
      )}

      {/* Mobile Floating Cart Summary Bar */}
      {currentTab === 'pos' && cartItemCount > 0 && !isMobileCartOpen && (
        <div className="fixed bottom-4 left-4 right-4 z-40 lg:hidden">
          <button
            onClick={() => setIsMobileCartOpen(true)}
            className={`w-full text-white font-semibold py-3 px-4 rounded-xl shadow-xl flex items-center justify-between transition-all active:scale-[0.99] ${
              isNeutralTheme ? 'bg-apple-blue hover:bg-apple-blue-hover' : 'bg-rush hover:bg-rush/90'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-xs font-bold">
                {cartItemCount}
              </span>
              <span className="text-sm">View Order Tray</span>
            </div>
            <span className="text-sm font-bold">
              {settings.currency} {cart.reduce((sum, item) => sum + item.price * item.quantity, 0).toLocaleString()} →
            </span>
          </button>
        </div>
      )}

      {/* Mobile Cart Drawer Overlay */}
      {currentTab === 'pos' && isMobileCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
            onClick={() => setIsMobileCartOpen(false)}
          />
          <div className="relative w-full max-w-sm sm:max-w-md h-full shadow-2xl z-10 flex flex-col bg-white dark:bg-[#201D18]">
            <CartDrawer
              cart={cart}
              orderType={orderType}
              onChangeOrderType={setOrderType}
              selectedTable={selectedTable}
              onSelectTable={setSelectedTable}
              availableTables={tables}
              customerInfo={customerInfo}
              onChangeCustomerInfo={setCustomerInfo}
              deliveryCharge={deliveryCharge}
              onChangeDeliveryCharge={setDeliveryCharge}
              discountPercentage={discountPercentage}
              onChangeDiscount={setDiscountPercentage}
              currency={settings.currency}
              taxRate={settings.taxRate}
              currentStaff={currentStaff}
              onUpdateQuantity={handleUpdateQuantity}
              onRemoveItem={handleRemoveCartItem}
              onClearCart={handleClearCart}
              onCompleteOrder={(method, status) => {
                handleCompleteOrder(method, status);
                setIsMobileCartOpen(false);
              }}
              onCloseMobile={() => setIsMobileCartOpen(false)}
              neutralTheme={isNeutralTheme}
              activeOrders={activeOrders}
              onOpenOrderInLiveOrders={(orderId) => {
                setFocusedOrderId(orderId);
                setCurrentTab('orders');
                setIsMobileCartOpen(false);
              }}
            />
          </div>
        </div>
      )}

      {/* --- Modals & Sheets --- */}
      {modifierModalItem && (
        <ItemModifierModal
          item={modifierModalItem}
          currency={settings.currency}
          onClose={() => setModifierModalItem(null)}
          onAddToCart={handleAddToCart}
        />
      )}

      {activeReceiptOrder && (
        <ThermalReceiptModal
          order={activeReceiptOrder}
          settings={settings}
          onClose={() => setActiveReceiptOrder(null)}
        />
      )}

      {isPinSwitchOpen && (
        <PinQuickSwitchModal
          employees={employees}
          currentStaff={currentStaff}
          onSwitchStaff={handleSwitchStaff}
          onClose={() => setIsPinSwitchOpen(false)}
        />
      )}

      {isInstallModalOpen && (
        <InstallModal
          onClose={() => setIsInstallModalOpen(false)}
          deferredPrompt={deferredPrompt}
          onTriggerInstall={handleTriggerInstall}
        />
      )}

      {/* --- Incoming Online Orders Modal --- */}
      {isOnlineOrdersOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-apple-card rounded-3xl max-w-xl w-full max-h-[85vh] flex flex-col border border-apple-border shadow-2xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-apple-border flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-red-100 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold">Incoming Online Orders</h3>
                  <p className="text-xs text-neutral-500">
                    Orders placed via customer share link ({onlineOrders.length} waiting)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => fetchOnlineOrders(true)}
                  className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 text-neutral-600 dark:text-neutral-300"
                  title="Refresh incoming online orders"
                >
                  <RefreshCw className={`w-4 h-4 ${isFetchingOnline ? 'animate-spin' : ''}`} />
                </button>
                <Link
                  href={orderLinkPath}
                  target="_blank"
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold inline-flex items-center gap-1"
                >
                  <span>Open Menu</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
                <button
                  onClick={() => setIsOnlineOrdersOpen(false)}
                  className="p-1.5 rounded-full hover:bg-black/5"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-3 flex-1">
              {onlineOrders.length === 0 ? (
                <div className="text-center py-10 space-y-2">
                  <p className="text-sm font-bold text-neutral-600 dark:text-neutral-300">
                    No pending online orders right now
                  </p>
                  <p className="text-xs text-neutral-500">
                    Share your <span className="font-mono font-semibold">{orderLinkPath}</span> link on WhatsApp — new customer orders will ring the bell here.
                  </p>
                </div>
              ) : (
                onlineOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-2xl border border-apple-border bg-apple-bg p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-extrabold">{ord.customer_name}</div>
                        <a
                          href={`tel:${ord.customer_phone}`}
                          className="inline-flex items-center gap-1 text-xs font-mono font-bold text-apple-blue hover:underline mt-0.5"
                        >
                          <Phone className="w-3 h-3" />
                          <span>{ord.customer_phone}</span>
                        </a>
                      </div>
                      <span className="text-sm font-black font-mono text-apple-blue">
                        {settings.currency} {Number(ord.total).toLocaleString()}
                      </span>
                    </div>

                    <div className="flex items-start gap-1.5 text-xs text-neutral-600 dark:text-neutral-300">
                      <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-red-500" />
                      <span>
                        {ord.customer_address}
                        {ord.customer_notes ? ` (${ord.customer_notes})` : ''}
                      </span>
                    </div>

                    <div className="rounded-xl bg-apple-card border border-apple-border p-2.5 space-y-1 text-xs">
                      {ord.items.map((it, idx) => (
                        <div key={idx} className="flex justify-between">
                          <span className="font-medium">
                            {it.quantity}× {it.name}
                          </span>
                          <span className="font-mono text-neutral-500">
                            {settings.currency} {(it.price * it.quantity).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => handleConfirmOnlineOrder(ord)}
                        className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Confirm &amp; Send to Kitchen</span>
                      </button>
                      <button
                        onClick={() => handleRejectOnlineOrder(ord)}
                        className="px-3.5 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold"
                      >
                        Reject / Spam
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
