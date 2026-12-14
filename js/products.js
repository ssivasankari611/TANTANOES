/**
 * TANTANOES — Product Catalogue & Categories
 * 5 Core Categories · 20 Curated Products with Indian Rupee (₹) Pricing,
 * Discounts, Customer Ratings, and Unique Product Photography.
 */

const TANTANOES_CATEGORIES = [
  {
    id: 'mens',
    name: "Men's Fashion",
    subtitle: 'Cotton shirts, polos, slim denim & hoodies',
    count: '4 Products',
    image: 'assets/cat-mens.jpg'
  },
  {
    id: 'womens',
    name: "Women's Fashion",
    subtitle: 'Floral kurtis, western dresses, sarees & suits',
    count: '5 Products',
    image: 'assets/cat-womens.jpg'
  },
  {
    id: 'footwear',
    name: 'Footwear',
    subtitle: 'Running sneakers, casuals, sandals & oxfords',
    count: '4 Products',
    image: 'assets/cat-footwear.jpg'
  },
  {
    id: 'accessories',
    name: 'Accessories',
    subtitle: 'Classic watches, handbags, eyewear & wallets',
    count: '4 Products',
    image: 'assets/cat-accessories.jpg'
  },
  {
    id: 'beauty',
    name: 'Beauty',
    subtitle: 'Hydrating creams, Vitamin C serum & lipsticks',
    count: '3 Products',
    image: 'assets/cat-beauty.jpg'
  }
];

const TANTANOES_PRODUCTS = [
  /* ==================================================================
     1. MEN'S FASHION (4)
  ================================================================== */
  {
    id: 'tn-01',
    name: 'Casual Cotton Shirt',
    category: 'mens',
    categoryLabel: "Men's Fashion",
    craft: 'Breathable Chambray Cotton · Tailored Fit',
    price: 899,
    originalPrice: 1299,
    discount: 31,
    rating: 4.7,
    ratingCount: 164,
    badge: 'Bestseller',
    trending: true,
    arrivalOrder: 11,
    sizes: ['S', 'M', 'L', 'XL'],
    color: 'Indigo Slate',
    colorHex: '#5a6b82',
    colors: [
      { name: 'Indigo Slate', hex: '#5a6b82' },
      { name: 'Ivory Mist', hex: '#efeae1' },
      { name: 'Dusty Lavender', hex: '#b6a4d6' }
    ],
    image: 'assets/prod-01-cotton-shirt.jpg',
    description:
      'Soft-washed woven cotton shirt finished with delicate micro-motifs and clean collar structure for all-day comfort.'
  },
  {
    id: 'tn-02',
    name: 'Premium Polo T-Shirt',
    category: 'mens',
    categoryLabel: "Men's Fashion",
    craft: 'Combed Piqué Cotton · Ribbed Collar',
    price: 699,
    originalPrice: 999,
    discount: 30,
    rating: 4.6,
    ratingCount: 128,
    badge: 'Value Pick',
    trending: false,
    arrivalOrder: 6,
    sizes: ['S', 'M', 'L', 'XL'],
    color: 'Sage & Coral Pack',
    colorHex: '#6c8d9c',
    colors: [
      { name: 'Sage Blue', hex: '#6c8d9c' },
      { name: 'Heather Grey', hex: '#9fa4ab' },
      { name: 'Obsidian Black', hex: '#1c1b20' }
    ],
    image: 'assets/prod-02-polo-tshirt.jpg',
    description:
      'Fine-gauge combed piqué polo t-shirt offering crisp drape, breathable weave, and subtle tonal placket buttons.'
  },
  {
    id: 'tn-03',
    name: 'Slim Fit Jeans',
    category: 'mens',
    categoryLabel: "Men's Fashion",
    craft: 'Stretch Cotton Denim · 5-Pocket Cut',
    price: 1599,
    originalPrice: 2299,
    discount: 30,
    rating: 4.8,
    ratingCount: 215,
    badge: 'Classic Fit',
    trending: false,
    arrivalOrder: 9,
    sizes: ['30', '32', '34', '36'],
    color: 'Charcoal Indigo',
    colorHex: '#26282d',
    colors: [
      { name: 'Charcoal Black', hex: '#26282d' },
      { name: 'Dark Indigo', hex: '#2c3d59' },
      { name: 'Vintage Wash', hex: '#6e84a3' }
    ],
    image: 'assets/prod-03-slim-jeans.jpg',
    description:
      'Modern slim-tapered jeans crafted from 98% cotton with subtle 2% elastane stretch for effortless daily mobility.'
  },
  {
    id: 'tn-04',
    name: 'Casual Hoodie',
    category: 'mens',
    categoryLabel: "Men's Fashion",
    craft: '320 GSM Brushed Fleece · Relaxed Fit',
    price: 1299,
    originalPrice: 1799,
    discount: 28,
    rating: 4.5,
    ratingCount: 94,
    badge: 'New In',
    trending: false,
    arrivalOrder: 20,
    sizes: ['S', 'M', 'L', 'XL'],
    color: 'Heather Grey',
    colorHex: '#a3a7ad',
    colors: [
      { name: 'Heather Grey', hex: '#a3a7ad' },
      { name: 'Soft Lavender', hex: '#c8b6e2' },
      { name: 'Charcoal Black', hex: '#1e1d24' }
    ],
    image: 'assets/prod-04-hoodie.jpg',
    description:
      'Cozy heavyweight cotton-blend pullover hoodie featuring a double-lined hood, ribbed cuffs, and kangaroo pocket.'
  },

  /* ==================================================================
     2. WOMEN'S FASHION (5)
  ================================================================== */
  {
    id: 'tn-05',
    name: 'Floral Kurti',
    category: 'womens',
    categoryLabel: "Women's Fashion",
    craft: 'Embroidered Pure Cotton · Breathable Weave',
    price: 799,
    originalPrice: 1199,
    discount: 33,
    rating: 4.8,
    ratingCount: 242,
    badge: 'Bestseller',
    trending: true,
    arrivalOrder: 14,
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    color: 'Ivory Blossom',
    colorHex: '#f5f2eb',
    colors: [
      { name: 'Ivory Blossom', hex: '#f5f2eb' },
      { name: 'Lilac Mist', hex: '#d8cbf0' },
      { name: 'Rosewater', hex: '#eccfd6' }
    ],
    image: 'assets/prod-05-floral-kurti.jpg',
    description:
      'Airy cotton kurti accented with delicate botanical threadwork, crafted for effortless daytime and festive styling.'
  },
  {
    id: 'tn-06',
    name: 'Elegant Western Dress',
    category: 'womens',
    categoryLabel: "Women's Fashion",
    craft: 'Flowing Satin-Crepe · Flared Midi Cut',
    price: 1999,
    originalPrice: 2799,
    discount: 29,
    rating: 4.9,
    ratingCount: 187,
    badge: 'Editorial',
    trending: false,
    arrivalOrder: 16,
    sizes: ['XS', 'S', 'M', 'L'],
    color: 'Crimson Rose',
    colorHex: '#c82333',
    colors: [
      { name: 'Crimson Rose', hex: '#c82333' },
      { name: 'Midnight Noir', hex: '#16151a' },
      { name: 'Muted Plum', hex: '#6a4c7a' }
    ],
    image: 'assets/prod-06-western-dress.jpg',
    description:
      'Sculpted sleeveless flared evening dress with fluid movement and clean tailored seaming for special occasions.'
  },
  {
    id: 'tn-07',
    name: 'Cotton Saree',
    category: 'womens',
    categoryLabel: "Women's Fashion",
    craft: 'Handloom Silk-Cotton · Woven Zari Border',
    price: 1599,
    originalPrice: 2199,
    discount: 27,
    rating: 4.8,
    ratingCount: 153,
    badge: 'Heritage',
    trending: false,
    arrivalOrder: 5,
    sizes: ['Free Size'],
    color: 'Copper Terracotta',
    colorHex: '#b85c38',
    colors: [
      { name: 'Copper Terracotta', hex: '#b85c38' },
      { name: 'Pastel Lavender', hex: '#c9b8e6' },
      { name: 'Warm Ivory', hex: '#ebe3d5' }
    ],
    image: 'assets/prod-07-cotton-saree.jpg',
    description:
      'Luminous handwoven cotton-silk saree featuring fine metallic border motifs and a matching unstitched blouse piece.'
  },
  {
    id: 'tn-08',
    name: 'Casual Top',
    category: 'womens',
    categoryLabel: "Women's Fashion",
    craft: 'Micro-Dotted Organza · Ruffled Sleeves',
    price: 499,
    originalPrice: 799,
    discount: 38,
    rating: 4.5,
    ratingCount: 112,
    badge: 'Trending',
    trending: false,
    arrivalOrder: 18,
    sizes: ['XS', 'S', 'M', 'L'],
    color: 'Blush Lavender',
    colorHex: '#e6d4e3',
    colors: [
      { name: 'Blush Lavender', hex: '#e6d4e3' },
      { name: 'Pearl White', hex: '#f6f4f0' }
    ],
    image: 'assets/prod-08-casual-top.jpg',
    description:
      'Lightweight pastel blouse with softly gathered sheer tiers and a flattering relaxed drape for brunch or work.'
  },
  {
    id: 'tn-09',
    name: 'Ethnic Suit',
    category: 'womens',
    categoryLabel: "Women's Fashion",
    craft: 'Festive Silk Blend · Gold Zari Detailing',
    price: 2499,
    originalPrice: 3499,
    discount: 29,
    rating: 4.9,
    ratingCount: 198,
    badge: 'Festive Edit',
    trending: false,
    arrivalOrder: 17,
    sizes: ['S', 'M', 'L', 'XL'],
    color: 'Coral & Magenta',
    colorHex: '#c92a58',
    colors: [
      { name: 'Coral & Magenta', hex: '#c92a58' },
      { name: 'Royal Amethyst', hex: '#76569e' },
      { name: 'Champagne Gold', hex: '#d4be98' }
    ],
    image: 'assets/prod-09-ethnic-suit.jpg',
    description:
      'Regal festive ethnic ensemble finished with traditional zari borders, paired with a coordinated dupatta and bottom.'
  },

  /* ==================================================================
     3. FOOTWEAR (4)
  ================================================================== */
  {
    id: 'tn-10',
    name: 'Running Sneakers',
    category: 'footwear',
    categoryLabel: 'Footwear',
    craft: 'Engineered Flyknit Mesh · Cushioned Sole',
    price: 1899,
    originalPrice: 2699,
    discount: 30,
    rating: 4.7,
    ratingCount: 204,
    badge: 'Active',
    trending: true,
    arrivalOrder: 19,
    sizes: ['UK 7', 'UK 8', 'UK 9', 'UK 10'],
    color: 'Crimson Knit',
    colorHex: '#b31b24',
    colors: [
      { name: 'Crimson Knit', hex: '#b31b24' },
      { name: 'Slate & White', hex: '#888c94' },
      { name: 'Carbon Black', hex: '#18181c' }
    ],
    image: 'assets/prod-10-running-sneakers.jpg',
    description:
      'Ultra-lightweight breathable knit running sneakers built with responsive foam cushioning and high-traction grip.'
  },
  {
    id: 'tn-11',
    name: 'Casual Shoes',
    category: 'footwear',
    categoryLabel: 'Footwear',
    craft: 'Heavyweight Canvas · Vulcanized Sole',
    price: 1499,
    originalPrice: 1999,
    discount: 25,
    rating: 4.6,
    ratingCount: 139,
    badge: 'Everyday',
    trending: false,
    arrivalOrder: 8,
    sizes: ['UK 7', 'UK 8', 'UK 9', 'UK 10'],
    color: 'Burgundy & White',
    colorHex: '#631d2d',
    colors: [
      { name: 'Burgundy & White', hex: '#631d2d' },
      { name: 'Oatmeal Canvas', hex: '#ded7cb' },
      { name: 'Jet Black', hex: '#1c1b20' }
    ],
    image: 'assets/prod-11-casual-shoes.jpg',
    description:
      'Classic low-top canvas lace-ups featuring cushioned insoles and contrast foxing tape for effortless street style.'
  },
  {
    id: 'tn-12',
    name: "Women's Sandals",
    category: 'footwear',
    categoryLabel: 'Footwear',
    craft: 'Supple Vegan Leather · Sculpted Wedge',
    price: 899,
    originalPrice: 1299,
    discount: 31,
    rating: 4.6,
    ratingCount: 89,
    badge: 'Comfort Fit',
    trending: false,
    arrivalOrder: 12,
    sizes: ['UK 4', 'UK 5', 'UK 6', 'UK 7'],
    color: 'Wine & Natural Wood',
    colorHex: '#732934',
    colors: [
      { name: 'Wine Leather', hex: '#732934' },
      { name: 'Tan Saddle', hex: '#a66b43' },
      { name: 'Lilac Cream', hex: '#ded4ec' }
    ],
    image: 'assets/prod-12-womens-sandals.jpg',
    description:
      'Cross-strap platform sandals with adjustable ankle buckle and contoured footbed for all-day summer elevation.'
  },
  {
    id: 'tn-13',
    name: 'Formal Shoes',
    category: 'footwear',
    categoryLabel: 'Footwear',
    craft: 'Full-Grain Burnished Leather · Oxford Lace',
    price: 1999,
    originalPrice: 2899,
    discount: 31,
    rating: 4.8,
    ratingCount: 171,
    badge: 'Executive',
    trending: false,
    arrivalOrder: 4,
    sizes: ['UK 7', 'UK 8', 'UK 9', 'UK 10'],
    color: 'Cognac Tan',
    colorHex: '#8d4822',
    colors: [
      { name: 'Cognac Tan', hex: '#8d4822' },
      { name: 'Espresso Brown', hex: '#4a2b1a' },
      { name: 'Classic Black', hex: '#18171c' }
    ],
    image: 'assets/prod-13-formal-shoes.jpg',
    description:
      'Hand-burnished leather Oxford dress shoes with perforated quarter panels and cushioned leather-lined footbeds.'
  },

  /* ==================================================================
     4. ACCESSORIES (4)
  ================================================================== */
  {
    id: 'tn-14',
    name: 'Classic Wrist Watch',
    category: 'accessories',
    categoryLabel: 'Accessories',
    craft: 'Rose-Gold Alloy Case · Genuine Leather Strap',
    price: 1999,
    originalPrice: 2999,
    discount: 33,
    rating: 4.9,
    ratingCount: 263,
    badge: 'Signature',
    trending: true,
    arrivalOrder: 10,
    sizes: ['One Size'],
    color: 'Taupe & Rose Gold',
    colorHex: '#9d8c7f',
    colors: [
      { name: 'Taupe & Rose Gold', hex: '#9d8c7f' },
      { name: 'Midnight & Silver', hex: '#282a33' }
    ],
    image: 'assets/prod-14-wrist-watch.jpg',
    description:
      'Minimalist sunray-dial analog timepiece with sapphire-coated mineral glass and supple stitched taupe strap.'
  },
  {
    id: 'tn-15',
    name: "Women's Handbag",
    category: 'accessories',
    categoryLabel: 'Accessories',
    craft: 'Structured Vegan Leather · Metallic Clasp',
    price: 1599,
    originalPrice: 2299,
    discount: 30,
    rating: 4.7,
    ratingCount: 147,
    badge: 'Luxe',
    trending: false,
    arrivalOrder: 15,
    sizes: ['One Size'],
    color: 'Vermilion Coral',
    colorHex: '#d94836',
    colors: [
      { name: 'Vermilion Coral', hex: '#d94836' },
      { name: 'Muted Lavender', hex: '#b6a4d6' },
      { name: 'Obsidian Black', hex: '#17161b' }
    ],
    image: 'assets/prod-15-womens-handbag.jpg',
    description:
      'Architectural top-handle satchel featuring polished turn-lock hardware, lined interior pockets, and detachable strap.'
  },
  {
    id: 'tn-16',
    name: 'Sunglasses',
    category: 'accessories',
    categoryLabel: 'Accessories',
    craft: 'UV400 Polarized Lenses · Gold Wire Frame',
    price: 699,
    originalPrice: 1099,
    discount: 36,
    rating: 4.6,
    ratingCount: 118,
    badge: 'UV400',
    trending: false,
    arrivalOrder: 7,
    sizes: ['One Size'],
    color: 'Gold & Forest Green',
    colorHex: '#35504a',
    colors: [
      { name: 'Gold & Forest Green', hex: '#35504a' },
      { name: 'Silver & Smoke', hex: '#6c6f78' }
    ],
    image: 'assets/prod-16-sunglasses.jpg',
    description:
      'Lightweight round retro sunglasses with scratch-resistant UV400 tinted lenses and adjustable nose pads.'
  },
  {
    id: 'tn-17',
    name: 'Leather Wallet',
    category: 'accessories',
    categoryLabel: 'Accessories',
    craft: 'Top-Grain Distressed Leather · RFID Shield',
    price: 599,
    originalPrice: 899,
    discount: 33,
    rating: 4.7,
    ratingCount: 132,
    badge: 'Gift Ready',
    trending: false,
    arrivalOrder: 3,
    sizes: ['One Size'],
    color: 'Chestnut Brown',
    colorHex: '#6c442b',
    colors: [
      { name: 'Chestnut Brown', hex: '#6c442b' },
      { name: 'Onyx Black', hex: '#1b1a20' }
    ],
    image: 'assets/prod-17-leather-wallet.jpg',
    description:
      'Slim bifold leather wallet crafted with 6 card slots, dual currency sleeves, and built-in RFID protection.'
  },

  /* ==================================================================
     5. BEAUTY (3)
  ================================================================== */
  {
    id: 'tn-18',
    name: 'Moisturizing Face Cream',
    category: 'beauty',
    categoryLabel: 'Beauty',
    craft: 'Ceramides & Hyaluronic Acid · Dermatologist Tested',
    price: 499,
    originalPrice: 699,
    discount: 29,
    rating: 4.8,
    ratingCount: 229,
    badge: 'Hydrating',
    trending: false,
    arrivalOrder: 2,
    sizes: ['80 ml'],
    color: 'Lavender Edition',
    colorHex: '#8c74b8',
    colors: [
      { name: 'Lavender Edition', hex: '#8c74b8' }
    ],
    image: 'assets/prod-18-face-cream.jpg',
    description:
      'Weightless barrier-repair face cream enriched with squalane and ceramides for 24-hour dewy hydration.'
  },
  {
    id: 'tn-19',
    name: 'Vitamin C Serum',
    category: 'beauty',
    categoryLabel: 'Beauty',
    craft: '15% Stabilized Vitamin C · Niacinamide',
    price: 599,
    originalPrice: 899,
    discount: 33,
    rating: 4.9,
    ratingCount: 310,
    badge: 'Cult Favorite',
    trending: true,
    arrivalOrder: 13,
    sizes: ['50 ml'],
    color: 'Fragrance Free',
    colorHex: '#f2efe9',
    colors: [
      { name: '15% Vitamin C', hex: '#f2efe9' }
    ],
    image: 'assets/prod-19-vitamin-c-serum.jpg',
    description:
      'Fast-absorbing brightening serum formulated to visibly boost radiance, even skin tone, and soften fine texture.'
  },
  {
    id: 'tn-20',
    name: 'Lipstick',
    category: 'beauty',
    categoryLabel: 'Beauty',
    craft: 'Velvet Matte Pigment · Shea & Jojoba Oil',
    price: 399,
    originalPrice: 599,
    discount: 33,
    rating: 4.7,
    ratingCount: 186,
    badge: 'Longwear',
    trending: false,
    arrivalOrder: 1,
    sizes: ['4.2 g'],
    color: 'Ruby Atelier',
    colorHex: '#cc1c2f',
    colors: [
      { name: 'Ruby Atelier', hex: '#cc1c2f' },
      { name: 'Plum Berry', hex: '#763b5e' },
      { name: 'Rosewood Nude', hex: '#b87670' }
    ],
    image: 'assets/prod-20-lipstick.jpg',
    description:
      'Rich one-stroke velvet matte lipstick infused with botanical oils for featherlight comfort and 8-hour wear.'
  }
];
