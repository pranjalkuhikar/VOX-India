# Quotations API

All routes use the `/api/v1/quotations` prefix and require a bearer access token.

## Permissions

- **Sales:** create quotations for leads assigned to their account; list, read and update status only for quotations linked to their assigned leads.
- **Manager / admin:** create, list, read and update quotations across the workspace.
- **Operations:** read quotation lists and details.
- **Customer / dealer:** no access to these staff endpoints.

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

Email delivery, discount handling and approval workflows and a customer-facing quote acceptance flow are not implemented. PDF export uses the browser print dialog (choose Save as PDF); it is not a digitally signed or tax-validated invoice. This is an independent product concept, not connected to VOX India production systems. Use approved test data only.
