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

export interface CategoryItem {
  id: string;
  name: string;
  description: string | null;
}

export interface CategoriesListResponse {
  categories: CategoryItem[];
}

export interface ProductDto {
  id: string;
  name: string;
  sku: string;
  description: string | null;
  categoryId: string;
  categoryName: string | null;
  sellingPrice: string;
  currentStock: number;
  minimumStock: number;
  isActive: boolean;
  isLowStock: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedProductsResponse {
  items: ProductDto[];
  pagination: PaginationMeta;
}

export interface ProductRecentMovement {
  id: string;
  movementType: MovementType;
  quantity: number;
  previousStock: number;
  resultingStock: number;
  reason: string;
  referenceId: string | null;
  userName: string | null;
  createdAt: string;
}

export interface ProductDetailResponse {
  product: ProductDto;
  recentMovements: ProductRecentMovement[];
}

export interface ProductStatusResponse {
  product: ProductDto;
}

export interface CreateProductPayload {
  name: string;
  sku: string;
  description: string | null;
  categoryId: string;
  sellingPrice: string;
  minimumStock: number;
  isActive: boolean;
}

export interface UpdateProductPayload {
  name: string;
  sku: string;
  description: string | null;
  categoryId: string;
  sellingPrice: string;
  minimumStock: number;
}

export interface ProductMutationResponse {
  product: ProductDto;
}

export interface InventoryMovementItem {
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

export interface PaginatedMovementsResponse {
  items: InventoryMovementItem[];
  pagination: PaginationMeta;
}

export interface AdjustStockPayload {
  productId: string;
  type: 'IN' | 'OUT';
  quantity: number;
  reason: string;
}

export interface AdjustStockResponse {
  movement: Omit<InventoryMovementItem, 'productName' | 'productSku' | 'userName' | 'userRole'>;
  product: {
    id: string;
    name: string;
    sku: string;
    currentStock: number;
    minimumStock: number;
    isLowStock: boolean;
  };
}

export type SaleStatus = 'COMPLETED' | 'CANCELLED';

export interface SaleListItem {
  id: string;
  saleNumber: string;
  status: SaleStatus;
  totalAmount: string;
  createdById: string;
  createdByName: string | null;
  cancelledById: string | null;
  cancelReason: string | null;
  cancelledAt: string | null;
  createdAt: string;
  itemCount: number;
}

export interface SaleRecord {
  id: string;
  saleNumber: string;
  status: SaleStatus;
  totalAmount: string;
  createdById: string;
  createdByName: string | null;
  cancelledById: string | null;
  cancelReason: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SaleItemDto {
  id: string;
  productId: string;
  productName: string | null;
  productSku: string | null;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
}

export interface PaginatedSalesResponse {
  items: SaleListItem[];
  pagination: PaginationMeta;
}

export interface SaleDetailResponse {
  sale: SaleRecord;
  items: SaleItemDto[];
}

export interface CreateSalePayload {
  items: Array<{ productId: string; quantity: number }>;
}

export interface CancelSalePayload {
  reason?: string;
}

export interface CancelSaleResponse {
  sale: Omit<SaleRecord, 'createdByName'>;
}
