import { env } from "../../config/env";

type EmailMessage = { to: string | string[]; subject: string; html: string; text: string };

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]!);
}

export async function sendEmail(message: EmailMessage): Promise<boolean> {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    console.info("[email] skipped: RESEND_API_KEY and EMAIL_FROM are not configured");
    return false;
  }

  const recipients = Array.isArray(message.to) ? [...new Set(message.to.filter(Boolean))] : message.to;
  if (Array.isArray(recipients) && recipients.length === 0) return false;
  if (typeof recipients === "string" && !recipients.trim()) return false;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: recipients,
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
    });
    if (!response.ok) {
      console.error(`[email] provider rejected message (HTTP ${response.status})`);
      return false;
    }
    return true;
  } catch (error) {
    console.error("[email] delivery request failed", error instanceof Error ? error.message : "Unknown error");
    return false;
  }
}

const customerUrl = () => env.CUSTOMER_APP_URL.replace(/\/$/, "");

export async function notifyCustomerQuotationSent(input: {
  email: string;
  customerName: string;
  quotationNumber: string;
  totalPaise: number;
  validUntil: Date | null;
}) {
  const name = escapeHtml(input.customerName || "Customer");
  const number = escapeHtml(input.quotationNumber);
  const total = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(input.totalPaise / 100);
  const validity = input.validUntil
    ? `This quotation is valid until ${input.validUntil.toLocaleDateString("en-IN")}.`
    : "Please review the validity and commercial terms in your account.";
  const link = customerUrl();
  return sendEmail({
    to: input.email,
    subject: `Your VOX One quotation ${input.quotationNumber} is ready`,
    text: `Hello ${input.customerName}, your quotation ${input.quotationNumber} is ready. Total: ${total}. ${validity} Sign in to review it: ${link}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#26372d"><p style="letter-spacing:2px;color:#687968">VOX ONE</p><h2>Your quotation is ready</h2><p>Hello ${name},</p><p>Your price proposal <strong>${number}</strong> is now available for review.</p><p style="font-size:22px;font-weight:bold">${escapeHtml(total)}</p><p>${escapeHtml(validity)}</p><p><a href="${escapeHtml(link)}">Sign in to review and respond</a></p><p style="font-size:12px;color:#788276">This is an independent product concept. Confirm final commercial and tax terms with the team.</p></div>`,
  });
}

export async function notifyTeamQuotationDecision(input: {
  emails: string[];
  customerName: string;
  quotationNumber: string;
  decision: "accepted" | "rejected";
  totalPaise: number;
}) {
  const recipients = [...new Set(input.emails.map(email => email.trim().toLowerCase()).filter(Boolean))];
  if (!recipients.length) return false;
  const customer = escapeHtml(input.customerName || "Customer");
  const number = escapeHtml(input.quotationNumber);
  const decision = input.decision;
  const total = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(input.totalPaise / 100);
  const subject = `${input.quotationNumber} was ${decision} by the customer`;
  return sendEmail({
    to: recipients,
    subject,
    text: `${input.customerName} has ${decision} quotation ${input.quotationNumber} (total ${total}). Sign in to the VOX One employee workspace to review the update.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#26372d"><p style="letter-spacing:2px;color:#687968">VOX ONE · TEAM UPDATE</p><h2>Customer quotation decision</h2><p>${customer} has <strong>${decision}</strong> quotation <strong>${number}</strong>.</p><p>Total: <strong>${escapeHtml(total)}</strong></p><p>Sign in to the employee workspace to review the quotation.</p></div>`,
  });
}
