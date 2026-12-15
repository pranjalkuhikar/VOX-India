# Quotations API

All routes use the `/api/v1/quotations` prefix and require a bearer access token.

## Permissions

- **Sales:** create quotations for leads assigned to their account; list, read and update status only for quotations linked to their assigned leads.
- **Manager / admin:** create, list, read and update quotations across the workspace.
- **Operations:** read quotation lists and details.
- **Customer / dealer:** no access to these staff endpoints. Customers use the separate customer quotation endpoints below.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/` | Paginated list; optional `status`, `leadId`, `page`, `limit` |
| POST | `/` | Create a draft quotation from active catalogue products |
| GET | `/:id` | Read one quotation |
| PATCH | `/:id/status` | Move a draft to sent, or a sent quotation to accepted, rejected or expired |
| POST | `/:id/revisions` | Save the current version and create a new draft revision |

## Create a quotation

```http
POST /api/v1/quotations
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "leadId": "507f1f77bcf86cd799439011",
  "items": [
    { "productId": "507f1f77bcf86cd799439012", "quantity": 2 }
  ],
  "taxRateBps": 1800,
  "validUntil": "2027-01-10T09:00:00.000Z",
  "notes": "Price valid until the stated date."
}
```

The API snapshots product name, SKU and current catalogue price at creation time. Clients cannot submit their own unit prices. All money is stored in integer paise; tax is supplied as basis points (1800 = 18%) and calculated on the server. The tax rate is configurable and defaults to zero; confirm the correct tax treatment with finance before using real quotations.

Quotation numbers use a unique `VOX-YYYY-XXXXXXXX` format. New quotations start as drafts. Status transitions are restricted: draft → sent → accepted/rejected/expired. Revisions can be created from draft or sent quotations. The previous line items, totals, tax, validity and notes are saved as a numbered snapshot. The new revision uses current active catalogue prices and returns to draft status. Accepted, rejected and expired quotations cannot be revised.

## Current limitations

Email delivery is optional and uses Resend when configured. Customer email is sent when staff mark a quotation as sent; assigned staff and the quotation creator are notified when the customer accepts or rejects. Delivery is best-effort and does not roll back a quotation status change. Discount handling and approval workflows remain outside this version. PDF export uses the browser print dialog (choose Save as PDF); it is not a digitally signed or tax-validated invoice. This is an independent product concept, not connected to VOX India production systems. Use approved test data only.

## Customer quotation access

Customer routes use the `/api/v1/customer/quotations` prefix and require a customer access token. The signed-in customer's account email is matched to lead email addresses; only quotations attached to those leads are returned. Draft quotations are never exposed to customers.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/customer/quotations` | List sent and decided quotations linked to the customer's email |
| GET | `/api/v1/customer/quotations/:id` | Read one of the customer's quotations |
| PATCH | `/api/v1/customer/quotations/:id/decision` | Accept or reject a sent quotation |

Decision body: `{ "decision": "accepted" }` or `{ "decision": "rejected" }`. The API only changes quotations currently in `sent` status, records the decision timestamp and customer account, and uses an atomic conditional update to prevent a second conflicting decision. The customer must register or sign in with the same email address recorded on their lead. Customer decisions are sent to the assigned team members by email when transactional email is configured. The workflow does not create a legally binding contract.


## Transactional email notifications

Email is disabled unless both `RESEND_API_KEY` and `EMAIL_FROM` are configured on the API server. Verify the sender domain in Resend before using a production sender address. Configure `CUSTOMER_APP_URL` so customer email buttons open the correct customer portal.

- When staff move a quotation from draft to sent, the customer email on the linked lead receives a review notification.
- When the customer accepts or rejects a sent quotation, the lead's assigned staff member and quotation creator receive a decision notification.
- Email delivery is best-effort. Provider/network errors are logged without exposing recipient addresses or API credentials and do not undo the saved business action.
- This implementation does not include retries, delivery webhooks, bounce tracking, or an in-app notification inbox. Do not use real customer addresses until the sender domain and privacy/compliance requirements have been approved.


## Employee in-app notifications

Staff users (`sales`, `operations`, `manager`, `admin`) can use the authenticated `/api/v1/notifications` endpoints. Each notification is scoped to its recipient account.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/notifications?page=1&limit=20` | List the signed-in user's notifications and unread count |
| PATCH | `/api/v1/notifications/:id/read` | Mark one owned notification as read |
| PATCH | `/api/v1/notifications/read-all` | Mark all of the signed-in user's notifications as read |

Quotation notifications are created when a quotation is sent to a customer and when a customer accepts or rejects it. The employee workspace refreshes the notification list every 30 seconds while open. This initial version does not include push notifications, real-time sockets, email delivery retries, or scheduled follow-up reminders.
