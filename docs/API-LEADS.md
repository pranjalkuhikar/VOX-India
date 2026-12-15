# Leads API

All endpoints use the `/api/v1/leads` prefix and require a bearer access token.

## Roles

- **Sales:** create leads, view and update only leads assigned to their own account, and add activity notes.
- **Manager / admin:** view all leads, create leads, assign leads to active sales, update lead details and add activity notes.
- **Operations:** read the lead list and individual leads. They cannot create or change leads.
- **Customer / dealer:** no access to these staff endpoints.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/` | Paginated list; supports `q`, `status`, `assignedTo`, `page`, `limit` |
| POST | `/` | Create a lead |
| GET | `/:id` | Read one lead |
| PATCH | `/:id` | Update lead fields and status |
| POST | `/:id/activities` | Add a follow-up activity note |

## Lead fields

A lead stores customer name, email, phone, company, source, product interest, assigned team member, status, priority, next follow-up date, notes, creator, activity history and timestamps.

Statuses: `new`, `contacted`, `qualified`, `quotation`, `won`, `lost`.

Priorities: `low`, `normal`, `high`, `urgent`.

## Example

```http
POST /api/v1/leads
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "customerName": "Aarav Mehta",
  "email": "aarav@example.com",
  "phone": "+91 9000000000",
  "interest": "Exterior cladding",
  "priority": "high",
  "nextFollowUpAt": "2027-01-10T09:00:00.000Z"
}
```

Sales users are always assigned their own new leads. Managers and admins may pass an `assignedTo` user ID. Only active sales, manager or admin accounts can receive an assignment.

List responses use `data.items`, `data.page`, `data.pageSize` and `data.total`. Sales list queries are always scoped to the signed-in user, even if an `assignedTo` filter is supplied.

## Current limitations

This is an initial lead workflow. Email/SMS reminders, automated follow-up notifications, bulk assignment, lead import/export, advanced reporting and a dedicated lead detail page are not implemented yet. Use approved test data only; this project is an independent concept and is not connected to VOX India production systems.
