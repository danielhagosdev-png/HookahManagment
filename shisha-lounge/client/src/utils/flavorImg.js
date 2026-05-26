// Shared image map — covers all 61 shisha flavors + common drinks.
// Used by Menu.jsx and Order.jsx. Longer keys checked first (specificity).

const IMGS = {
  // ── Apples ───────────────────────────────────────────────────────────────
  'double apple':      'https://images.unsplash.com/photo-1567306226416-28f0efdc88ce?w=120&h=120&fit=crop&q=80',
  'two apples':        'https://images.unsplash.com/photo-1567306226416-28f0efdc88ce?w=120&h=120&fit=crop&q=80',
  apple:               'https://images.unsplash.com/photo-1567306226416-28f0efdc88ce?w=120&h=120&fit=crop&q=80',

  // ── Berries ───────────────────────────────────────────────────────────────
  'grape with berry':  'https://images.unsplash.com/photo-1537640538966-79f369143f8f?w=120&h=120&fit=crop&q=80',
  'grape with mint':   'https://images.unsplash.com/photo-1537640538966-79f369143f8f?w=120&h=120&fit=crop&q=80',
  grape:               'https://images.unsplash.com/photo-1537640538966-79f369143f8f?w=120&h=120&fit=crop&q=80',
  'blueberry with mint':'https://images.unsplash.com/photo-1498557850523-fd3d118b962e?w=120&h=120&fit=crop&q=80',
  'blueberry muffin':  'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=120&h=120&fit=crop&q=80',
  blueberry:           'https://images.unsplash.com/photo-1498557850523-fd3d118b962e?w=120&h=120&fit=crop&q=80',
  strawberry:          'https://images.unsplash.com/photo-1464965911861-746a04b4bca6?w=120&h=120&fit=crop&q=80',
  raspberry:           'https://images.unsplash.com/photo-1577069861033-55d04cec4ef5?w=120&h=120&fit=crop&q=80',
  cherry:              'https://images.unsplash.com/photo-1528821128474-27f963b062bf?w=120&h=120&fit=crop&q=80',
  'black currant':     'https://images.unsplash.com/photo-1615484477778-ca3b77940c25?w=120&h=120&fit=crop&q=80',
  pomegranate:         'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?w=120&h=120&fit=crop&q=80',

  // ── Citrus ────────────────────────────────────────────────────────────────
  'lemon with mint':   'https://images.unsplash.com/photo-1587467512961-120760940315?w=120&h=120&fit=crop&q=80',
  'citrus mint':       'https://images.unsplash.com/photo-1587467512961-120760940315?w=120&h=120&fit=crop&q=80',
  lemon:               'https://images.unsplash.com/photo-1587467512961-120760940315?w=120&h=120&fit=crop&q=80',
  orange:              'https://images.unsplash.com/photo-1580052614034-c55d20bfee3b?w=120&h=120&fit=crop&q=80',
  grapefruit:          'https://images.unsplash.com/photo-1534958635057-15bde4a35c37?w=120&h=120&fit=crop&q=80',

  // ── Watermelon ────────────────────────────────────────────────────────────
  'watermelon & mint': 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=120&h=120&fit=crop&q=80',
  watermelon:          'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=120&h=120&fit=crop&q=80',

  // ── Tropical ─────────────────────────────────────────────────────────────
  'pineapple coconut': 'https://images.unsplash.com/photo-1490885578174-acda8905c2c6?w=120&h=120&fit=crop&q=80',
  pineapple:           'https://images.unsplash.com/photo-1490885578174-acda8905c2c6?w=120&h=120&fit=crop&q=80',
  coconut:             'https://images.unsplash.com/photo-1627308595229-7830a5c91f9f?w=120&h=120&fit=crop&q=80',
  'mango tango':       'https://images.unsplash.com/photo-1553279768-865429fa0078?w=120&h=120&fit=crop&q=80',
  mango:               'https://images.unsplash.com/photo-1553279768-865429fa0078?w=120&h=120&fit=crop&q=80',
  'dragon fruit':      'https://images.unsplash.com/photo-1527325678964-54921661f888?w=120&h=120&fit=crop&q=80',
  passionfruit:        'https://images.unsplash.com/photo-1526318472351-c75fcf070305?w=120&h=120&fit=crop&q=80',
  passion:             'https://images.unsplash.com/photo-1526318472351-c75fcf070305?w=120&h=120&fit=crop&q=80',
  kiwi:                'https://images.unsplash.com/photo-1585059895524-72359e06133a?w=120&h=120&fit=crop&q=80',
  cactus:              'https://images.unsplash.com/photo-1520412099551-62b6bafeb5bb?w=120&h=120&fit=crop&q=80',
  melon:               'https://images.unsplash.com/photo-1567486946318-99e2b41a7e5b?w=120&h=120&fit=crop&q=80',
  guava:               'https://images.unsplash.com/photo-1536511132770-e5058c7e8c46?w=120&h=120&fit=crop&q=80',
  banana:              'https://images.unsplash.com/photo-1528825871115-3581a5387919?w=120&h=120&fit=crop&q=80',

  // ── Peach ─────────────────────────────────────────────────────────────────
  'peach ice':         'https://images.unsplash.com/photo-1595743825637-cdafc8ad4173?w=120&h=120&fit=crop&q=80',
  peach:               'https://images.unsplash.com/photo-1595743825637-cdafc8ad4173?w=120&h=120&fit=crop&q=80',

  // ── Mint & Fresh ─────────────────────────────────────────────────────────
  'ice mint':          'https://images.unsplash.com/photo-1628556270448-4d4e4148e1b1?w=120&h=120&fit=crop&q=80',
  'mint mojito':       'https://images.unsplash.com/photo-1628556270448-4d4e4148e1b1?w=120&h=120&fit=crop&q=80',
  'gum with mint':     'https://images.unsplash.com/photo-1628556270448-4d4e4148e1b1?w=120&h=120&fit=crop&q=80',
  spearmint:           'https://images.unsplash.com/photo-1628556270448-4d4e4148e1b1?w=120&h=120&fit=crop&q=80',
  peppermint:          'https://images.unsplash.com/photo-1628556270448-4d4e4148e1b1?w=120&h=120&fit=crop&q=80',
  mint:                'https://images.unsplash.com/photo-1628556270448-4d4e4148e1b1?w=120&h=120&fit=crop&q=80',

  // ── Dessert & Sweet ───────────────────────────────────────────────────────
  'cinnamon roll':     'https://images.unsplash.com/photo-1509365465985-25d11c17e812?w=120&h=120&fit=crop&q=80',
  'honey cake':        'https://images.unsplash.com/photo-1621303837174-89787a7d4729?w=120&h=120&fit=crop&q=80',
  'cotton candy':      'https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=120&h=120&fit=crop&q=80',
  'bubble gum':        'https://images.unsplash.com/photo-1582058091597-6f58f8e44a0b?w=120&h=120&fit=crop&q=80',
  'chai spice':        'https://images.unsplash.com/photo-1571934811356-5cc061b6821f?w=120&h=120&fit=crop&q=80',
  'spiced chai':       'https://images.unsplash.com/photo-1571934811356-5cc061b6821f?w=120&h=120&fit=crop&q=80',
  cappuccino:          'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=120&h=120&fit=crop&q=80',
  'arabic coffee':     'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=120&h=120&fit=crop&q=80',
  qahwa:               'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=120&h=120&fit=crop&q=80',
  coffee:              'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=120&h=120&fit=crop&q=80',
  chocolate:           'https://images.unsplash.com/photo-1481391319762-47dff72954d9?w=120&h=120&fit=crop&q=80',
  caramel:             'https://images.unsplash.com/photo-1558642891-54be180ea339?w=120&h=120&fit=crop&q=80',
  vanilla:             'https://images.unsplash.com/photo-1464305795204-6f5bbfc7fb81?w=120&h=120&fit=crop&q=80',
  cinnamon:            'https://images.unsplash.com/photo-1588421357574-87938a86fa28?w=120&h=120&fit=crop&q=80',
  pistachio:           'https://images.unsplash.com/photo-1604977042946-1eecc30f269e?w=120&h=120&fit=crop&q=80',

  // ── Arabic & Floral ───────────────────────────────────────────────────────
  'rose cardamom':     'https://images.unsplash.com/photo-1496062031456-07b8f162a322?w=120&h=120&fit=crop&q=80',
  jasmine:             'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=120&h=120&fit=crop&q=80',
  rose:                'https://images.unsplash.com/photo-1496062031456-07b8f162a322?w=120&h=120&fit=crop&q=80',

  // ── Premium Branded ───────────────────────────────────────────────────────
  'love 66':           'https://images.unsplash.com/photo-1526318472351-c75fcf070305?w=120&h=120&fit=crop&q=80',
  'lady killer':       'https://images.unsplash.com/photo-1553279768-865429fa0078?w=120&h=120&fit=crop&q=80',
  'blue mist':         'https://images.unsplash.com/photo-1498557850523-fd3d118b962e?w=120&h=120&fit=crop&q=80',
  "pirate's cave":     'https://images.unsplash.com/photo-1587467512961-120760940315?w=120&h=120&fit=crop&q=80',
  'white gummi':       'https://images.unsplash.com/photo-1582058091597-6f58f8e44a0b?w=120&h=120&fit=crop&q=80',
  ambrosia:            'https://images.unsplash.com/photo-1567486946318-99e2b41a7e5b?w=120&h=120&fit=crop&q=80',
  'magic love':        'https://images.unsplash.com/photo-1464965911861-746a04b4bca6?w=120&h=120&fit=crop&q=80',
  'code 69':           'https://images.unsplash.com/photo-1577069861033-55d04cec4ef5?w=120&h=120&fit=crop&q=80',
  'sex on the beach':  'https://images.unsplash.com/photo-1490885578174-acda8905c2c6?w=120&h=120&fit=crop&q=80',

  // ── Drinks (mocktails, cold drinks, water) ────────────────────────────────
  'virgin mojito':     'https://images.unsplash.com/photo-1544145945-f90425340c7e?w=120&h=120&fit=crop&q=80',
  'berry spritz':      'https://images.unsplash.com/photo-1551538827-9c037cb4f32a?w=120&h=120&fit=crop&q=80',
  'sparkling water':   'https://images.unsplash.com/photo-1523362628745-0c100150b504?w=120&h=120&fit=crop&q=80',
  'sparkling':         'https://images.unsplash.com/photo-1523362628745-0c100150b504?w=120&h=120&fit=crop&q=80',
  sunset:              'https://images.unsplash.com/photo-1497534446932-c925b458314e?w=120&h=120&fit=crop&q=80',
  oasis:               'https://images.unsplash.com/photo-1437418747212-8d9709afab22?w=120&h=120&fit=crop&q=80',
  cola:                'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=120&h=120&fit=crop&q=80',
  'hot chocolate':     'https://images.unsplash.com/photo-1542990253-0d0f5be5f0ed?w=120&h=120&fit=crop&q=80',
  'green tea':         'https://images.unsplash.com/photo-1556679343-c1c1c9308d4e?w=120&h=120&fit=crop&q=80',
  'mint tea':          'https://images.unsplash.com/photo-1556679343-c1c1c9308d4e?w=120&h=120&fit=crop&q=80',
  tea:                 'https://images.unsplash.com/photo-1556679343-c1c1c9308d4e?w=120&h=120&fit=crop&q=80',
  lemonade:            'https://images.unsplash.com/photo-1523677011781-c91d1bbe2f9e?w=120&h=120&fit=crop&q=80',
  juice:               'https://images.unsplash.com/photo-1600271886742-f049cd451bba?w=120&h=120&fit=crop&q=80',
  water:               'https://images.unsplash.com/photo-1523362628745-0c100150b504?w=120&h=120&fit=crop&q=80',
};

const SORTED_KEYS = Object.keys(IMGS).sort((a, b) => b.length - a.length);

export function flavorImg(name) {
  if (!name) return null;
  const lower = name.toLowerCase();
  for (const key of SORTED_KEYS) {
    if (lower.includes(key)) return IMGS[key];
  }
  return null;
}
