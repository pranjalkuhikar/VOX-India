# Product catalogue API

Base path: `/api/v1/products`

## Public catalogue

`GET /api/v1/products?q=oak&category=interior-panels&page=1&limit=12`

- Only products with `status: "active"` are returned.
- Search checks product name, description, SKU, material and finish.
- Categories: `exterior-cladding`, `interior-panels`, `decking`, `other`.
- Pagination defaults to page 1 and 12 items; maximum page size is 50.

`GET /api/v1/products/:slug` returns one active product.

## Create a product

`POST /api/v1/products`

Requires a Bearer token for an `admin` or `manager` account.

```json
{
  "name": "Natural Oak Wall Panel",
  "sku": "OAK-001",
  "category": "interior-panels",
  "description": "A durable decorative wall panel with a natural oak finish.",
  "material": "Composite panel",
  "finish": "Natural oak",
  "images": ["https://cdn.example.com/products/oak-panel.jpg"],
  "pricePaise": 249900,
  "status": "draft"
}
```

Prices are stored as integer paise to avoid floating-point currency errors. The example value is ₹2,499.00. Draft products are not visible in the public catalogue. Change status to `active` only after product details are approved.

## Update a product

`PATCH /api/v1/products/:id`

Requires an `admin` or `manager` token. Send only the fields to change. The server validates the product ID and request body.

## Data and privacy

Do not enter real VOX India product data, images, prices or customer information until the appropriate business stakeholders authorize their use. The current UI is a product concept.
