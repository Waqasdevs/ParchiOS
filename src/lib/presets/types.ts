import type {
  Category,
  Employee,
  MenuItem,
  Order,
  RestaurantSettings,
  Shift,
  StockItem,
  Table,
} from '@/types';

export interface DemoPreset {
  slug: string;
  dbName: string;
  tokenPrefix: string;
  sandboxOnly: boolean;
  hideBackToOverview?: boolean;
  hideTopBanner?: boolean;
  themeKey?: string;
  logoUrl?: string;
  brandTitle?: string;
  bannerTitle: string;
  bannerSubtitle: string;
  bannerTag?: string;
  sidebarSubtitle: string;
  badgeText: string;
  settings: RestaurantSettings;
  categories: Category[];
  menuItems: MenuItem[];
  stock: StockItem[];
  tables: Table[];
  employees: Employee[];
  initialShift: Shift;
  sampleOrders: Order[];
}
