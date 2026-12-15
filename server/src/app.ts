import cors from "cors";
import express from "express";
import helmet from "helmet";
import { allowedOrigins } from "./config/env";
import { errorHandler } from "./middleware/error-handler";
import { authRouter } from "./modules/auth/auth.routes";
import { healthRouter } from "./modules/health/health.routes";
import { leadRouter } from "./modules/leads/lead.routes";
import { productRouter } from "./modules/products/product.routes";
import { quotationRouter } from "./modules/quotations/quotation.routes";
import { customerQuotationRouter } from "./modules/quotations/customer-quotation.routes";
import { notificationRouter } from "./modules/notifications/notification.routes";
import { analyticsRouter } from "./modules/analytics/analytics.routes";
import { dealerRouter } from "./modules/dealers/dealer.routes";
import { orderRouter } from "./modules/orders/order.routes";
import { inventoryRouter } from "./modules/inventory/inventory.routes";
import { customerEnquiryRouter } from "./modules/customer/customer-enquiry.routes";
import { customerProjectRouter } from "./modules/customer/customer-project.routes";
import { auditRouter } from "./modules/audit/audit.routes";
import { auditEmployeeActions } from "./modules/audit/audit.middleware";

export const app = express();

// The API is deployed behind one trusted Nginx reverse-proxy hop.
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by CORS"));
  },
  credentials: true,
}));
app.use(express.json({ limit: "1mb" }));
app.use(auditEmployeeActions);
app.use("/api/v1/health", healthRouter);
app.use("/api/v1/audit-logs", auditRouter);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/products", productRouter);
app.use("/api/v1/leads", leadRouter);
app.use("/api/v1/quotations", quotationRouter);
app.use("/api/v1/customer/quotations", customerQuotationRouter);
app.use("/api/v1/customer/enquiries", customerEnquiryRouter);
app.use("/api/v1/customer/projects", customerProjectRouter);
app.use("/api/v1/notifications", notificationRouter);
app.use("/api/v1/analytics", analyticsRouter);
app.use("/api/v1/dealers", dealerRouter);
app.use("/api/v1/orders", orderRouter);
app.use("/api/v1/inventory", inventoryRouter);
app.use((req, res) => {
  res.status(404).json({
    error: { code: "ROUTE_NOT_FOUND", message: `No route for ${req.method} ${req.path}` },
  });
});
app.use(errorHandler);
