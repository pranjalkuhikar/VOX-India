export const USER_ROLES = ["customer", "sales", "operations", "dealer", "manager", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
  sid?: string;
}
