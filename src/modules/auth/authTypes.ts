import { AuthProvider, Role } from "../../../generated/prisma/client.js";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  isEmailVerified: boolean;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface ForgotPasswordInput {
  email: string;
}

export interface ResetPasswordInput {
  token: string;
  newPassword: string;
}

export interface VerifyEmailInput {
  token: string;
}

export interface AuthTokens {
  token: string;
  refreshToken: string;
}

export interface AuthResult {
  user: AuthUser;
  tokens: AuthTokens;
}

export interface ResendVerificationInput {
  email: string;
}

export interface SocialProfile {
  provider: AuthProvider;
  providerAccountId: string;
  email: string;
  name: string;
  avatar?: string;
}

export interface GoogleLoginInput {
  idToken: string;
}

export interface FacebookLoginInput {
  accessToken: string;
}