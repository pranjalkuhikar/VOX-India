import { Router } from "express";
import rateLimit from "express-rate-limit";
import { requireAuth, requireRoles } from "./auth.middleware";
import { login, provisionUser, register } from "./auth.service";
import { loginSchema, provisionUserSchema, registerSchema } from "./auth.validation";
import { User } from "./user.model";

export const authRouter = Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: { code: "TOO_MANY_ATTEMPTS", message: "Too many sign-in attempts. Please try again later." } },
});

authRouter.post("/register", authLimiter, async (req, res, next) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Please check the registration details", details: parsed.error.flatten().fieldErrors } });
    return;
  }
  try {
    const result = await register(parsed.data);
    res.status(201).json({ data: result });
  } catch (error) { next(error); }
});

authRouter.post("/login", authLimiter, async (req, res, next) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Please provide a valid email and password" } });
    return;
  }
  try {
    const result = await login(parsed.data);
    res.status(200).json({ data: result });
  } catch (error) { next(error); }
});

authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.auth!.sub).select("name email role isActive");
    if (!user || !user.isActive) {
      res.status(401).json({ error: { code: "ACCOUNT_UNAVAILABLE", message: "This account is unavailable" } });
      return;
    }
    res.status(200).json({ data: { user: { id: user.id, name: user.name, email: user.email, role: user.role } } });
  } catch (error) { next(error); }
});

authRouter.post("/users", requireAuth, requireRoles("admin"), async (req, res, next) => {
  const parsed = provisionUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Please check the new team account details", details: parsed.error.flatten().fieldErrors } });
    return;
  }
  try {
    const result = await provisionUser(parsed.data);
    res.status(201).json({ data: result });
  } catch (error) { next(error); }
});
