// Comprehensive flavor seed — 61 flavors across 6 groups.
// Run from server folder:  node seed-flavors.js
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const q = (sql, p = []) => pool.query(sql, p);

// ── 6 Flavor Groups ───────────────────────────────────────────────────────────
const GROUPS = [
  { name: 'Classic Flavors',    desc: 'Traditional favorites — the foundation of every hookah lounge. Smooth, timeless, and universally loved.',                          order: 1 },
  { name: 'Premium Flavors',    desc: 'Distinctive blends, branded signatures, and complex profiles for the connoisseur.',                                                order: 2 },
  { name: 'Mint & Fresh',       desc: 'Pure mint, ice variations, and cooling blends that refresh the palate.',                                                           order: 3 },
  { name: 'Dessert & Sweet',    desc: 'Indulgent bakery-inspired and creamy flavors for a sweet escape.',                                                                 order: 4 },
  { name: 'Exotic & Tropical',  desc: 'Rare fruits, island-inspired blends, and bold flavor journeys.',                                                                   order: 5 },
  { name: 'Arabic Classics',    desc: 'Deeply traditional flavors beloved across UAE, Saudi Arabia, and the Levant.',                                                     order: 6 },
];

// ── 61 Flavors ────────────────────────────────────────────────────────────────
const FLAVORS = [
  // ── Classic Flavors ($20) ────────────────────────────────────────────────
  { group: 'Classic Flavors', price: 2000, name: 'Double Apple',
    desc: 'A timeless classic. Double Apple is a bold mix of sweet red and sour green apples with a distinct anise (black licorice) aftertaste. The foundation of shisha culture worldwide — rich, long-lasting, and unmistakable. Best for traditionalists and extended sessions.' },
  { group: 'Classic Flavors', price: 2000, name: 'Grape',
    desc: 'Often rich and slightly tart, grape is a staple in every hookah lounge. Smooth and juicy with a natural sweetness that satisfies session after session. A go-to choice for both beginners and veterans.' },
  { group: 'Classic Flavors', price: 2000, name: 'Watermelon',
    desc: 'Fresh, juicy, and mildly sweet — a light summer favorite. Watermelon delivers a clean, refreshing smoke that\'s perfect on its own or as a mixing base. One of the most ordered flavors worldwide.' },
  { group: 'Classic Flavors', price: 2000, name: 'Mint',
    desc: 'Clean, crisp, and cooling. Pure mint is the ultimate mixer and standalone classic. It extends session freshness, brightens fruit blends, and delivers a refreshing throat feel. A must-have for every hookah menu.' },
  { group: 'Classic Flavors', price: 2000, name: 'Blueberry',
    desc: 'Sweet and juicy with full-bodied flavor. Blueberry is enjoyed on its own or mixed with mint for a refreshing twist. One of the most approachable flavors for casual sessions.' },
  { group: 'Classic Flavors', price: 2000, name: 'Peach',
    desc: 'A light, smooth, and sweet option that\'s great for beginners. Velvety and subtle, peach delivers a mellow smoke that\'s easy to enjoy. Pairs beautifully with vanilla or mint.' },
  { group: 'Classic Flavors', price: 2000, name: 'Mango',
    desc: 'Rich, ripe mango flavor with a creamy finish. A sweet and tropical experience that transports you to summer. One of the most popular tropical shisha flavors worldwide.' },
  { group: 'Classic Flavors', price: 2000, name: 'Lemon',
    desc: 'Tangy and refreshing citrus with a clean, zesty finish. Lemon is crisp on the palate and often blended with mint for an ultra-cool Mediterranean-style session.' },
  { group: 'Classic Flavors', price: 2000, name: 'Orange',
    desc: 'Includes fresh orange zest, sweet nectar, and light tang. A vibrant citrus flavor that captures the essence of sun-ripened oranges. Bright, refreshing, and perfect for daytime sessions. 🍊' },
  { group: 'Classic Flavors', price: 2000, name: 'Strawberry',
    desc: 'Naturally sweet and versatile — a perfect base for mixing. Tangy strawberry flavor with a lingering taste that complements almost any other fruit.' },
  { group: 'Classic Flavors', price: 2000, name: 'Raspberry',
    desc: 'A tart and sweet berry that adds a bold punch to any session. Raspberry delivers intense flavor with a slightly sour edge that keeps things interesting.' },
  { group: 'Classic Flavors', price: 2000, name: 'Cherry',
    desc: 'A rich blend of flavorful cherries with a smooth, sweet finish. Bold and unmistakable, cherry is a favorite for those who love deep, dark fruit profiles.' },
  { group: 'Classic Flavors', price: 2000, name: 'Pineapple',
    desc: 'Sweet and tangy tropical escape. Pineapple brings island vibes with its juicy, slightly sharp character. Excellent mixed with coconut or mint.' },
  { group: 'Classic Flavors', price: 2000, name: 'Coconut',
    desc: 'Smooth, creamy tropical coconut with a subtle sweetness. Pairs beautifully with fruit flavors for a beach-inspired blend. Mild and relaxing.' },
  { group: 'Classic Flavors', price: 2000, name: 'Melon',
    desc: 'A vibrant mix of freshly-picked sweet, zesty melons. Light, fragrant, and refreshing — honeydew and cantaloupe notes create a smooth, easy smoke.' },

  // ── Premium Flavors ($25) ─────────────────────────────────────────────────
  { group: 'Premium Flavors', price: 2500, name: 'Love 66 (Adalya)',
    desc: 'A highly popular tropical fruit mix by Adalya. Passionfruit, honeydew melon, watermelon, and mint combine for a refreshing, romantic blend. One of the most sought-after shisha flavors globally.' },
  { group: 'Premium Flavors', price: 2500, name: 'Lady Killer (Adalya)',
    desc: 'A bold Adalya blend — berries, honeydew melon, and mango with a cooling finish. Complex, fruity, and sophisticated. A premium choice for experienced smokers.' },
  { group: 'Premium Flavors', price: 2500, name: 'Blue Mist (Starbuzz)',
    desc: 'A famous sweet blueberry and mint blend by Starbuzz. One of the most iconic shisha flavors ever created — smooth, crowd-pleasing, and beginner-friendly.' },
  { group: 'Premium Flavors', price: 2500, name: 'Pirate\'s Cave (Starbuzz)',
    desc: 'A striking lemon-lime citrus blend by Starbuzz. Tropical, tangy, and adventurous — like finding treasure in every puff.' },
  { group: 'Premium Flavors', price: 2500, name: 'White Gummi Bear (Fumari)',
    desc: 'A sweet, candy-like flavor by Fumari. Tastes exactly like the classic candy — sweet, fruity, and nostalgic. A top-seller that\'s beloved by all ages.' },
  { group: 'Premium Flavors', price: 2500, name: 'Ambrosia (Fumari)',
    desc: 'A signature Fumari blend — sweet melon and citrus with a smooth, creamy finish. Named after the food of the gods for good reason.' },
  { group: 'Premium Flavors', price: 2500, name: 'Spiced Chai (Fumari)',
    desc: 'A warm, aromatic blend of cinnamon, cardamom, and clove by Fumari. Cozy and sophisticated — like a steaming cup of masala chai.' },
  { group: 'Premium Flavors', price: 2500, name: 'Grape with Mint (Al Fakher)',
    desc: 'A well-balanced and smooth combination of sweet grape and cool mint by Al Fakher. One of the most popular shisha flavors in the world — crowd-friendly and ideal for social sessions.' },
  { group: 'Premium Flavors', price: 2500, name: 'Magic Love (Al Fakher)',
    desc: 'A multi-layered Al Fakher blend with lasting intrigue. Fruity, floral, and slightly mysterious — great for relaxed evening exploration.' },
  { group: 'Premium Flavors', price: 2500, name: 'Blueberry Muffin',
    desc: 'A popular bakery-style flavor combining fruity sweetness with a pastry note. Warm, comforting, and indulgent — like fresh-baked muffins.' },
  { group: 'Premium Flavors', price: 2500, name: 'Citrus Mint (Starbuzz)',
    desc: 'A zesty citrus flavor with cooling mint undertones. Bright, fresh, and energizing — perfect for summer daytime sessions.' },
  { group: 'Premium Flavors', price: 2500, name: 'Code 69 (Starbuzz)',
    desc: 'A sweet, fruity explosion of mixed berries and citrus by Starbuzz. Vibrant, bold, and perfect for parties and group sessions.' },
  { group: 'Premium Flavors', price: 2500, name: 'Sex on the Beach (Starbuzz)',
    desc: 'A tropical cocktail-inspired flavor — peach, orange, cranberry notes. Fun, flirty, and vacation in a bowl.' },

  // ── Mint & Fresh ($20) ────────────────────────────────────────────────────
  { group: 'Mint & Fresh', price: 2000, name: 'Peppermint',
    desc: 'Bold, refreshing menthol with an icy kick. Peppermint delivers a strong cooling sensation that clears the palate. Perfect alone or as a mixer.' },
  { group: 'Mint & Fresh', price: 2000, name: 'Spearmint',
    desc: 'Lighter and sweeter than peppermint, with a cool, crisp finish. A gentler mint option that\'s smooth and easy to smoke all session.' },
  { group: 'Mint & Fresh', price: 2000, name: 'Gum with Mint',
    desc: 'A sweet and icy spearmint fusion that provides the traditional cool flavor of chewing gum leaves. Intense freshness with personality — a mint lover\'s delight.' },
  { group: 'Mint & Fresh', price: 2000, name: 'Ice Mint',
    desc: 'An extra-cold, intense mint sensation. Ice variations offer a frosty, chilling effect that enhances any mix. The ultimate refresher.' },
  { group: 'Mint & Fresh', price: 2000, name: 'Lemon with Mint',
    desc: 'A classic refreshing fusion of citrusy lemons and cooling mint notes. Mediterranean-inspired and perfect for hot days. One of Al Fakher\'s signature blends.' },
  { group: 'Mint & Fresh', price: 2000, name: 'Watermelon & Mint',
    desc: 'A refreshing and sweet combination that\'s a top-seller worldwide. Juicy watermelon paired with crisp mint for the perfect balanced session.' },
  { group: 'Mint & Fresh', price: 2000, name: 'Blueberry with Mint',
    desc: 'Signature taste of blueberry blended with the freshness of mint. Sweet meets cool in this universally loved pairing.' },

  // ── Dessert & Sweet ($20) ─────────────────────────────────────────────────
  { group: 'Dessert & Sweet', price: 2000, name: 'Vanilla',
    desc: 'Smooth and velvety vanilla bean with a soothing, calming character. Smoky, sweet, and woody notes that blend well with many other flavors. A perfect evening choice.' },
  { group: 'Dessert & Sweet', price: 2000, name: 'Caramel',
    desc: 'Rich, buttery caramel with a warm, indulgent finish. Sweet and slightly smoky, caramel blends beautifully with apple, coffee, or vanilla.' },
  { group: 'Dessert & Sweet', price: 2000, name: 'Chocolate',
    desc: 'A rich cocoa flavor for a decadent smoke. Deep, satisfying, and indulgent — chocolate shisha is a dessert lover\'s dream.' },
  { group: 'Dessert & Sweet', price: 2000, name: 'Cappuccino',
    desc: 'Robust, roasted coffee notes with creamy undertones, perfect for a relaxing evening. A beverage-inspired favorite that\'s trending worldwide.' },
  { group: 'Dessert & Sweet', price: 2000, name: 'Chai Spice',
    desc: 'A warm, complex blend of cinnamon, clove, and cardamom. Spiced, aromatic, and comforting — like a cozy cup of masala chai in hookah form.' },
  { group: 'Dessert & Sweet', price: 2000, name: 'Cotton Candy',
    desc: 'Sweet, candy-like option that\'s a hit at parties. Light, airy, and nostalgic — brings back childhood memories with every puff.' },
  { group: 'Dessert & Sweet', price: 2000, name: 'Bubble Gum',
    desc: 'Fun, sweet, and nostalgic candy flavor. Classic pink bubble gum taste that\'s playful and crowd-pleasing.' },
  { group: 'Dessert & Sweet', price: 2000, name: 'Cinnamon Roll',
    desc: 'Warm and cozy with sweet cinnamon and doughy notes. Great for chilly evenings — like a fresh-baked pastry.' },
  { group: 'Dessert & Sweet', price: 2000, name: 'Honey Cake',
    desc: 'A sweet, golden-baked flavor with honey drizzle. Rich, warm, and comforting — a unique dessert blend.' },

  // ── Exotic & Tropical ($20) ───────────────────────────────────────────────
  { group: 'Exotic & Tropical', price: 2000, name: 'Passionfruit',
    desc: 'Tropical, sweet-tart flavor that transports you to the islands. Bold, aromatic, and exotic — a true flavor adventure.' },
  { group: 'Exotic & Tropical', price: 2000, name: 'Kiwi',
    desc: 'Exotic and slightly tangy with a refreshing twist. Bright green kiwi notes that are crisp and invigorating.' },
  { group: 'Exotic & Tropical', price: 2000, name: 'Dragon Fruit',
    desc: 'Subtly sweet and fragrant — a delicate exotic choice. Light, refreshing, and beautifully aromatic.' },
  { group: 'Exotic & Tropical', price: 2000, name: 'Cactus',
    desc: 'A unique, crisp, and mildly sweet flavor profile. Unconventional and intriguing — for those seeking something different.' },
  { group: 'Exotic & Tropical', price: 2000, name: 'Black Currant',
    desc: 'Deep, dark berry flavor with a hint of earthiness. Intense and sophisticated — popular across Europe and the Middle East.' },
  { group: 'Exotic & Tropical', price: 2000, name: 'Pomegranate',
    desc: 'Sweet, tangy, and slightly tart — a Middle Eastern favorite. Rich in character with a luxurious feel.' },
  { group: 'Exotic & Tropical', price: 2000, name: 'Mango Tango',
    desc: 'Tropical sweetness with a spicy edge — a fusion of mango, citrus, and a hint of chili. Bold and unforgettable.' },
  { group: 'Exotic & Tropical', price: 2000, name: 'Pineapple Coconut',
    desc: 'Feels like a vacation in every puff. Sweet pineapple meets creamy coconut for a Piña Colada-inspired escape.' },
  { group: 'Exotic & Tropical', price: 2000, name: 'Peach Ice',
    desc: 'Smooth, cold, and lightly sweet. Juicy peach with an icy menthol finish — refreshing and modern.' },

  // ── Arabic Classics ($20) ─────────────────────────────────────────────────
  { group: 'Arabic Classics', price: 2000, name: 'Two Apples Bahraini',
    desc: 'A homage to Two Apples featuring pronounced notes of licorice and anise. A bolder, more traditional take on the classic — deeply respected across the Gulf.' },
  { group: 'Arabic Classics', price: 2000, name: 'Two Apples Egyptian',
    desc: 'A rich Two Apples flavor with a delicate balance between the sweetness and richness of licorice and anise. The Egyptian style is smoother and slightly sweeter.' },
  { group: 'Arabic Classics', price: 2000, name: 'Rose',
    desc: 'A floral, aromatic, and soothing smoke experience. Rose is a traditional Middle Eastern flavor — elegant, fragrant, and perfect for relaxed evening sessions.' },
  { group: 'Arabic Classics', price: 2000, name: 'Jasmine',
    desc: 'Delicate floral notes that are calming and refined. Jasmine shisha is a classic Arabic choice for quiet, contemplative sessions.' },
  { group: 'Arabic Classics', price: 2000, name: 'Grape with Berry',
    desc: 'The goodness of grapes blended with the tartness of berries. A popular Gulf-region combination that balances sweet and sour.' },
  { group: 'Arabic Classics', price: 2000, name: 'Rose Cardamom',
    desc: 'A floral and lightly spiced aromatic blend. Rose petals meet warm cardamom for a sophisticated, traditional Arabic experience.' },
  { group: 'Arabic Classics', price: 2000, name: 'Pistachio',
    desc: 'Creamy, nutty, and slightly sweet — a Middle Eastern delicacy in shisha form. Smooth and unique, popular across the Levant.' },
  { group: 'Arabic Classics', price: 2000, name: 'Arabic Coffee (Qahwa)',
    desc: 'Inspired by traditional Gulf Arabic coffee — lightly spiced with cardamom and saffron notes. A sophisticated, cultural flavor for special occasions.' },
];

async function main() {
  console.log('\n🪔  Cloud 9 — Full Flavor Catalog Seed\n');

  // ── 1. Check migration columns exist ─────────────────────────────────────
  const { rows: colCheck } = await q(
    `SELECT column_name FROM information_schema.columns
      WHERE table_name='menu_items' AND column_name IN ('availability','flavor_group_id')`,
  );
  if (colCheck.length < 2) {
    console.error('❌  Migration 026 not run yet. Please run the SQL migration first.');
    console.error('    (ALTER TABLE menu_items ADD COLUMN availability / flavor_group_id)');
    process.exit(1);
  }

  const { rows: tblCheck } = await q(
    `SELECT 1 FROM information_schema.tables WHERE table_name='menu_flavor_groups'`,
  );
  if (!tblCheck.length) {
    console.error('❌  Table menu_flavor_groups does not exist. Run migration 026 first.');
    process.exit(1);
  }

  // ── 2. Find shisha top-level category ────────────────────────────────────
  let { rows: catRows } = await q(
    `SELECT id, name FROM menu_categories
      WHERE LOWER(name) LIKE '%shish%' OR LOWER(name) LIKE '%flavor%' OR LOWER(name) LIKE '%flavour%'
      ORDER BY sort_order ASC LIMIT 1`,
  );
  if (!catRows.length) {
    const { rows } = await q(
      `SELECT id, name FROM menu_categories WHERE is_active=TRUE ORDER BY sort_order ASC LIMIT 1`,
    );
    catRows = rows;
  }
  if (!catRows.length) {
    const { rows } = await q(
      `INSERT INTO menu_categories (name, sort_order, is_active) VALUES ('Shisha',1,TRUE) RETURNING id, name`,
    );
    catRows = rows;
    console.log('✅  Created top-level category: Shisha');
  }
  const categoryId = catRows[0].id;
  console.log(`✅  Top-level category: "${catRows[0].name}" (id=${categoryId})`);

  // ── 3. Remove existing shisha items (safely — keep those linked to orders) ──
  // Mark linked items unavailable instead of deleting them
  const { rowCount: hidden } = await q(
    `UPDATE menu_items
        SET availability='out_of_stock', is_available=FALSE,
            name = name || ' (archived)'
      WHERE category_id=$1 AND is_shisha=TRUE
        AND id IN (SELECT DISTINCT menu_item_id FROM order_items)`,
    [categoryId],
  );
  const { rowCount: deleted } = await q(
    `DELETE FROM menu_items
      WHERE category_id=$1 AND is_shisha=TRUE
        AND id NOT IN (SELECT DISTINCT menu_item_id FROM order_items)`,
    [categoryId],
  );
  console.log(`🗑️   Deleted ${deleted} shisha items, archived ${hidden} (linked to orders)`);

  // ── 4. Upsert all 6 flavor groups ────────────────────────────────────────
  const groupIdMap = {};
  for (const g of GROUPS) {
    // Check if exists
    const { rows: existing } = await q(
      `SELECT id FROM menu_flavor_groups WHERE LOWER(name)=LOWER($1)`, [g.name],
    );
    let gid;
    if (existing.length) {
      await q(
        `UPDATE menu_flavor_groups SET description=$1, display_order=$2, is_active=TRUE WHERE id=$3`,
        [g.desc, g.order, existing[0].id],
      );
      gid = existing[0].id;
    } else {
      const { rows } = await q(
        `INSERT INTO menu_flavor_groups (name, description, display_order, is_active)
         VALUES ($1,$2,$3,TRUE) RETURNING id`,
        [g.name, g.desc, g.order],
      );
      gid = rows[0].id;
    }
    groupIdMap[g.name] = gid;
    console.log(`  ✓ Group: ${g.name} (id=${gid})`);
  }

  // ── 5. Insert all 61 flavors ──────────────────────────────────────────────
  console.log('\n  Inserting flavors...');
  let inserted = 0;
  const counts = {};

  for (const f of FLAVORS) {
    const gid = groupIdMap[f.group];
    await q(
      `INSERT INTO menu_items
         (category_id, name, description, price_cents, is_shisha,
          availability, is_available, flavor_group_id)
       VALUES ($1,$2,$3,$4,TRUE,'in_stock',TRUE,$5)`,
      [categoryId, f.name, f.desc, f.price, gid],
    );
    counts[f.group] = (counts[f.group] || 0) + 1;
    inserted++;
  }

  // ── 6. Summary ────────────────────────────────────────────────────────────
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  FLAVOR CATALOG SUMMARY');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  for (const g of GROUPS) {
    const price = g.name === 'Premium Flavors' ? '$25' : '$20';
    console.log(`  ${g.name.padEnd(22)} ${String(counts[g.name] || 0).padStart(2)} flavors  ${price}`);
  }
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`  TOTAL: ${inserted} flavors inserted`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('\n🎉  Done! Restart server then check /menu\n');

  await pool.end();
}

main().catch((err) => {
  console.error('\n❌  Error:', err.message);
  pool.end();
  process.exit(1);
});
