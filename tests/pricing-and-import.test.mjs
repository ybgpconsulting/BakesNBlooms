import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatWeightPricesString,
  getLowestPrice,
  getLowestWeightOption,
  getWeightPrice,
  hasMultipleWeightPrices,
  parseWeightPricesString,
} from '../src/utils/productPricing.ts';
import {
  cleanBooleanValue,
  cleanImageUrls,
  cleanPriceNumber,
  cleanWeightOptions,
  normalizeForMatch,
  parseCsvMenu,
  parseCsvRows,
  parseJsonMenu,
  slugify,
  validateAndMatchImportItems,
} from '../src/utils/menuParser.ts';
import {
  generateWhatsAppUrl,
  normalizeWhatsAppNumber,
  safeCtaUrl,
  safeExternalUrl,
  safeImageUrl,
} from '../src/utils/urls.ts';

const baseProduct = {
  id: 'prod-1',
  name: 'Truffle Cake',
  slug: 'truffle-cake',
  description: 'Rich chocolate',
  price: 599,
  oldPrice: 699,
  categoryId: 'cat-cakes',
  categoryName: 'Cakes',
  categorySlug: 'cakes',
  images: [],
  featured: false,
  bestseller: false,
  available: true,
  displayOrder: 1,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const withVariants = {
  ...baseProduct,
  weightOptions: ['1kg', '500g', '2kg'],
  weightPrices: [
    { weight: '1kg', price: 999, oldPrice: 1199 },
    { weight: '500g', price: 549, oldPrice: 649 },
    { weight: '2kg', price: 1899 },
  ],
};

// ---------------------------------------------------------------------------
// Pricing
// ---------------------------------------------------------------------------

test('getLowestPrice returns the cheapest variant with its own old price', () => {
  assert.deepEqual(getLowestPrice(withVariants), { price: 549, oldPrice: 649 });
  assert.deepEqual(getLowestPrice(baseProduct), { price: 599, oldPrice: 699 });
  assert.deepEqual(getLowestPrice({ ...baseProduct, weightPrices: [] }), { price: 599, oldPrice: 699 });
});

test('getLowestWeightOption picks the cheapest variant, else the first listed weight', () => {
  assert.equal(getLowestWeightOption(withVariants), '500g');
  assert.equal(getLowestWeightOption({ ...baseProduct, weightOptions: ['1kg', '2kg'] }), '1kg');
  assert.equal(getLowestWeightOption(baseProduct), undefined);
});

test('getWeightPrice matches weights case-insensitively and falls back to the lowest variant', () => {
  assert.deepEqual(getWeightPrice(withVariants, ' 1KG '), { price: 999, oldPrice: 1199 });
  assert.deepEqual(getWeightPrice(withVariants, '3kg'), { price: 549, oldPrice: 649 });
  assert.deepEqual(getWeightPrice(withVariants), { price: 549, oldPrice: 649 });
  assert.deepEqual(getWeightPrice(baseProduct, '1kg'), { price: 599, oldPrice: 699 });
});

test('hasMultipleWeightPrices needs at least two variants', () => {
  assert.equal(hasMultipleWeightPrices(withVariants), true);
  assert.equal(hasMultipleWeightPrices({ ...baseProduct, weightPrices: [{ weight: '1kg', price: 900 }] }), false);
  assert.equal(hasMultipleWeightPrices(baseProduct), false);
});

test('parseWeightPricesString reads the documented text formats', () => {
  assert.deepEqual(parseWeightPricesString('500g: 500, 1kg: 900, 2kg: 1700'), [
    { weight: '500g', price: 500, oldPrice: undefined },
    { weight: '1kg', price: 900, oldPrice: undefined },
    { weight: '2kg', price: 1700, oldPrice: undefined },
  ]);
  assert.deepEqual(parseWeightPricesString('500gm - ₹500 | 1kg - ₹900'), [
    { weight: '500gm', price: 500, oldPrice: undefined },
    { weight: '1kg', price: 900, oldPrice: undefined },
  ]);
  assert.deepEqual(parseWeightPricesString('500g:500:600'), [{ weight: '500g', price: 500, oldPrice: 600 }]);
  assert.deepEqual(parseWeightPricesString('1kg = Rs. 850'), [{ weight: '1kg', price: 850, oldPrice: undefined }]);
});

test('parseWeightPricesString keeps decimal prices intact', () => {
  assert.deepEqual(parseWeightPricesString('1kg: 999.50'), [{ weight: '1kg', price: 999.5, oldPrice: undefined }]);
  assert.deepEqual(parseWeightPricesString('500g: Rs. 449.99'), [{ weight: '500g', price: 449.99, oldPrice: undefined }]);
});

test('parseWeightPricesString drops old prices that are not higher than the price', () => {
  assert.deepEqual(parseWeightPricesString('1kg:900:800'), [{ weight: '1kg', price: 900, oldPrice: undefined }]);
  assert.deepEqual(parseWeightPricesString([{ weight: '1kg', price: 900, oldPrice: 900 }]), [
    { weight: '1kg', price: 900, oldPrice: undefined },
  ]);
});

test('parseWeightPricesString uses the fallback price for bare weights and rejects junk', () => {
  assert.deepEqual(parseWeightPricesString('500g, 1kg', 650), [
    { weight: '500g', price: 650 },
    { weight: '1kg', price: 650 },
  ]);
  assert.equal(parseWeightPricesString('500g, 1kg'), undefined);
  assert.equal(parseWeightPricesString(''), undefined);
  assert.equal(parseWeightPricesString(null), undefined);
  assert.equal(parseWeightPricesString([{ weight: '', price: 10 }, { weight: '1kg', price: 'abc' }]), undefined);
});

test('formatWeightPricesString round-trips through the parser', () => {
  const formatted = formatWeightPricesString(withVariants.weightPrices);
  assert.equal(formatted, '1kg: 999:1199, 500g: 549:649, 2kg: 1899');
  assert.deepEqual(
    parseWeightPricesString(formatted).map(({ weight, price, oldPrice }) => ({ weight, price, oldPrice })),
    withVariants.weightPrices.map(({ weight, price, oldPrice }) => ({ weight, price, oldPrice })),
  );
  assert.equal(formatWeightPricesString([]), '');
  assert.equal(formatWeightPricesString(undefined), '');
});

// ---------------------------------------------------------------------------
// Menu import parsing
// ---------------------------------------------------------------------------

test('parseCsvRows handles quotes, escaped quotes, embedded newlines, BOM and CRLF', () => {
  const csv = '\uFEFFName,Description,Price\r\n"Red Velvet, Large","Says ""Happy\nBirthday""",1299\r\nPlain,,450';
  assert.deepEqual(parseCsvRows(csv), [
    ['Name', 'Description', 'Price'],
    ['Red Velvet, Large', 'Says "Happy\nBirthday"', '1299'],
    ['Plain', '', '450'],
  ]);
});

test('parseCsvRows auto-detects semicolon and tab delimiters', () => {
  assert.deepEqual(parseCsvRows('Name;Price\nCake;500'), [['Name', 'Price'], ['Cake', '500']]);
  assert.deepEqual(parseCsvRows('Name\tPrice\nCake\t500'), [['Name', 'Price'], ['Cake', '500']]);
  assert.deepEqual(parseCsvRows('   '), []);
});

test('parseCsvMenu maps recognised headers and skips blank rows', () => {
  const items = parseCsvMenu('Category,Name,Price,Old Price,SKU\nCakes,Black Forest,650,750,BF-1\n,,,,\nFlowers,Rose Bunch,499,,');
  assert.equal(items.length, 2);
  assert.equal(items[0].name, 'Black Forest');
  assert.equal(items[0].category, 'Cakes');
  assert.equal(items[0].price, '650');
  assert.equal(items[0].oldPrice, '750');
  assert.equal(items[0].sku, 'BF-1');
  assert.equal(items[1].category, 'Flowers');
  assert.equal(items[1].sku, undefined);
});

test('parseCsvMenu rejects files without a data row or recognisable columns', () => {
  assert.throws(() => parseCsvMenu('Name,Price'), /header row and at least one data row/);
  assert.throws(() => parseCsvMenu('Foo,Bar\n1,2'), /Could not identify required columns/);
});

test('parseJsonMenu accepts arrays and wrapped arrays, and reports bad input', () => {
  assert.equal(parseJsonMenu('[{"name":"Cake","price":500}]')[0].name, 'Cake');
  assert.equal(parseJsonMenu('{"products":[{"name":"A","price":1}]}').length, 1);
  assert.equal(parseJsonMenu('{"items":[{"name":"B","price":2}]}')[0].name, 'B');
  assert.equal(parseJsonMenu('[{"name":"Cake","price":500}]')[0].category, 'Cakes');
  assert.throws(() => parseJsonMenu('{not json'), /Invalid JSON syntax/);
  assert.throws(() => parseJsonMenu('[]'), /no items/);
  assert.throws(() => parseJsonMenu('{"other":[]}'), /must be an array/);
  assert.throws(() => parseJsonMenu('[1]'), /index 0 is not a valid JSON object/);
});

test('cleanPriceNumber strips currency symbols, separators and the /- suffix', () => {
  assert.equal(cleanPriceNumber('₹1,299/-'), 1299);
  assert.equal(cleanPriceNumber('Rs. 450'), 450);
  assert.equal(cleanPriceNumber('INR 2,000.50'), 2000.5);
  assert.equal(cleanPriceNumber(799), 799);
  assert.equal(cleanPriceNumber('abc'), null);
  assert.equal(cleanPriceNumber(Number.NaN), null);
  assert.equal(cleanPriceNumber(undefined), null);
});

test('cleanBooleanValue understands common stock words and defaults to available', () => {
  for (const value of [true, 1, 'yes', 'In Stock', 'active']) assert.equal(cleanBooleanValue(value), true);
  for (const value of [false, 0, 'no', 'out_of_stock', 'Unavailable']) assert.equal(cleanBooleanValue(value), false);
  assert.equal(cleanBooleanValue('maybe'), true);
});

test('cleanImageUrls keeps only http(s) and /media URLs and never adds a fallback by default', () => {
  assert.deepEqual(
    cleanImageUrls('https://a.test/1.jpg, javascript:alert(1) | /media/products/x.jpg; ftp://b.test/2.jpg'),
    ['https://a.test/1.jpg', '/media/products/x.jpg'],
  );
  assert.deepEqual(cleanImageUrls(''), []);
  assert.equal(cleanImageUrls('', { allowGenericFallback: true, categorySlug: 'cakes' }).length, 1);
});

test('cleanWeightOptions splits lists and returns undefined when empty', () => {
  assert.deepEqual(cleanWeightOptions('500g, 1kg | 2kg'), ['500g', '1kg', '2kg']);
  assert.deepEqual(cleanWeightOptions([' 1kg ', '']), ['1kg']);
  assert.equal(cleanWeightOptions(' '), undefined);
});

test('slugify and normalizeForMatch produce stable keys', () => {
  assert.equal(slugify('  Red Velvet & Cream Cake! '), 'red-velvet-cream-cake');
  assert.equal(slugify('!!!'), 'item');
  assert.equal(normalizeForMatch('  Red   Velvet, Cake. '), 'red velvet cake');
});

test('validateAndMatchImportItems flags invalid rows, duplicates and new categories', () => {
  const existingCategories = [{ id: 'cat-cakes', name: 'Cakes', slug: 'cakes', description: '', image: '', displayOrder: 1 }];
  const existingProducts = [{ ...baseProduct, sku: 'TRUF-1' }];
  const { items, summary } = validateAndMatchImportItems(
    [
      { category: 'Cakes', name: 'Mango Gateau', price: '650', images: 'https://a.test/m.jpg' },
      { category: 'cakes', name: 'truffle cake', price: '700', images: 'https://a.test/t.jpg' },
      { category: 'Cakes', name: 'Anything', price: '500', sku: 'TRUF-1', images: 'https://a.test/x.jpg' },
      { category: 'Cakes', name: '', price: '650' },
      { category: 'Cakes', name: 'Free Cake', price: '0' },
      { category: 'Hampers', name: 'Festive Box', price: '1,499', images: 'https://a.test/h.jpg' },
    ],
    existingProducts,
    existingCategories,
  );

  assert.deepEqual(items.map((item) => item.status), ['valid_new', 'duplicate', 'duplicate', 'invalid', 'invalid', 'valid_new']);
  assert.equal(items[1].duplicateMatchType, 'name_category');
  assert.equal(items[2].duplicateMatchType, 'sku');
  assert.ok(items[3].errors.some((message) => /name is required/i.test(message)));
  assert.ok(items[4].errors.some((message) => /greater than 0/i.test(message)));
  assert.equal(items[5].price, 1499);
  assert.equal(items[5].isNewCategory, true);
  assert.equal(items[0].categoryId, 'cat-cakes');
  assert.equal(summary.total, 6);
  assert.equal(summary.invalidCount, 2);
  assert.equal(summary.duplicateCount, 2);
  assert.deepEqual(summary.newCategories.map((category) => category.id), ['cat-hampers']);
});

// ---------------------------------------------------------------------------
// URL safety and WhatsApp links
// ---------------------------------------------------------------------------

test('URL helpers reject script and protocol-relative URLs', () => {
  assert.equal(safeExternalUrl('javascript:alert(1)'), '');
  assert.equal(safeExternalUrl('https://example.com/a'), 'https://example.com/a');
  assert.equal(safeImageUrl('//evil.test/x.png'), '');
  assert.equal(safeImageUrl('/media/products/x.jpg'), '/media/products/x.jpg');
  assert.equal(safeImageUrl('data:image/png;base64,AAAA'), 'data:image/png;base64,AAAA');
  assert.equal(safeCtaUrl('javascript:alert(1)'), '/shop');
  assert.equal(safeCtaUrl('//evil.test'), '/shop');
  assert.equal(safeCtaUrl('/category/cakes'), '/category/cakes');
});

test('WhatsApp numbers are normalised to the international format', () => {
  assert.equal(normalizeWhatsAppNumber('99991 01013'), '919999101013');
  assert.equal(normalizeWhatsAppNumber('+91 99991-01013'), '919999101013');
  assert.equal(normalizeWhatsAppNumber('099991 01013'), '919999101013');
  assert.equal(normalizeWhatsAppNumber(undefined), '919999101013');
  assert.equal(generateWhatsAppUrl('9999101013'), 'https://wa.me/919999101013');
  assert.equal(
    generateWhatsAppUrl('9999101013', 'Order: 1 × Cake & roses?'),
    'https://wa.me/919999101013?text=Order%3A%201%20%C3%97%20Cake%20%26%20roses%3F',
  );
});

test('nextFreeSlug gives same-named products in different categories distinct URLs', async () => {
  const { nextFreeSlug } = await import('../src/utils/menuParser.ts');
  const used = new Set(['chocolate-truffle']);
  assert.equal(nextFreeSlug('red-velvet', 'cakes', used), 'red-velvet');
  assert.equal(nextFreeSlug('chocolate-truffle', 'pastries', used), 'chocolate-truffle-pastries');
  used.add('chocolate-truffle-pastries');
  assert.equal(nextFreeSlug('chocolate-truffle', 'pastries', used), 'chocolate-truffle-pastries-2');
});

test('menu import refuses slug and id clashes instead of overwriting saved rows', async () => {
  const { findImportConflicts } = await import('../worker/routes/menu-import.ts');
  const saved = [{ id: 'prod-a', slug: 'chocolate-truffle', name: 'Chocolate Truffle' }];
  const env = {
    DB: {
      prepare(query) {
        let values = [];
        return {
          bind(...bound) { values = bound; return this; },
          async all() {
            if (query.includes('WHERE slug IN')) return { results: saved.filter((row) => values.includes(row.slug)) };
            if (query.includes('WHERE id IN')) return { results: saved.filter((row) => values.includes(row.id)) };
            return { results: [] };
          },
        };
      },
    },
  };

  // Two rows in the file with the same slug.
  const inFile = await findImportConflicts(env, 'products', [
    { id: 'prod-x', slug: 'eclair', name: 'Eclair' },
    { id: 'prod-y', slug: 'eclair', name: 'Eclair' },
  ]);
  assert.equal(inFile.length, 1);

  // A new row taking a saved product's slug, and a "create" row reusing a saved id.
  const clash = await findImportConflicts(env, 'products', [
    { id: 'prod-new', slug: 'chocolate-truffle', name: 'Chocolate Truffle' },
    { id: 'prod-a', slug: 'something-else', name: 'Something Else' },
  ], ['prod-new', 'prod-a']);
  assert.equal(clash.length, 2);

  // Updating a saved product under its own slug is fine.
  assert.deepEqual(await findImportConflicts(env, 'products', [{ id: 'prod-a', slug: 'chocolate-truffle', name: 'Chocolate Truffle' }]), []);
});
