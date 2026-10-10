export type AppRoleName = "Monitor" | "Supervisor";

export type AuthRole = {
  id?: number | string;
  rolName: AppRoleName | string;
};

export type LoginUser = {
  id: number;
  name: string;
  email?: string;
  image?: string;
  employeeCode?: string;
  deleted?: boolean;
  rol?: AuthRole;
  roleName?: AppRoleName | string;
  passwordConfigured?: boolean;
};

export type AuthenticatedUser = LoginUser & {
  roleName: AppRoleName;
};

export type AuthSession = {
  version: 1;
  reportToken: string;
  reportTokenExpiresAt: string;
  user: AuthenticatedUser;
  authenticatedAt: string;
  expiresAt: string;
  shiftEndsAt?: string;
};
