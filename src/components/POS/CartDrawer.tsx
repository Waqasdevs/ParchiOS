'use client';

import React, { useState } from 'react';
import type {
  Order,
  OrderItem,
  OrderType,
  Table,
  PaymentMethod,
  PaymentStatus,
  CustomerInfo,
  Employee
} from '@/types';
import { 
  Trash2, 
  Plus, 
  Minus, 
  UtensilsCrossed, 
  ShoppingBag, 
  Bike, 
  User, 
  Phone, 
  MapPin, 
  CreditCard, 
  Banknote, 
  Percent, 
  ChevronRight,
  Receipt
} from 'lucide-react';
import { sound } from '@/lib/sound';
import confetti from 'canvas-confetti';

interface CartDrawerProps {
  cart: OrderItem[];
  orderType: OrderType;
  onChangeOrderType: (type: OrderType) => void;
  selectedTable: string | null;
  onSelectTable: (tbl: string | null) => void;
  availableTables: Table[];
  customerInfo: CustomerInfo;
  onChangeCustomerInfo: (info: CustomerInfo) => void;
  deliveryCharge: number;
  onChangeDeliveryCharge: (charge: number) => void;
  discountPercentage: number;
  onChangeDiscount: (disc: number) => void;
  currency: string;
  taxRate: number;
  currentStaff: Employee | null;
  onUpdateQuantity: (index: number, delta: number) => void;
  onRemoveItem: (index: number) => void;
  onClearCart: () => void;
  onCompleteOrder: (paymentMethod: PaymentMethod, paymentStatus: PaymentStatus) => void;
  onCloseMobile?: () => void;
  neutralTheme?: boolean;
  activeOrders?: Order[];
  onOpenOrderInLiveOrders?: (orderId: string) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  cart,
  orderType,
  onChangeOrderType,
  selectedTable,
  onSelectTable,
  availableTables,
  customerInfo,
  onChangeCustomerInfo,
  deliveryCharge,
  onChangeDeliveryCharge,
  discountPercentage,
  onChangeDiscount,
  currency,
  taxRate,
  currentStaff,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onCompleteOrder,
  onCloseMobile,
  neutralTheme = false,
  activeOrders = [],
  onOpenOrderInLiveOrders,
}) => {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [showDiscountInput, setShowDiscountInput] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Detect if selected Dine-In table already has an active seated ticket (for Round 2)
  const seatedTableObj = selectedTable
    ? availableTables.find(t => t.number === selectedTable)
    : undefined;
  const seatedTableOrder =
    orderType === 'dine_in' && selectedTable
      ? activeOrders.find(
          o =>
            o.type === 'dine_in' &&
            o.tableNumber === selectedTable &&
            o.status !== 'delivered' &&
            o.status !== 'cancelled'
        ) ||
        (seatedTableObj?.currentOrderId
          ? activeOrders.find(o => o.id === seatedTableObj.currentOrderId)
          : undefined)
      : undefined;
  const isSeatedTable = Boolean(
    orderType === 'dine_in' &&
      selectedTable &&
      (seatedTableOrder || seatedTableObj?.status === 'occupied' || seatedTableObj?.status === 'billed')
  );

  // Financial Calculations
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discountAmount = Math.round((subtotal * discountPercentage) / 100);
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const taxAmount = Math.round((taxableAmount * taxRate) / 100);
  const effectiveDelivery = orderType === 'delivery' ? deliveryCharge : 0;
  const grandTotal = taxableAmount + taxAmount + effectiveDelivery;

  const isMissingTable = orderType === 'dine_in' && !selectedTable;
  const isCheckoutDisabled = cart.length === 0 || isMissingTable || isSubmitting;

  const nextStepHint =
    cart.length === 0
      ? orderType === 'dine_in' && !selectedTable
        ? 'Add an item to start, then select a table'
        : 'Add an item to start'
      : isMissingTable
      ? 'Select a table above to send this order'
      : isSeatedTable
      ? `Adds ${cart.reduce((t, i) => t + i.quantity, 0)} item(s) to ${seatedTableOrder?.token || `Table ${selectedTable}`}`
      : orderType === 'dine_in'
      ? `Ready to send to kitchen for Table ${selectedTable}`
      : orderType === 'takeaway'
      ? 'Ready to send takeaway order (pay on pickup)'
      : `Ready to place delivery order (${paymentMethod === 'cash' ? 'COD' : 'Paid'})`;

  const handleCheckout = () => {
    if (isCheckoutDisabled) return;

    setIsSubmitting(true);
    sound.playSuccess();

    try {
      confetti({
        particleCount: 60,
        spread: 55,
        origin: { y: 0.8 },
        colors: ['#D92B1F', '#34C759', '#C9A978']
      });
    } catch {}

    // Determine initial payment status:
    // - Dine-in: Pay-Later (guests pay at counter after dining)
    // - Takeaway: Pay on Pickup (customer pays when collecting packaged food)
    // - Delivery: COD (rider collects payment at doorstep)
    const paymentStatus: PaymentStatus = 
      orderType === 'dine_in' 
        ? 'pending' 
        : orderType === 'takeaway'
        ? 'pending'
        : (orderType === 'delivery' && paymentMethod === 'cash' ? 'pending' : 'paid');

    onCompleteOrder(paymentMethod, paymentStatus);
    setIsSubmitting(false);
  };

  return (
    <div className="w-full lg:w-[292px] xl:w-[324px] 2xl:w-[384px] h-full lg:h-[100dvh] flex flex-col justify-between border-l border-black/5 dark:border-white/10 bg-white/95 dark:bg-[#201D18]/95 backdrop-blur-2xl select-none z-20 shrink-0">
      {/* Header & Order Type Segmented Control */}
      <div className="p-3 2xl:p-4 border-b border-black/5 dark:border-white/10 space-y-2 2xl:space-y-3 shrink-0 max-h-[48vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-sm 2xl:text-base text-neutral-900 dark:text-neutral-100">Order Tray</h2>
            <span className="text-[11px] 2xl:text-xs font-bold px-2 py-0.5 rounded-full bg-apple-blue/10 text-apple-blue">
              {cart.reduce((total, i) => total + i.quantity, 0)} items
            </span>
          </div>
          <div className="flex items-center gap-2">
            {cart.length > 0 && (
              <button
                onClick={() => {
                  sound.playTap();
                  onClearCart();
                }}
                className="text-xs text-apple-red hover:underline font-semibold"
              >
                Clear
              </button>
            )}
            {onCloseMobile && (
              <button
                onClick={onCloseMobile}
                className="lg:hidden w-8 h-8 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 text-xs font-bold transition-colors"
                aria-label="Close Order Tray"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Cupertino Segmented Control for Order Type */}
        <div className="p-1 bg-black/[0.06] dark:bg-white/[0.08] rounded-xl 2xl:rounded-2xl flex items-center gap-1">
          <button
            onClick={() => {
              sound.playTap();
              onChangeOrderType('dine_in');
            }}
            className={`flex-1 py-1 2xl:py-1.5 rounded-lg 2xl:rounded-xl text-[11px] 2xl:text-xs font-semibold flex items-center justify-center gap-1 2xl:gap-1.5 transition-all ${
              orderType === 'dine_in'
                ? 'bg-apple-blue text-white shadow-apple-sm'
                : 'text-neutral-700 dark:text-neutral-200 hover:bg-white/60 dark:hover:bg-neutral-800/60'
            }`}
          >
            <UtensilsCrossed className="w-3 h-3 2xl:w-3.5 2xl:h-3.5 shrink-0" />
            <span>Dine-In</span>
          </button>

          <button
            onClick={() => {
              sound.playTap();
              onChangeOrderType('takeaway');
            }}
            className={`flex-1 py-1 2xl:py-1.5 rounded-lg 2xl:rounded-xl text-[11px] 2xl:text-xs font-semibold flex items-center justify-center gap-1 2xl:gap-1.5 transition-all ${
              orderType === 'takeaway'
                ? 'bg-apple-blue text-white shadow-apple-sm'
                : 'text-neutral-700 dark:text-neutral-200 hover:bg-white/60 dark:hover:bg-neutral-800/60'
            }`}
          >
            <ShoppingBag className="w-3 h-3 2xl:w-3.5 2xl:h-3.5 shrink-0" />
            <span>Takeaway</span>
          </button>

          <button
            onClick={() => {
              sound.playTap();
              onChangeOrderType('delivery');
            }}
            className={`flex-1 py-1 2xl:py-1.5 rounded-lg 2xl:rounded-xl text-[11px] 2xl:text-xs font-semibold flex items-center justify-center gap-1 2xl:gap-1.5 transition-all ${
              orderType === 'delivery'
                ? 'bg-apple-blue text-white shadow-apple-sm'
                : 'text-neutral-700 dark:text-neutral-200 hover:bg-white/60 dark:hover:bg-neutral-800/60'
            }`}
          >
            <Bike className="w-3 h-3 2xl:w-3.5 2xl:h-3.5 shrink-0" />
            <span>Delivery</span>
          </button>
        </div>

        {/* Context Specific Inputs */}
        {orderType === 'dine_in' && (
          <div className="space-y-1.5 bg-neutral-100/80 dark:bg-neutral-800/60 p-2 2xl:p-2.5 rounded-xl 2xl:rounded-2xl border border-black/5 dark:border-white/5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] 2xl:text-xs font-semibold text-neutral-700 dark:text-neutral-200 shrink-0">Table:</span>
              <select
                value={selectedTable || ''}
                onChange={(e) => {
                  sound.playTap();
                  onSelectTable(e.target.value || null);
                }}
                className="text-[11px] 2xl:text-xs font-bold bg-white dark:bg-neutral-700 text-neutral-900 dark:text-neutral-100 px-2.5 2xl:px-3 py-1 2xl:py-1.5 rounded-lg 2xl:rounded-xl border border-neutral-300 dark:border-neutral-600 focus:outline-none focus:ring-2 focus:ring-apple-blue/30 max-w-[185px] 2xl:max-w-[215px] min-w-0"
              >
                <option value="">-- Choose Table --</option>
                {availableTables.map((t) => {
                  const tableActiveOrder = activeOrders.find(
                    o => o.type === 'dine_in' && o.tableNumber === t.number && o.status !== 'delivered' && o.status !== 'cancelled'
                  );
                  const isOccupied = t.status === 'occupied' || t.status === 'billed' || Boolean(tableActiveOrder);
                  return (
                    <option key={t.id} value={t.number}>
                      {t.number} ({t.capacity}p) {isOccupied ? `• Seated (${tableActiveOrder?.token || 'Active'})` : '• Vacant'}
                    </option>
                  );
                })}
              </select>
            </div>

            {isSeatedTable ? (
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-black/5 dark:border-white/10">
                <p className="text-[10px] font-medium text-neutral-700 dark:text-neutral-200 leading-tight">
                  Seated party ({seatedTableOrder?.token || selectedTable}) • Sends as Round 2
                </p>
                {seatedTableOrder && onOpenOrderInLiveOrders && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playTap();
                      onOpenOrderInLiveOrders(seatedTableOrder.id);
                    }}
                    className="text-[10px] font-bold text-apple-blue hover:underline whitespace-nowrap shrink-0"
                  >
                    Open Ticket →
                  </button>
                )}
              </div>
            ) : (
              <p className="text-[10px] text-neutral-700 dark:text-neutral-300 leading-tight">
                Pick a vacant table to start, or pick a seated table to add Round 2 items.
              </p>
            )}
          </div>
        )}

        {orderType === 'delivery' && (
          <div className="space-y-1.5 2xl:space-y-2 p-2.5 2xl:p-3 bg-neutral-100/70 dark:bg-neutral-800/50 rounded-xl 2xl:rounded-2xl">
            <div className="flex items-center gap-2">
              <User className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              <input
                type="text"
                placeholder="Customer Name"
                value={customerInfo.name}
                onChange={(e) => onChangeCustomerInfo({ ...customerInfo, name: e.target.value })}
                className="w-full text-xs bg-white dark:bg-neutral-700 px-2.5 py-1 2xl:py-1.5 rounded-lg 2xl:rounded-xl border border-neutral-200 dark:border-neutral-600 focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              <input
                type="tel"
                placeholder="Phone (e.g. 0300-1234567)"
                value={customerInfo.phone}
                onChange={(e) => onChangeCustomerInfo({ ...customerInfo, phone: e.target.value })}
                className="w-full text-xs bg-white dark:bg-neutral-700 px-2.5 py-1 2xl:py-1.5 rounded-lg 2xl:rounded-xl border border-neutral-200 dark:border-neutral-600 focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              <input
                type="text"
                placeholder="Street / Sector / House #"
                value={customerInfo.address}
                onChange={(e) => onChangeCustomerInfo({ ...customerInfo, address: e.target.value })}
                className="w-full text-xs bg-white dark:bg-neutral-700 px-2.5 py-1 2xl:py-1.5 rounded-lg 2xl:rounded-xl border border-neutral-200 dark:border-neutral-600 focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-between pt-0.5 2xl:pt-1">
              <span className="text-[11px] font-semibold text-neutral-500">Delivery Fee ({currency}):</span>
              <input
                type="number"
                value={deliveryCharge}
                onChange={(e) => onChangeDeliveryCharge(Number(e.target.value) || 0)}
                className="w-20 text-xs font-bold text-right bg-white dark:bg-neutral-700 px-2 py-1 rounded-lg 2xl:rounded-xl border border-neutral-200 dark:border-neutral-600 focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* Cart Items List */}
      <div className="flex-1 min-h-[110px] overflow-y-auto p-3 2xl:p-4 space-y-2 2xl:space-y-2.5">
        {cart.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-neutral-400">
            <ShoppingBag className="w-12 h-12 stroke-[1.2] mb-2 opacity-40" />
            <p className="text-sm font-semibold">Your Tray is Empty</p>
            <p className="text-xs text-neutral-400 mt-0.5">Click any food item on the menu to begin</p>
          </div>
        ) : (
          cart.map((item, index) => (
            <div
              key={`${item.id}-${index}`}
              className="p-3 bg-white dark:bg-neutral-800/80 rounded-2xl border border-black/5 dark:border-white/5 shadow-apple-sm flex flex-col gap-1.5"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1 pr-2">
                  <h4 className="text-xs font-bold text-neutral-900 dark:text-neutral-100 line-clamp-1">
                    {item.name}
                  </h4>
                  {item.selectedModifiers && item.selectedModifiers.length > 0 && (
                    <div className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-0.5 space-y-0.5">
                      {item.selectedModifiers.map((mod, mi) => (
                        <div key={mi}>• {mod.choiceName} {mod.price > 0 ? `(+${mod.price})` : ''}</div>
                      ))}
                    </div>
                  )}
                  {item.notes && (
                    <div className="text-[10px] italic text-amber-600 dark:text-amber-400 mt-0.5">
                      "{item.notes}"
                    </div>
                  )}
                </div>

                <div className="text-right">
                  <span className="text-xs font-extrabold text-neutral-900 dark:text-neutral-100">
                    {currency} {(item.price * item.quantity).toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Quantity Stepper & Remove */}
              <div className="flex items-center justify-between pt-1 mt-1 border-t border-black/5 dark:border-white/5">
                <button
                  onClick={() => {
                    sound.playTap();
                    onRemoveItem(index);
                  }}
                  className="p-1 rounded-lg text-neutral-400 hover:text-apple-red transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>

                <div className="flex items-center gap-2 bg-neutral-100 dark:bg-neutral-700/60 px-2 py-0.5 rounded-xl">
                  <button
                    onClick={() => {
                      sound.playTap();
                      onUpdateQuantity(index, -1);
                    }}
                    className="w-5 h-5 flex items-center justify-center text-neutral-600 dark:text-neutral-300 font-bold"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="text-xs font-bold min-w-[14px] text-center">{item.quantity}</span>
                  <button
                    onClick={() => {
                      sound.playTap();
                      onUpdateQuantity(index, 1);
                    }}
                    className="w-5 h-5 flex items-center justify-center text-neutral-600 dark:text-neutral-300 font-bold"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Bill Summary & Payment Section */}
      <div className="p-3 2xl:p-4 border-t border-black/5 dark:border-white/10 bg-neutral-50/70 dark:bg-neutral-900/70 space-y-2 2xl:space-y-3 shrink-0">
        {/* Subtotals */}
        <div className="space-y-1 text-[11px] 2xl:text-xs">
          <div className="flex justify-between text-neutral-500">
            <span>Subtotal</span>
            <span>{currency} {subtotal.toLocaleString()}</span>
          </div>

          {/* Discount line */}
          <div className="flex justify-between items-center text-neutral-500">
            <button
              onClick={() => setShowDiscountInput(!showDiscountInput)}
              className="text-apple-blue hover:underline flex items-center gap-1 font-semibold text-[11px]"
            >
              <Percent className="w-3 h-3" />
              {discountPercentage > 0 ? `Discount (${discountPercentage}%)` : 'Add Discount'}
            </button>
            {discountPercentage > 0 && (
              <span className="text-apple-green font-semibold">
                -{currency} {discountAmount.toLocaleString()}
              </span>
            )}
          </div>

          {showDiscountInput && (
            <div className="flex items-center gap-2 py-1">
              <input
                type="number"
                min="0"
                max="100"
                value={discountPercentage || ''}
                onChange={(e) => onChangeDiscount(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
                placeholder="Discount %"
                className="w-24 text-xs px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800"
              />
              <span className="text-[11px] text-neutral-400">% applied</span>
            </div>
          )}

          {orderType === 'delivery' && (
            <div className="flex justify-between text-neutral-500">
              <span>Delivery Fee</span>
              <span>+{currency} {deliveryCharge.toLocaleString()}</span>
            </div>
          )}

          {taxRate > 0 && (
            <div className="flex justify-between text-neutral-500">
              <span>Tax ({taxRate}%)</span>
              <span>+{currency} {taxAmount.toLocaleString()}</span>
            </div>
          )}

          {/* Grand Total */}
          <div className="flex justify-between items-baseline pt-1.5 2xl:pt-2 border-t border-black/5 dark:border-white/5 font-extrabold text-sm 2xl:text-base text-neutral-900 dark:text-neutral-100">
            <span>Total Payable</span>
            <span className="text-base 2xl:text-lg text-apple-blue">{currency} {grandTotal.toLocaleString()}</span>
          </div>
        </div>

        {/* Payment Method Selector or Pay-Later Notices */}
        {orderType === 'dine_in' ? (
          <div className={`p-2 2xl:p-2.5 rounded-xl 2xl:rounded-2xl flex items-center gap-2 text-[11px] 2xl:text-xs leading-snug ${
            neutralTheme
              ? 'bg-[#DEBD9C]/25 dark:bg-[#723020]/30 border border-[#BC8E5A]/40 text-[#2D0D10] dark:text-[#DEBD9C]'
              : 'bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300'
          }`}>
            <UtensilsCrossed className={`w-3.5 h-3.5 2xl:w-4 2xl:h-4 shrink-0 ${
              neutralTheme ? 'text-[#723020] dark:text-[#DEBD9C]' : 'text-amber-600 dark:text-amber-400'
            }`} />
            <span>Guests pay at counter after finishing meal. Table remains occupied until settled.</span>
          </div>
        ) : orderType === 'takeaway' ? (
          <div className={`p-2 2xl:p-2.5 rounded-xl 2xl:rounded-2xl flex items-center gap-2 text-[11px] 2xl:text-xs leading-snug ${
            neutralTheme
              ? 'bg-[#DEBD9C]/25 dark:bg-[#723020]/30 border border-[#BC8E5A]/40 text-[#2D0D10] dark:text-[#DEBD9C]'
              : 'bg-blue-500/10 border border-blue-500/20 text-blue-800 dark:text-blue-300'
          }`}>
            <ShoppingBag className={`w-3.5 h-3.5 2xl:w-4 2xl:h-4 shrink-0 ${
              neutralTheme ? 'text-[#723020] dark:text-[#DEBD9C]' : 'text-blue-600 dark:text-blue-400'
            }`} />
            <span>Kitchen packages food to-go. Customer pays at counter when collecting order.</span>
          </div>
        ) : (
          <div className="space-y-1.5 2xl:space-y-2">
            <div className={`p-1.5 2xl:p-2 rounded-xl flex items-center gap-2 text-[11px] 2xl:text-xs ${
              neutralTheme
                ? 'bg-[#DEBD9C]/25 dark:bg-[#723020]/30 border border-[#BC8E5A]/40 text-[#2D0D10] dark:text-[#DEBD9C]'
                : 'bg-purple-500/10 border border-purple-500/20 text-purple-800 dark:text-purple-300'
            }`}>
              <Bike className={`w-3.5 h-3.5 2xl:w-4 2xl:h-4 shrink-0 ${
                neutralTheme ? 'text-[#723020] dark:text-[#DEBD9C]' : 'text-purple-600 dark:text-purple-400'
              }`} />
              <span>Doorstep delivery. Rider collects cash upon handover.</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 2xl:gap-2">
              <button
                onClick={() => {
                  sound.playTap();
                  setPaymentMethod('cash');
                }}
                className={`py-1.5 2xl:py-2 px-2 2xl:px-3 rounded-xl border text-[11px] 2xl:text-xs font-semibold flex items-center justify-center gap-1 2xl:gap-1.5 transition-all ${
                  paymentMethod === 'cash'
                    ? 'bg-apple-green text-white border-apple-green shadow-sm'
                    : 'bg-white dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                }`}
              >
                <Banknote className="w-3.5 h-3.5 2xl:w-4 2xl:h-4 shrink-0" />
                <span className="truncate">Cash on Delivery</span>
              </button>

              <button
                onClick={() => {
                  sound.playTap();
                  setPaymentMethod('card');
                }}
                className={`py-1.5 2xl:py-2 px-2 2xl:px-3 rounded-xl border text-[11px] 2xl:text-xs font-semibold flex items-center justify-center gap-1 2xl:gap-1.5 transition-all ${
                  paymentMethod === 'card'
                    ? 'bg-apple-blue text-white border-apple-blue shadow-sm'
                    : 'bg-white dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5 2xl:w-4 2xl:h-4 shrink-0" />
                <span className="truncate">Paid Online / Card</span>
              </button>
            </div>
          </div>
        )}

        {/* Contextual Next Step Hint */}
        <div
          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center justify-between gap-2 ${
            isCheckoutDisabled
              ? 'bg-black/[0.05] dark:bg-white/[0.07] text-neutral-700 dark:text-neutral-200'
              : 'bg-apple-blue/10 text-apple-blue'
          }`}
        >
          <span>{nextStepHint}</span>
        </div>

        {/* Complete Order Primary Trigger */}
        <button
          onClick={handleCheckout}
          disabled={isCheckoutDisabled}
          className="w-full apple-button py-2.5 2xl:py-3.5 rounded-xl 2xl:rounded-2xl text-white font-bold text-xs 2xl:text-sm shadow-apple-md transition-all active:scale-[0.98] disabled:opacity-75 disabled:bg-neutral-200 dark:disabled:bg-neutral-800 disabled:text-neutral-600 dark:disabled:text-neutral-300 disabled:shadow-none disabled:pointer-events-none flex items-center justify-center gap-2 bg-apple-blue hover:bg-apple-blue-hover"
        >
          {orderType === 'dine_in' ? (
            <>
              <UtensilsCrossed className="w-4 h-4 shrink-0" />
              <span>
                {isSeatedTable
                  ? `Add Items to ${seatedTableOrder?.token || `Table ${selectedTable}`}`
                  : 'Send to Kitchen (Pay Later)'}
              </span>
            </>
          ) : orderType === 'takeaway' ? (
            <>
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>Send Takeaway Order (Pay on Pickup)</span>
            </>
          ) : (
            <>
              <Bike className="w-4 h-4 shrink-0" />
              <span>Place Delivery Order {paymentMethod === 'cash' ? '(COD)' : '(Paid)'}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
