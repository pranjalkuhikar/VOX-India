import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../../config/env";
import { User } from "./user.model";
import type { UserRole } from "./auth.types";

const BCRYPT_ROUNDS = 12;

export class AuthError extends Error {
  constructor(public readonly code: string, message: string, public readonly status: number) {
    super(message);
    this.name = "AuthError";
  }
}

function signAccessToken(userId: string, role: UserRole): string {
  return jwt.sign({ role }, env.JWT_ACCESS_SECRET, {
    subject: userId,
    expiresIn: env.JWT_ACCESS_TTL as jwt.SignOptions["expiresIn"],
    issuer: "vox-one-api",
    audience: "vox-one-apps",
  });
}

export async function register(input: { name: string; email: string; password: string }) {
  const existing = await User.exists({ email: input.email });
  if (existing) throw new AuthError("EMAIL_ALREADY_REGISTERED", "An account with this email already exists", 409);

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  let user;
  try {
    user = await User.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: "customer",
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      throw new AuthError("EMAIL_ALREADY_REGISTERED", "An account with this email already exists", 409);
    }
    throw error;
  }

  return {
    accessToken: signAccessToken(user.id, "customer"),
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
}

export async function login(input: { email: string; password: string }) {
  const user = await User.findOne({ email: input.email }).select("+passwordHash");
  if (!user || !user.isActive) {
    throw new AuthError("INVALID_CREDENTIALS", "Email or password is incorrect", 401);
  }

  const matches = await bcrypt.compare(input.password, user.passwordHash);
  if (!matches) throw new AuthError("INVALID_CREDENTIALS", "Email or password is incorrect", 401);

  return {
    accessToken: signAccessToken(user.id, user.role as UserRole),
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
}

export async function provisionUser(input: { name: string; email: string; password: string; role: Exclude<UserRole, "customer"> }) {
  const existing = await User.exists({ email: input.email });
  if (existing) throw new AuthError("EMAIL_ALREADY_REGISTERED", "An account with this email already exists", 409);
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  try {
    const user = await User.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: input.role,
    });
    return { user: { id: user.id, name: user.name, email: user.email, role: user.role } };
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      throw new AuthError("EMAIL_ALREADY_REGISTERED", "An account with this email already exists", 409);
    }
    throw error;
  }
}
