/* ============================================================
   Vansiwala Dresses — Store & Discount Configuration
   ------------------------------------------------------------
   EASY PRICING CONTROL:
   Change ONE number below (e.g. 0 -> 30 -> 50) and the entire
   website (all 234 items, badges, cart, WhatsApp order text)
   updates automatically! Or use the built-in #admin panel.
   ============================================================ */

window.VANSIWALA_CONFIG = {
  /* 1. Storewide discount % (0 = regular price, 30 = 30% OFF, 50 = 50% OFF) */
  globalDiscountPercent: 0,

  /* 2. Optional category-specific discount % (leave null to use globalDiscountPercent) */
  categoryDiscounts: {
    "bal-gopal-poshak": null,
    "khatu-shyam": null,
    "accessories": null,
    "handmade-special": null
  },

  /* 3. Optional single-product discount overrides by product ID, e.g. { "3": 40 } */
  productDiscounts: {},

  /* 4. Price rounding step after discount (1 = exact rupee, 5 = nearest ₹5, 10 = nearest ₹10) */
  roundToNearest: 1,

  /* 5. Sale banner shown at top of catalog when enabled (or automatically when discount > 0) */
  saleBanner: {
    enabled: false,
    badge: "Festive Sale",
    title: "Special Devotional Offer Live Now!",
    subtitle: "Handcrafted Bal Gopal Poshak & Shringar with 1-Year Stitch Warranty"
  },

  /* 6. Cart, shipping & payment settings */
  shipping: {
    freeAbove: 499,
    flatFee: 60,
    dispatchText: "Dispatched in 24–48 hrs · Express Pan-India Delivery"
  },
  upiId: "",
  upiPayeeName: "Vansiwala Dresses",

  /* 7. Consistent store hours & phone */
  phoneDisplay: "+91 96259 79355",
  phoneTel: "+919625979355",
  storeHours: "Mon: 8:00 AM – 7:00 PM · Tue – Sun: 9:00 AM – 7:00 PM IST",
  mapsUrl: "https://www.google.com/maps/place/Vansiwala+Dresses+-+Bal+Gopal+HandMade+Poshak+and+Puja+Bhandar/data=!4m2!3m1!1s0x0:0x40115be75a2a663a",

  /* 8. Admin panel settings (open #admin in URL) */
  adminPin: "110043",
  githubRepo: "vansiwaladresses/vansiwaladresses",
  githubBranch: "main"
};
