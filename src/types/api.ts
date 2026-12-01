export type UserRole = 'ADMIN' | 'STAFF';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

export interface MeResponse {
  user: AuthUser;
}

export interface BackendErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

export type MovementType = 'ADJUSTMENT_IN' | 'ADJUSTMENT_OUT' | 'SALE' | 'SALE_CANCEL';

export interface DashboardProductsStats {
  totalProducts: number;
  activeProducts: number;
  inactiveProducts: number;
  lowStockCount: number;
  totalStockUnits: string;
  estimatedRetailValue: string;
}

export interface DashboardLowStockProduct {
  id: string;
  name: string;
  sku: string;
  currentStock: number;
  minimumStock: number;
  isActive: boolean;
  categoryName: string | null;
}

export interface DashboardCategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  productCount: number;
  totalStock: string;
}

export interface DashboardSalesStats {
  completedCount: number;
  cancelledCount: number;
  totalRevenue: string;
}

export interface DashboardMovementItem {
  id: string;
  productId: string;
  productName: string | null;
  productSku: string | null;
  movementType: MovementType;
  quantity: number;
  previousStock: number;
  resultingStock: number;
  reason: string;
  referenceId: string | null;
  userId: string;
  userName: string | null;
  userRole: UserRole | null;
  createdAt: string;
}

export interface DashboardSummaryResponse {
  products: DashboardProductsStats;
  lowStockProducts: DashboardLowStockProduct[];
  categoryBreakdown: DashboardCategoryBreakdownItem[];
  sales: DashboardSalesStats;
  recentMovements: DashboardMovementItem[];
}
