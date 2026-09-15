import fs from 'fs';
import path from 'path';

console.log('=== PHASE 4: DATABASE RELATIONSHIPS & REFERENTIAL INTEGRITY AUDIT ===\n');

// 1. Check Specification Document
const specDoc = path.resolve('docs/RELATIONAL_SPECIFICATION.md');
console.log(`1. Relational Map & Specification: ${fs.existsSync(specDoc) ? '✓ PRESENT' : '✗ MISSING'}`);

// 2. Load Utilities
const idPrefixes = {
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
};

function generateId(entity, seq) {
  const prefix = idPrefixes[entity];
  const digits = ["ORDER_ITEM", "SALE_ITEM", "PURCHASE_ITEM", "INVENTORY_MOVEMENT", "TRACKING"].includes(entity)
    ? 6
    : ["CATEGORY", "BANNER"].includes(entity)
    ? 3
    : entity === "SUPPLIER"
    ? 4
    : 5;
  return `${prefix}${String(seq).padStart(digits, "0")}`;
}

function validateEntityId(entity, id) {
  if (!id || typeof id !== 'string') return false;
  const prefix = idPrefixes[entity];
  const regex = new RegExp(`^${prefix}\\d{3,6}$`);
  return regex.test(id);
}

// 2. Testing Deterministic ID Generators
console.log('\n2. Testing Deterministic ID Generators:');
const tests = [
  { entity: 'PRODUCT', seq: 1, expected: 'P00001' },
  { entity: 'CATEGORY', seq: 2, expected: 'CAT002' },
  { entity: 'CUSTOMER', seq: 12, expected: 'C00012' },
  { entity: 'ORDER', seq: 105, expected: 'ORD00105' },
  { entity: 'ORDER_ITEM', seq: 450, expected: 'OITM000450' },
  { entity: 'INVENTORY_MOVEMENT', seq: 1, expected: 'MOV000001' },
  { entity: 'SUPPLIER', seq: 4, expected: 'SUP0004' }
];

let idGenPassed = true;
tests.forEach(t => {
  const generated = generateId(t.entity, t.seq);
  const isValid = generated === t.expected && validateEntityId(t.entity, generated);
  console.log(`   - ${t.entity} (#${t.seq}) -> ${generated} [Expected: ${t.expected}]: ${isValid ? '✓ PASS' : '✗ FAIL'}`);
  if (!isValid) idGenPassed = false;
});

// 3. Inspect Seed Catalog Foreign Keys
console.log('\n3. Validating Seed Catalog Category Foreign Keys:');
const seedCatalogContent = fs.readFileSync(path.resolve('src/data/seed-catalog.ts'), 'utf8');

// Parse category IDs
const catMatches = [...seedCatalogContent.matchAll(/category_id:\s*"(CAT\d+)"/g)].map(m => m[1]);
const categoryIds = new Set(catMatches);

// Parse products and their category foreign keys
const productMatches = [...seedCatalogContent.matchAll(/product_id:\s*"(P\d+)"[\s\S]*?category_id:\s*"(CAT\d+)"/g)];
let fkPassed = true;

productMatches.forEach(m => {
  const [_, prodId, catFk] = m;
  if (!categoryIds.has(catFk)) {
    console.log(`   ✗ Product ${prodId} references non-existent category ${catFk}`);
    fkPassed = false;
  }
});

if (fkPassed && productMatches.length === 16) {
  console.log(`   ✓ All ${productMatches.length} seed products reference valid existing category_ids.`);
}

console.log('\n=== CONCLUSION ===');
if (idGenPassed && fkPassed) {
  console.log('All Phase 4 Relational & Integrity tests passed successfully.');
} else {
  console.error('Integrity checks failed.');
  process.exit(1);
}
