'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import type { Category } from '@/types';
import {
  Sparkles,
  Flame,
  UtensilsCrossed,
  Cookie,
  Coffee,
  Grid,
  Edit3,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

interface CategoryPillsProps {
  categories: Category[];
  selectedCategoryId: string | null;
  onSelectCategory: (id: string | null) => void;
  onOpenCatalog?: () => void;
}

const getCategoryIcon = (iconName: string) => {
  switch (iconName) {
    case 'Sparkles': return Sparkles;
    case 'Flame': return Flame;
    case 'UtensilsCrossed': return UtensilsCrossed;
    case 'Cookie': return Cookie;
    case 'Coffee': return Coffee;
    default: return Grid;
  }
};

export const CategoryPills: React.FC<CategoryPillsProps> = ({
  categories,
  selectedCategoryId,
  onSelectCategory,
  onOpenCatalog,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setCanScrollLeft(scrollLeft > 4);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 4);
  }, []);

  useEffect(() => {
    checkScroll();
    const el = scrollRef.current;
    if (!el) return;

    const ro = new ResizeObserver(checkScroll);
    ro.observe(el);
    window.addEventListener('resize', checkScroll);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', checkScroll);
    };
  }, [categories, checkScroll]);

  const scrollByAmount = (delta: number) => {
    scrollRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <div className="relative flex items-center gap-1.5 w-full min-w-0 select-none">
      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollByAmount(-220)}
          className="shrink-0 w-7 h-7 rounded-xl bg-white dark:bg-neutral-800 border border-black/10 dark:border-white/10 shadow-apple-sm flex items-center justify-center text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
          aria-label="Scroll categories left"
          title="Previous categories"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}

      <div
        ref={scrollRef}
        onScroll={checkScroll}
        className="flex-1 flex items-center gap-1.5 2xl:gap-2 overflow-x-auto pb-1 scrollbar-none min-w-0 flex-nowrap"
      >
        <button
          onClick={() => onSelectCategory(null)}
          className={`apple-button shrink-0 px-3 py-1.5 2xl:px-3.5 2xl:py-2 rounded-xl 2xl:rounded-2xl text-xs font-semibold whitespace-nowrap transition-all shadow-sm ${
            selectedCategoryId === null
              ? 'bg-apple-blue text-white shadow-apple-sm ring-1 ring-apple-blue/20'
              : 'bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 border border-black/10 dark:border-white/10 hover:bg-neutral-50 dark:hover:bg-neutral-700'
          }`}
        >
          <Grid className="w-3.5 h-3.5 mr-1.5 shrink-0" />
          <span>All Items</span>
        </button>

        {categories.map((cat) => {
          const Icon = getCategoryIcon(cat.icon);
          const isSelected = selectedCategoryId === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => onSelectCategory(cat.id)}
              className={`apple-button shrink-0 px-3 py-1.5 2xl:px-3.5 2xl:py-2 rounded-xl 2xl:rounded-2xl text-xs font-semibold whitespace-nowrap transition-all shadow-sm ${
                isSelected
                  ? 'bg-apple-blue text-white shadow-apple-sm ring-1 ring-apple-blue/20'
                  : 'bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 border border-black/10 dark:border-white/10 hover:bg-neutral-50 dark:hover:bg-neutral-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5 mr-1.5 shrink-0" />
              <span>{cat.name}</span>
            </button>
          );
        })}

        {onOpenCatalog && (
          <>
            <div className="h-5 w-px bg-neutral-300 dark:bg-neutral-700 shrink-0 mx-0.5" />
            <button
              onClick={onOpenCatalog}
              className="apple-button shrink-0 px-3 py-1.5 2xl:px-3.5 2xl:py-2 rounded-xl 2xl:rounded-2xl text-xs font-bold text-apple-blue bg-apple-blue/10 hover:bg-apple-blue/20 transition-all whitespace-nowrap"
              title="Add or Edit Menu Items and Categories"
            >
              <Edit3 className="w-3.5 h-3.5 mr-1.5 shrink-0" />
              <span>Edit Catalog</span>
            </button>
          </>
        )}
      </div>

      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollByAmount(220)}
          className="shrink-0 w-7 h-7 rounded-xl bg-white dark:bg-neutral-800 border border-black/10 dark:border-white/10 shadow-apple-sm flex items-center justify-center text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
          aria-label="Scroll categories right"
          title="More categories"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
