export type UserRole = "customer" | "sales" | "operations" | "dealer" | "manager" | "admin";

export interface ApiError {
  error: {
    code: string;
    message: string;
    requestId?: string;
  };
}

export interface PageResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface ProductSummary {
  id: string;
  name: string;
  category: string;
  description?: string;
  imageUrl?: string;
  isActive: boolean;
}

export type LeadStatus =
  | "new"
  | "contacted"
  | "qualified"
  | "quotation"
  | "won"
  | "lost";

export interface LeadSummary {
  id: string;
  customerName: string;
  status: LeadStatus;
  assignedTo?: string;
  updatedAt: string;
}
