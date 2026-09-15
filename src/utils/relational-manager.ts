/**
 * Sri Mahavishnu Colour Graphicz - Relational ID & Foreign Key Manager
 * Enforces standardized ID generation and referential integrity across Google Sheets tabs.
 */

export const ID_PREFIXES = {
  PRODUCT: "P",
  CATEGORY: "CAT",
  PRODUCT_IMAGE: "IMG",
  CUSTOMER: "C",
  CUSTOMER_ADDRESS: "ADDR",
  ORDER: "ORD",
  ORDER_ITEM: "OITM",
  SALE: "SAL",
  SALE_ITEM: "SITM",
  PURCHASE: "PUR",
  PURCHASE_ITEM: "PITM",
  SUPPLIER: "SUP",
  INVENTORY: "INV",
  INVENTORY_MOVEMENT: "MOV",
  PAYMENT: "PAY",
  SHIPMENT: "SHP",
  TRACKING: "TRK",
  BANNER: "BAN",
} as const;

export type EntityType = keyof typeof ID_PREFIXES;

/**
 * Generate deterministically formatted IDs
 * e.g., generateId('PRODUCT', 1) -> "P00001"
 * e.g., generateId('ORDER_ITEM', 42) -> "OITM000042"
 */
export function generateId(entity: EntityType, sequenceNumber: number): string {
  const prefix = ID_PREFIXES[entity];
  const digits = ["ORDER_ITEM", "SALE_ITEM", "PURCHASE_ITEM", "INVENTORY_MOVEMENT", "TRACKING"].includes(entity)
    ? 6
    : ["CATEGORY", "BANNER"].includes(entity)
    ? 3
    : entity === "SUPPLIER"
    ? 4
    : 5;

  return `${prefix}${String(sequenceNumber).padStart(digits, "0")}`;
}

/**
 * Validates whether an ID strictly conforms to the expected entity prefix and pattern
 */
export function validateEntityId(entity: EntityType, id: string): boolean {
  if (!id || typeof id !== "string") return false;
  const prefix = ID_PREFIXES[entity];
  const regex = new RegExp(`^${prefix}\\d{3,6}$`);
  return regex.test(id);
}

export interface ValidationIssue {
  field: string;
  message: string;
  code: "MISSING_FK" | "INVALID_ID_FORMAT" | "NEGATIVE_QUANTITY" | "INVALID_PRICE";
}

/**
 * Referential Integrity Validator for Order Placement
 */
export function validateOrderIntegrity(order: {
  customer: { id: string; name: string; phone: string };
  items: Array<{ productId: string; quantity: number; unitPrice: number }>;
  knownProductIds: Set<string>;
}): { isValid: boolean; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = [];

  // 1. Customer validation
  if (!order.customer.id || !validateEntityId("CUSTOMER", order.customer.id)) {
    issues.push({
      field: "customer.id",
      message: `Invalid Customer ID format: ${order.customer.id}. Must match C00001 format.`,
      code: "INVALID_ID_FORMAT",
    });
  }

  // 2. Line Items validation
  if (!order.items || order.items.length === 0) {
    issues.push({
      field: "items",
      message: "Order must contain at least 1 line item.",
      code: "MISSING_FK",
    });
  }

  order.items.forEach((item, index) => {
    // Check product ID format
    if (!item.productId || !validateEntityId("PRODUCT", item.productId)) {
      issues.push({
        field: `items[${index}].productId`,
        message: `Invalid Product ID: ${item.productId}. Must match P00001 format.`,
        code: "INVALID_ID_FORMAT",
      });
    } else if (!order.knownProductIds.has(item.productId)) {
      issues.push({
        field: `items[${index}].productId`,
        message: `Referenced product_id ${item.productId} does not exist in master Products sheet.`,
        code: "MISSING_FK",
      });
    }

    // Check quantity
    if (!item.quantity || item.quantity <= 0) {
      issues.push({
        field: `items[${index}].quantity`,
        message: `Quantity for item ${item.productId} must be greater than 0.`,
        code: "NEGATIVE_QUANTITY",
      });
    }

    // Check unit price
    if (typeof item.unitPrice !== "number" || item.unitPrice < 0) {
      issues.push({
        field: `items[${index}].unitPrice`,
        message: `Unit price for item ${item.productId} cannot be negative.`,
        code: "INVALID_PRICE",
      });
    }
  });

  return {
    isValid: issues.length === 0,
    issues,
  };
}
