/* ============================================================
   Vansiwala Dresses — 2027 Boutique Engine (main.js)
   - Dynamic Global / Category / Product Discount Engine
   - Story Bubbles, Curated Bento Filters, Size Filters & Pagination
   - Multi-item Shringar Bag (Cart) + Combined WhatsApp & UPI Checkout
   - Quick-View Modal & Bal Gopal Size Guide (0–12 no)
   - PIN-protected #admin Dashboard
   ============================================================ */

(function () {
  "use strict";

  var BASE_DATA = window.VANSIWALA_DATA || {
    brand: "Vansiwala Dresses",
    currency: "₹",
    whatsapp: "919625979355",
    categories: [],
    products: [],
  };

  var BASE_CONFIG = window.VANSIWALA_CONFIG || {
    globalDiscountPercent: 0,
    categoryDiscounts: {},
    productDiscounts: {},
    roundToNearest: 1,
    saleBanner: { enabled: false, badge: "Festive Sale", title: "", subtitle: "" },
    shipping: { freeAbove: 499, flatFee: 60, dispatchText: "" },
    upiId: "",
    upiPayeeName: "Vansiwala Dresses",
    phoneDisplay: "+91 96259 79355",
    phoneTel: "+919625979355",
    storeHours: "Mon: 8:00 AM – 7:00 PM · Tue – Sun: 9:00 AM – 7:00 PM IST",
    mapsUrl: "https://www.google.com/maps/place/Vansiwala+Dresses+-+Bal+Gopal+HandMade+Poshak+and+Puja+Bhandar/data=!4m2!3m1!1s0x0:0x40115be75a2a663a",
    adminPin: "110043",
    githubRepo: "vansiwaladresses/vansiwaladresses",
    githubBranch: "main",
  };

  var PAGE_STEP = 24;
  var LS_CART = "vw_cart_v1";
  var LS_CFG_PREVIEW = "vw_admin_preview_config_v1";
  var LS_PROD_PREVIEW = "vw_admin_preview_products_v1";
  var LS_GH_TOKEN = "vw_admin_gh_token_v1";
  var SS_UNLOCKED = "vw_admin_unlocked_v1";

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function loadActiveConfig() {
    var cfg = clone(BASE_CONFIG);
    try {
      var saved = localStorage.getItem(LS_CFG_PREVIEW);
      if (saved) {
        var parsed = JSON.parse(saved);
        Object.keys(parsed).forEach(function (k) {
          if (parsed[k] && typeof parsed[k] === "object" && !Array.isArray(parsed[k]) && cfg[k]) {
            cfg[k] = Object.assign({}, cfg[k], parsed[k]);
          } else {
            cfg[k] = parsed[k];
          }
        });
      }
    } catch (_) {}
    return cfg;
  }

  function loadActiveProducts() {
    try {
      var saved = localStorage.getItem(LS_PROD_PREVIEW);
      if (saved) {
        var arr = JSON.parse(saved);
        if (Array.isArray(arr) && arr.length) return arr;
      }
    } catch (_) {}
    return clone(BASE_DATA.products || []);
  }

  var CONFIG = loadActiveConfig();
  var WORK = loadActiveProducts();
  var WHATSAPP = BASE_DATA.whatsapp || "919625979355";
  var CURRENCY = BASE_DATA.currency || "₹";
  var INLINE_EDIT = false;

  var state = {
    category: "all",
    sizeBucket: "all",
    maxPrice: null,
    sort: "featured",
    query: "",
    limit: PAGE_STEP,
  };

  var cart = [];
  try {
    var rawCart = localStorage.getItem(LS_CART);
    if (rawCart) cart = JSON.parse(rawCart) || [];
  } catch (_) {
    cart = [];
  }

  var grid = document.getElementById("product-grid");
  var chipsEl = document.getElementById("chips");
  var countEl = document.getElementById("result-count");
  var emptyEl = document.getElementById("empty-state");
  var resetFiltersBtn = document.getElementById("reset-filters-btn");
  var loadMoreWrap = document.getElementById("load-more-wrap");
  var loadMoreBtn = document.getElementById("load-more-btn");
  var viewAllBtn = document.getElementById("view-all-btn");

  /* ---------- Helpers ---------- */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatPrice(n) {
    var num = Number(n) || 0;
    return CURRENCY + num.toLocaleString("en-IN");
  }

  function imgPath(image) {
    return "assets/products/" + encodeURIComponent(image);
  }

  function catName(id) {
    var c = (BASE_DATA.categories || []).filter(function (x) { return x.id === id; })[0];
    return c ? c.name : "Handmade Special";
  }

  function findProductById(id) {
    for (var i = 0; i < WORK.length; i++) {
      if (WORK[i].id === id) return WORK[i];
    }
    return null;
  }

  function showToast(message) {
    var toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = message || "Done! 🙏";
    toast.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () {
      toast.classList.remove("show");
    }, 2400);
  }

  /* ---------- Dynamic Pricing Engine ---------- */
  function getDiscountPercent(product) {
    if (!product) return 0;
    var pMap = CONFIG.productDiscounts || {};
    if (pMap[String(product.id)] !== undefined && pMap[String(product.id)] !== null && pMap[String(product.id)] !== "") {
      return Math.max(0, Math.min(90, Number(pMap[String(product.id)]) || 0));
    }
    var cMap = CONFIG.categoryDiscounts || {};
    var catVal = cMap[product.category];
    if (catVal !== undefined && catVal !== null && catVal !== "") {
      return Math.max(0, Math.min(90, Number(catVal) || 0));
    }
    return Math.max(0, Math.min(90, Number(CONFIG.globalDiscountPercent) || 0));
  }

  function getEffectivePricing(product) {
    var base = Math.max(0, Number(product.price) || 0);
    if (base <= 0) {
      return { basePrice: 0, finalPrice: 0, discountPercent: 0, savings: 0, isAsk: true };
    }
    var pct = getDiscountPercent(product);
    if (pct <= 0) {
      return { basePrice: base, finalPrice: base, discountPercent: 0, savings: 0, isAsk: false };
    }
    var raw = base * (1 - pct / 100);
    var step = Math.max(1, Number(CONFIG.roundToNearest) || 1);
    var rounded = Math.max(1, Math.round(raw / step) * step);
    if (rounded > base) rounded = base;
    var actualPct = Math.round(((base - rounded) / base) * 100);
    return {
      basePrice: base,
      finalPrice: rounded,
      discountPercent: actualPct > 0 ? actualPct : pct,
      savings: Math.max(0, base - rounded),
      isAsk: false,
    };
  }

  /* ---------- Size Parsing & Matching ---------- */
  function extractSizeRange(name) {
    var m = name.match(/Size\s*(\d+)\s*(?:-|to)\s*(\d+)\s*no/i);
    if (m) {
      var min = parseInt(m[1], 10);
      var max = parseInt(m[2], 10);
      if (min > max) { var t = min; min = max; max = t; }
      return { min: min, max: max };
    }
    var single = name.match(/Size\s*(\d+)\s*no/i);
    if (single) {
      var n = parseInt(single[1], 10);
      return { min: n, max: n };
    }
    return null;
  }

  function parseSizeOptions(product) {
    var name = product.name || "";
    if (/Small\s*\/\s*Medium\s*\/\s*Large/i.test(name)) {
      return ["Small", "Medium", "Large"];
    }
    var r = extractSizeRange(name);
    if (r) {
      var opts = [];
      var end = Math.min(r.max, r.min + 13);
      for (var i = r.min; i <= end; i++) {
        opts.push(i + " no");
      }
      return opts;
    }
    return ["Standard"];
  }

  function matchesSizeBucket(product, bucket) {
    if (bucket === "all") return true;
    var r = extractSizeRange(product.name || "");
    if (!r) return false;
    var parts = bucket.split("-");
    var bMin = parseInt(parts[0], 10);
    var bMax = parseInt(parts[1], 10);
    return r.min <= bMax && r.max >= bMin;
  }

  /* ---------- WhatsApp Single-Item Link ---------- */
  function singleWaLink(product, chosenSize) {
    var pr = getEffectivePricing(product);
    var sizeLine = chosenSize ? "\n📏 Size: " + chosenSize : "";
    var priceLine = pr.isAsk
      ? "💰 Price: Please share price"
      : "💰 Price: " + formatPrice(pr.finalPrice) + (pr.discountPercent > 0 ? " (" + pr.discountPercent + "% OFF, MRP " + formatPrice(pr.basePrice) + ")" : "");
    var msg =
      "🙏 Jai Shri Krishna! I would like to order from Vansiwala Dresses:\n\n" +
      "🪔 Product: " + product.name + sizeLine + "\n" +
      priceLine + "\n" +
      "🖼 Image ref: " + product.image + "\n\n" +
      "Please confirm availability and delivery details. Thank you!";
    return "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(msg);
  }

  /* ---------- Banner & Store Info Sync ---------- */
  function syncStoreMetaAndBanner() {
    var hoursEl = document.getElementById("store-hours-display");
    if (hoursEl && CONFIG.storeHours) {
      hoursEl.textContent = CONFIG.storeHours;
    }
    var footerHoursEl = document.getElementById("footer-hours");
    if (footerHoursEl && CONFIG.storeHours) {
      footerHoursEl.textContent = "🕘 " + CONFIG.storeHours;
    }
    var mapsEl = document.getElementById("store-maps-link");
    if (mapsEl && CONFIG.mapsUrl) mapsEl.href = CONFIG.mapsUrl;
    var revEl = document.getElementById("google-reviews-link");
    if (revEl && CONFIG.mapsUrl) revEl.href = CONFIG.mapsUrl;

    var banner = document.getElementById("sale-banner");
    var badge = document.getElementById("sale-banner-badge");
    var title = document.getElementById("sale-banner-title");
    var sub = document.getElementById("sale-banner-subtitle");
    if (!banner) return;

    var globalPct = Number(CONFIG.globalDiscountPercent) || 0;
    var hasCatSale = Object.keys(CONFIG.categoryDiscounts || {}).some(function (k) {
      return Number(CONFIG.categoryDiscounts[k]) > 0;
    });
    var sb = CONFIG.saleBanner || {};
    var shouldShow = Boolean(sb.enabled) || globalPct > 0 || hasCatSale;

    if (!shouldShow) {
      banner.classList.add("hidden");
      return;
    }
    banner.classList.remove("hidden");
    badge.textContent = sb.badge || (globalPct > 0 ? "Flat " + globalPct + "% OFF" : "Special Offer");
    title.textContent = sb.title || (globalPct > 0 ? "Storewide " + globalPct + "% OFF Sale Live Now!" : "Festive Offer Live on Selected Collections!");
    sub.textContent = sb.subtitle || ("Free Pan-India delivery on orders above " + formatPrice((CONFIG.shipping && CONFIG.shipping.freeAbove) || 499));
  }

  function syncPreviewBadge() {
    var hasPreview = Boolean(localStorage.getItem(LS_CFG_PREVIEW) || localStorage.getItem(LS_PROD_PREVIEW));
    var existing = document.getElementById("vw-preview-pill");
    if (hasPreview && !existing) {
      var b = document.createElement("button");
      b.id = "vw-preview-pill";
      b.type = "button";
      b.className = "vw-admin-preview-badge";
      b.textContent = "👁️ Admin Preview Active (Click to Edit)";
      b.addEventListener("click", openAdmin);
      document.body.appendChild(b);
    } else if (!hasPreview && existing) {
      existing.remove();
    }
  }

  /* ---------- Cart Logic ---------- */
  function saveCart() {
    try {
      localStorage.setItem(LS_CART, JSON.stringify(cart));
    } catch (_) {}
  }

  function totalCartCount() {
    return cart.reduce(function (sum, item) { return sum + (item.qty || 0); }, 0);
  }

  function productQtyInCart(productId) {
    return cart.reduce(function (sum, item) {
      return item.id === productId ? sum + (item.qty || 0) : sum;
    }, 0);
  }

  function addToCart(productId, size) {
    var p = findProductById(productId);
    if (!p) return;
    var chosen = size || parseSizeOptions(p)[0];
    for (var i = 0; i < cart.length; i++) {
      if (cart[i].id === productId && cart[i].size === chosen) {
        cart[i].qty += 1;
        saveCart();
        updateCartUI();
        renderGrid();
        showToast("Added to Bag (" + chosen + ") 🛍️");
        return;
      }
    }
    cart.push({ id: productId, size: chosen, qty: 1 });
    saveCart();
    updateCartUI();
    renderGrid();
    showToast("Added to Bag (" + chosen + ") 🛍️");
  }

  function updateCartItemQty(index, delta) {
    if (!cart[index]) return;
    cart[index].qty += delta;
    if (cart[index].qty <= 0) cart.splice(index, 1);
    saveCart();
    updateCartUI();
    renderGrid();
  }

  function adjustDefaultProductQty(productId, delta) {
    var p = findProductById(productId);
    if (!p) return;
    for (var i = cart.length - 1; i >= 0; i--) {
      if (cart[i].id === productId) {
        updateCartItemQty(i, delta);
        return;
      }
    }
    if (delta > 0) addToCart(productId);
  }

  function updateCartUI() {
    var count = totalCartCount();
    var hBadge = document.getElementById("header-cart-count");
    var dBadge = document.getElementById("dock-cart-count");
    if (hBadge) hBadge.textContent = count;
    if (dBadge) dBadge.textContent = count;

    var listEl = document.getElementById("cart-items-list");
    var emptyCartEl = document.getElementById("cart-empty");
    var formEl = document.getElementById("cart-customer-form");
    var footerEl = document.getElementById("cart-footer");
    var shipMsgEl = document.getElementById("cart-shipping-msg");
    var shipBarEl = document.getElementById("cart-shipping-bar");

    if (!listEl) return;

    var shipCfg = CONFIG.shipping || { freeAbove: 499, flatFee: 60 };
    var freeAbove = Number(shipCfg.freeAbove) || 499;
    var flatFee = Number(shipCfg.flatFee) || 0;

    if (!cart.length) {
      listEl.innerHTML = "";
      emptyCartEl.classList.remove("hidden");
      formEl.classList.add("hidden");
      footerEl.classList.add("hidden");
      shipMsgEl.textContent = "Add items worth " + formatPrice(freeAbove) + " for FREE Pan-India shipping!";
      shipBarEl.style.width = "0%";
      return;
    }

    emptyCartEl.classList.add("hidden");
    formEl.classList.remove("hidden");
    footerEl.classList.remove("hidden");

    var subtotal = 0;
    var savingsTotal = 0;
    var validRows = [];

    cart.forEach(function (item, idx) {
      var p = findProductById(item.id);
      if (!p) return;
      var pr = getEffectivePricing(p);
      var lineTotal = pr.finalPrice * item.qty;
      subtotal += lineTotal;
      savingsTotal += pr.savings * item.qty;
      validRows.push({ item: item, idx: idx, p: p, pr: pr, lineTotal: lineTotal });
    });

    listEl.innerHTML = validRows.map(function (row) {
      var p = row.p;
      var pr = row.pr;
      var unitHtml = pr.isAsk
        ? '<span style="font-size:0.76rem; font-weight:600; color:var(--sindoor);">Complimentary / Ask</span>'
        : '<span style="font-weight:700; color:var(--sindoor); font-size:0.88rem;">' + formatPrice(pr.finalPrice) + "</span>" +
          (pr.discountPercent > 0 ? ' <span style="font-size:0.72rem; text-decoration:line-through; color:var(--ink-muted);">' + formatPrice(pr.basePrice) + "</span>" : "");
      return (
        '<div class="vw-cart-item">' +
          '<img src="' + imgPath(p.image) + '" alt="' + escapeHtml(p.name) + '" />' +
          '<div style="min-width:0;">' +
            '<div style="display:flex; justify-content:space-between; gap:0.4rem;">' +
              '<p class="font-display" style="font-size:0.86rem; font-weight:600; margin:0; line-height:1.3;">' + escapeHtml(p.name) + "</p>" +
              '<button type="button" data-cart-remove="' + row.idx + '" style="font-size:0.78rem; color:var(--ink-muted); background:transparent; border:0; cursor:pointer;" aria-label="Remove">✕</button>' +
            "</div>" +
            '<p style="font-size:0.74rem; color:var(--ink-muted); margin:0.2rem 0 0;">Size: <strong>' + escapeHtml(row.item.size) + "</strong></p>" +
            '<div style="display:flex; align-items:center; justify-content:space-between; gap:0.4rem; margin-top:0.45rem;">' +
              '<div>' + unitHtml + "</div>" +
              '<div style="display:inline-flex; align-items:center; border:1px solid var(--border); border-radius:9999px; overflow:hidden; background:var(--sand);">' +
                '<button type="button" data-cart-dec="' + row.idx + '" style="padding:0.15rem 0.55rem; font-weight:700; color:var(--sindoor); background:transparent; border:0; cursor:pointer;">−</button>' +
                '<span style="padding:0 0.4rem; font-size:0.76rem; font-weight:700;">' + row.item.qty + "</span>" +
                '<button type="button" data-cart-inc="' + row.idx + '" style="padding:0.15rem 0.55rem; font-weight:700; color:var(--sindoor); background:transparent; border:0; cursor:pointer;">+</button>' +
              "</div>" +
            "</div>" +
          "</div>" +
        "</div>"
      );
    }).join("");

    var payMode = (document.getElementById("cust-pay") && document.getElementById("cust-pay").value) || "";
    var isPickup = payMode.indexOf("Pickup") !== -1;
    var shippingFee = isPickup || subtotal >= freeAbove ? 0 : flatFee;
    var total = subtotal + shippingFee;

    if (isPickup) {
      shipMsgEl.textContent = "🏪 Store Pickup selected — ₹0 delivery fee at Najafgarh!";
      shipBarEl.style.width = "100%";
    } else if (subtotal >= freeAbove) {
      shipMsgEl.textContent = "🎉 You unlocked FREE Pan-India delivery!";
      shipBarEl.style.width = "100%";
    } else {
      var remaining = freeAbove - subtotal;
      var pct = Math.min(100, Math.round((subtotal / freeAbove) * 100));
      shipMsgEl.textContent = "Add " + formatPrice(remaining) + " more for FREE Pan-India delivery!";
      shipBarEl.style.width = pct + "%";
    }

    document.getElementById("cart-subtotal").textContent = formatPrice(subtotal);
    document.getElementById("cart-shipping-fee").textContent = shippingFee === 0 ? "FREE" : formatPrice(shippingFee);
    document.getElementById("cart-total").textContent = formatPrice(total);

    var savRow = document.getElementById("cart-savings-row");
    if (savingsTotal > 0) {
      savRow.classList.remove("hidden");
      document.getElementById("cart-savings").textContent = "-" + formatPrice(savingsTotal);
    } else {
      savRow.classList.add("hidden");
    }

    var upiBtn = document.getElementById("cart-upi-btn");
    if (upiBtn && CONFIG.upiId && total > 0) {
      upiBtn.classList.remove("hidden");
      upiBtn.href =
        "upi://pay?pa=" + encodeURIComponent(CONFIG.upiId) +
        "&pn=" + encodeURIComponent(CONFIG.upiPayeeName || "Vansiwala Dresses") +
        "&am=" + encodeURIComponent(String(total)) +
        "&cu=INR&tn=" + encodeURIComponent("Vansiwala Dresses Order (" + count + " items)");
    } else if (upiBtn) {
      upiBtn.classList.add("hidden");
    }
  }

  function buildCheckoutSummary(customer) {
    var cust = customer || {};
    var name = (cust.name !== undefined ? cust.name : (document.getElementById("cust-name") && document.getElementById("cust-name").value) || "").trim();
    var phone = (cust.phone !== undefined ? cust.phone : (document.getElementById("cust-phone") && document.getElementById("cust-phone").value) || "").trim();
    var city = (cust.city !== undefined ? cust.city : (document.getElementById("cust-city") && document.getElementById("cust-city").value) || "").trim();
    var pay = (cust.pay !== undefined ? cust.pay : (document.getElementById("cust-pay") && document.getElementById("cust-pay").value) || "").trim();

    var subtotal = 0;
    var savingsTotal = 0;
    var lines = [];

    cart.forEach(function (item, idx) {
      var p = findProductById(item.id);
      if (!p) return;
      var pr = getEffectivePricing(p);
      var lineTotal = pr.finalPrice * item.qty;
      subtotal += lineTotal;
      savingsTotal += pr.savings * item.qty;
      var priceStr = pr.isAsk ? "Complimentary / Ask" : formatPrice(lineTotal);
      lines.push((idx + 1) + ". " + p.name + " [Size: " + item.size + "] × " + item.qty + " = " + priceStr);
    });

    var shipCfg = CONFIG.shipping || { freeAbove: 499, flatFee: 60 };
    var freeAbove = Number(shipCfg.freeAbove) || 499;
    var flatFee = Number(shipCfg.flatFee) || 0;
    var isPickup = pay.indexOf("Pickup") !== -1;
    var shippingFee = isPickup || subtotal >= freeAbove ? 0 : flatFee;
    var total = subtotal + shippingFee;

    var msg = "🙏 Jai Shri Krishna! New Combined Order from Vansiwala Dresses:\n\n";
    msg += lines.join("\n") + "\n\n";
    msg += "Subtotal: " + formatPrice(subtotal) + "\n";
    if (savingsTotal > 0) msg += "Sale Savings: -" + formatPrice(savingsTotal) + "\n";
    msg += "Delivery: " + (shippingFee === 0 ? "FREE" : formatPrice(shippingFee)) + "\n";
    msg += "Total Payable: " + formatPrice(total) + "\n\n";
    if (name) msg += "Name: " + name + "\n";
    if (phone) msg += "Phone: " + phone + "\n";
    if (city) msg += "Address / City: " + city + "\n";
    if (pay) msg += "Payment: " + pay + "\n";
    msg += "\nPlease confirm stock and dispatch details. Thank you!";

    return {
      subtotal: subtotal,
      savingsTotal: savingsTotal,
      shippingFee: shippingFee,
      total: total,
      message: msg,
      whatsappUrl: "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(msg),
    };
  }

  function checkoutOnWhatsApp() {
    if (!cart.length) return;
    var summary = buildCheckoutSummary();
    window.open(summary.whatsappUrl, "_blank", "noopener");
    showToast("Opening WhatsApp with your complete bag… 🙏");
  }

  /* ---------- Render Category Chips & Catalog Grid ---------- */
  function renderChips() {
    var chips = [{ id: "all", name: "All Items" }].concat(BASE_DATA.categories || []);
    chipsEl.innerHTML = chips.map(function (c) {
      var count = c.id === "all"
        ? WORK.length
        : WORK.filter(function (p) { return p.category === c.id; }).length;
      return (
        '<button type="button" data-cat="' + c.id + '" class="chip ' +
        (state.category === c.id ? "active" : "") + '">' +
        escapeHtml(c.name) + ' <span style="opacity:0.65;">(' + count + ")</span></button>"
      );
    }).join("");
  }

  function visibleProducts() {
    var q = state.query.trim().toLowerCase();
    var filtered = WORK.filter(function (p) {
      var okCat = state.category === "all" || p.category === state.category;
      var okSize = matchesSizeBucket(p, state.sizeBucket);
      var okMax = state.maxPrice === null || (getEffectivePricing(p).finalPrice > 0 && getEffectivePricing(p).finalPrice <= state.maxPrice);
      var okQ = !q || (p.name + " " + catName(p.category)).toLowerCase().indexOf(q) !== -1;
      return okCat && okSize && okMax && okQ;
    });

    if (state.sort === "price-asc") {
      filtered.sort(function (a, b) { return getEffectivePricing(a).finalPrice - getEffectivePricing(b).finalPrice; });
    } else if (state.sort === "price-desc") {
      filtered.sort(function (a, b) { return getEffectivePricing(b).finalPrice - getEffectivePricing(a).finalPrice; });
    } else if (state.sort === "discount-desc") {
      filtered.sort(function (a, b) { return getEffectivePricing(b).discountPercent - getEffectivePricing(a).discountPercent; });
    }
    return filtered;
  }

  function renderGrid() {
    var list = visibleProducts();

    var hasFilters = state.category !== "all" || state.sizeBucket !== "all" || state.maxPrice !== null || state.query.trim() !== "" || state.sort !== "featured";
    if (resetFiltersBtn) resetFiltersBtn.classList.toggle("hidden", !hasFilters);

    if (!list.length) {
      grid.innerHTML = "";
      emptyEl.classList.remove("hidden");
      loadMoreWrap.classList.add("hidden");
      countEl.textContent = "Showing 0 of " + WORK.length + " pieces";
      return;
    }

    emptyEl.classList.add("hidden");
    var shownList = list.slice(0, state.limit);
    var remaining = list.length - shownList.length;

    if (remaining > 0) {
      countEl.textContent = "Showing " + shownList.length + " of " + list.length + " handcrafted pieces";
      loadMoreWrap.classList.remove("hidden");
      loadMoreBtn.textContent = "Load " + Math.min(PAGE_STEP, remaining) + " More (" + remaining + " left)";
      viewAllBtn.textContent = "View All " + list.length;
    } else {
      countEl.textContent = "Showing " + list.length + " of " + WORK.length + " handcrafted pieces";
      loadMoreWrap.classList.add("hidden");
    }

    grid.innerHTML = shownList.map(function (p) {
      var wi = WORK.indexOf(p);
      var pr = getEffectivePricing(p);
      var inBagQty = productQtyInCart(p.id);

      var discountBadge = pr.discountPercent > 0
        ? '<span class="vw-discount-badge">-' + pr.discountPercent + "%</span>"
        : "";

      var metaRight = p.warranty !== false ? "🛡️ 1-Yr Warranty" : "Handpicked";

      var priceHtml = pr.isAsk
        ? '<span class="b-price-now" style="font-size:0.86rem;">Complimentary / Ask</span>'
        : '<span data-price-wi="' + wi + '" class="b-price-now">' + formatPrice(pr.finalPrice) + "</span>" +
          (pr.discountPercent > 0
            ? ' <span class="b-price-mrp">' + formatPrice(pr.basePrice) + "</span>"
            : "");

      var actionHtml = INLINE_EDIT
        ? ""
        : '<div class="b-card-actions">' +
            (inBagQty > 0
              ? '<div class="vw-qty-box">' +
                  '<button type="button" data-card-dec="' + p.id + '" class="vw-qty-btn" aria-label="Decrease quantity">−</button>' +
                  '<span class="vw-qty-val">' + inBagQty + ' in Bag</span>' +
                  '<button type="button" data-card-inc="' + p.id + '" class="vw-qty-btn" aria-label="Increase quantity">+</button>' +
                "</div>"
              : '<button type="button" data-add-bag="' + p.id + '" class="vw-add-btn">+ Add to Bag</button>') +
            '<a href="' + singleWaLink(p) + '" target="_blank" rel="noopener" data-wa="1" class="b-card-wa-icon" aria-label="Quick order on WhatsApp" title="Quick order on WhatsApp">💬</a>' +
          "</div>";

      var editPanel = INLINE_EDIT
        ? '<div class="edit-panel" style="margin-top:0.65rem; padding-top:0.65rem; border-top:1px solid var(--border); display:flex; flex-direction:column; gap:0.45rem;">' +
            '<label><span class="vw-label">Category</span>' +
              '<select data-e="cat" data-i="' + wi + '" class="vw-input" style="padding:0.35rem 0.5rem; font-size:0.76rem;">' +
              (BASE_DATA.categories || []).map(function (c) {
                return '<option value="' + c.id + '"' + (p.category === c.id ? " selected" : "") + ">" + escapeHtml(c.name) + "</option>";
              }).join("") + "</select></label>" +
            '<label><span class="vw-label">Base MRP (₹)</span>' +
              '<input data-e="price" data-i="' + wi + '" type="number" min="0" step="1" value="' + p.price + '" class="vw-input" style="padding:0.35rem 0.5rem; font-size:0.76rem;" /></label>' +
            '<label><span class="vw-label">Name</span>' +
              '<input data-e="name" data-i="' + wi + '" value="' + escapeHtml(p.name) + '" class="vw-input" style="padding:0.35rem 0.5rem; font-size:0.76rem;" /></label>' +
          "</div>"
        : "";

      var sizesAttr = escapeHtml(parseSizeOptions(p).join(","));
      return (
        '<article class="b-card" data-product-id="' + p.id + '" data-category="' + escapeHtml(p.category) +
          '" data-price="' + pr.finalPrice + '" data-base-price="' + pr.basePrice +
          '" data-discount="' + pr.discountPercent + '" data-sizes="' + sizesAttr +
          '" data-warranty="' + (p.warranty !== false ? "true" : "false") + '">' +
          '<div class="b-card-media">' +
            '<button type="button" data-qv="' + p.id + '" class="vw-card-thumb-btn" aria-label="Quick view ' + escapeHtml(p.name) + '">' +
              '<img src="' + imgPath(p.image) + '" alt="' + escapeHtml(p.name) + '" loading="lazy" onerror="this.style.display=\'none\'" />' +
            "</button>" +
            discountBadge +
          "</div>" +
          '<div class="b-card-body">' +
            '<div class="b-card-meta"><span>' + escapeHtml(catName(p.category)) + "</span><span>" + metaRight + "</span></div>" +
            '<button type="button" data-qv="' + p.id + '" class="vw-card-title-btn">' +
              "<h3>" + escapeHtml(p.name) + "</h3>" +
            "</button>" +
            '<div class="b-card-price-row">' + priceHtml + "</div>" +
            actionHtml +
            editPanel +
          "</div>" +
        "</article>"
      );
    }).join("");
  }

  function apply() {
    renderChips();
    renderGrid();
  }

  /* ---------- Quick-View Modal ---------- */
  var qvState = { productId: null, size: "Standard" };

  function openQuickView(productId) {
    var p = findProductById(productId);
    if (!p) return;
    var sizes = parseSizeOptions(p);
    qvState.productId = productId;
    qvState.size = sizes[0];

    var pr = getEffectivePricing(p);
    document.getElementById("qv-category").textContent = catName(p.category);
    var imgEl = document.getElementById("qv-img");
    imgEl.src = imgPath(p.image);
    imgEl.alt = p.name;
    document.getElementById("qv-title").textContent = p.name;

    var priceHtml = pr.isAsk
      ? '<span class="b-price-now">Complimentary / Ask on WhatsApp</span>'
      : '<span class="b-price-now" style="font-size:1.5rem;">' + formatPrice(pr.finalPrice) + "</span>" +
        (pr.discountPercent > 0
          ? '<span class="b-price-mrp" style="font-size:0.9rem;">' + formatPrice(pr.basePrice) + "</span>" +
            '<span style="font-size:0.75rem; font-weight:700; background:#b91c1c; color:#fff; padding:0.15rem 0.6rem; border-radius:9999px;">' + pr.discountPercent + "% OFF</span>"
          : "");
    document.getElementById("qv-price-row").innerHTML = priceHtml;

    document.getElementById("qv-warranty").textContent =
      p.warranty !== false ? "🛡️ Covered by 1-Year Handmade Stitch Warranty" : "✨ Handpicked Shringar & Puja Item";

    var sizeWrap = document.getElementById("qv-size-options");
    sizeWrap.innerHTML = sizes.map(function (sz, idx) {
      return '<button type="button" data-qv-size="' + escapeHtml(sz) + '" class="vw-size-chip' + (idx === 0 ? " active" : "") + '">' + escapeHtml(sz) + "</button>";
    }).join("");

    document.getElementById("qv-wa-btn").href = singleWaLink(p, qvState.size);
    document.getElementById("product-modal-backdrop").classList.add("open");
  }

  function closeQuickView() {
    document.getElementById("product-modal-backdrop").classList.remove("open");
  }

  function openCart() {
    updateCartUI();
    document.getElementById("cart-drawer-backdrop").classList.add("open");
  }
  function closeCart() {
    document.getElementById("cart-drawer-backdrop").classList.remove("open");
  }
  function openSizeGuide() {
    document.getElementById("size-guide-backdrop").classList.add("open");
  }
  function closeSizeGuide() {
    document.getElementById("size-guide-backdrop").classList.remove("open");
  }

  /* ---------- Admin Control Panel (#admin / #edit) ---------- */
  function isAdminUnlocked() {
    return sessionStorage.getItem(SS_UNLOCKED) === "1";
  }

  function populateAdminInputs() {
    document.getElementById("adm-global-disc").value = Number(CONFIG.globalDiscountPercent) || 0;
    document.getElementById("adm-round").value = String(CONFIG.roundToNearest || 1);

    var cd = CONFIG.categoryDiscounts || {};
    document.getElementById("adm-cat-poshak").value = cd["bal-gopal-poshak"] !== null && cd["bal-gopal-poshak"] !== undefined ? cd["bal-gopal-poshak"] : "";
    document.getElementById("adm-cat-khatu").value = cd["khatu-shyam"] !== null && cd["khatu-shyam"] !== undefined ? cd["khatu-shyam"] : "";
    document.getElementById("adm-cat-acc").value = cd["accessories"] !== null && cd["accessories"] !== undefined ? cd["accessories"] : "";
    document.getElementById("adm-cat-special").value = cd["handmade-special"] !== null && cd["handmade-special"] !== undefined ? cd["handmade-special"] : "";

    var sb = CONFIG.saleBanner || {};
    document.getElementById("adm-banner-on").checked = Boolean(sb.enabled);
    document.getElementById("adm-banner-badge").value = sb.badge || "";
    document.getElementById("adm-banner-title").value = sb.title || "";
    document.getElementById("adm-free-ship").value = (CONFIG.shipping && CONFIG.shipping.freeAbove) || 499;
    document.getElementById("adm-upi").value = CONFIG.upiId || "";
    document.getElementById("adm-hours").value = CONFIG.storeHours || "";
    document.getElementById("adm-gh-token").value = localStorage.getItem(LS_GH_TOKEN) || "";

    syncAdminPresets();
    var toggleBtn = document.getElementById("adm-toggle-inline");
    if (toggleBtn) {
      toggleBtn.textContent = INLINE_EDIT ? "Disable Inline Product Card Editor" : "Enable Inline Product Card Editor";
    }
  }

  function syncAdminPresets() {
    var val = Number(document.getElementById("adm-global-disc").value) || 0;
    [].slice.call(document.querySelectorAll("[data-preset]")).forEach(function (btn) {
      btn.classList.toggle("active", Number(btn.getAttribute("data-preset")) === val);
    });
  }

  function readAdminFormIntoConfig() {
    function optNum(id) {
      var raw = document.getElementById(id).value.trim();
      return raw === "" ? null : Math.max(0, Math.min(90, Number(raw) || 0));
    }
    CONFIG.globalDiscountPercent = Math.max(0, Math.min(90, Number(document.getElementById("adm-global-disc").value) || 0));
    CONFIG.roundToNearest = Math.max(1, Number(document.getElementById("adm-round").value) || 1);
    CONFIG.categoryDiscounts = {
      "bal-gopal-poshak": optNum("adm-cat-poshak"),
      "khatu-shyam": optNum("adm-cat-khatu"),
      "accessories": optNum("adm-cat-acc"),
      "handmade-special": optNum("adm-cat-special"),
    };
    CONFIG.saleBanner = {
      enabled: document.getElementById("adm-banner-on").checked,
      badge: document.getElementById("adm-banner-badge").value.trim() || "Festive Sale",
      title: document.getElementById("adm-banner-title").value.trim(),
      subtitle: (CONFIG.saleBanner && CONFIG.saleBanner.subtitle) || "",
    };
    CONFIG.shipping = Object.assign({}, CONFIG.shipping || {}, {
      freeAbove: Math.max(0, Number(document.getElementById("adm-free-ship").value) || 0),
    });
    CONFIG.upiId = document.getElementById("adm-upi").value.trim();
    CONFIG.storeHours = document.getElementById("adm-hours").value.trim() || CONFIG.storeHours;
  }

  function buildStoreConfigJsText() {
    return (
      "/* Vansiwala Dresses — Store & Discount Configuration */\n" +
      "window.VANSIWALA_CONFIG = " + JSON.stringify(CONFIG, null, 2) + ";\n"
    );
  }

  function buildCatalogObject() {
    var catalog = {};
    Object.keys(BASE_DATA).forEach(function (k) { catalog[k] = BASE_DATA[k]; });
    catalog.products = WORK;
    return catalog;
  }

  function buildDataJsText() {
    return (
      "/* Auto-generated by Vansiwala Store Admin. */\n" +
      "window.VANSIWALA_DATA = " + JSON.stringify(buildCatalogObject(), null, 2) + ";\n"
    );
  }

  function downloadTextFile(filename, content) {
    var blob = new Blob([content], { type: "text/javascript;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function setAdminStatus(msg) {
    var el = document.getElementById("adm-status");
    if (el) el.textContent = msg;
  }

  function applyAdminPreview() {
    readAdminFormIntoConfig();
    localStorage.setItem(LS_CFG_PREVIEW, JSON.stringify(CONFIG));
    localStorage.setItem(LS_PROD_PREVIEW, JSON.stringify(WORK));
    syncStoreMetaAndBanner();
    syncPreviewBadge();
    renderGrid();
    updateCartUI();
    setAdminStatus("Live preview updated in this browser ✓");
    showToast("Discounts updated live (" + CONFIG.globalDiscountPercent + "% OFF) ✓");
  }

  function toBase64Utf8(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function commitFileToGithub(token, repo, branch, path, content, message) {
    var apiUrl = "https://api.github.com/repos/" + repo + "/contents/" + path;
    return fetch(apiUrl + "?ref=" + encodeURIComponent(branch), {
      headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" },
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (meta) {
        var body = {
          message: message,
          content: toBase64Utf8(content),
          branch: branch,
        };
        if (meta && meta.sha) body.sha = meta.sha;
        return fetch(apiUrl, {
          method: "PUT",
          headers: {
            Authorization: "Bearer " + token,
            Accept: "application/vnd.github+json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        });
      })
      .then(function (r) {
        if (!r.ok) return r.json().then(function (e) { throw new Error(e.message || ("HTTP " + r.status)); });
        return r.json();
      });
  }

  function publishToGithub() {
    readAdminFormIntoConfig();
    var token = document.getElementById("adm-gh-token").value.trim();
    if (!token) {
      setAdminStatus("Enter your GitHub Personal Access Token first.");
      return;
    }
    localStorage.setItem(LS_GH_TOKEN, token);
    var repo = CONFIG.githubRepo || "vansiwaladresses/vansiwaladresses";
    var branch = CONFIG.githubBranch || "main";
    setAdminStatus("Publishing to GitHub (" + repo + ")…");

    commitFileToGithub(
      token,
      repo,
      branch,
      "assets/js/store-config.js",
      buildStoreConfigJsText(),
      "Update store discount config (" + CONFIG.globalDiscountPercent + "% global discount)"
    )
      .then(function () {
        if (INLINE_EDIT) {
          return commitFileToGithub(token, repo, branch, "products.json", JSON.stringify(buildCatalogObject(), null, 2), "Update catalog products.json")
            .then(function () {
              return commitFileToGithub(token, repo, branch, "assets/js/data.js", buildDataJsText(), "Update catalog data.js");
            });
        }
      })
      .then(function () {
        localStorage.removeItem(LS_CFG_PREVIEW);
        localStorage.removeItem(LS_PROD_PREVIEW);
        syncStoreMetaAndBanner();
        syncPreviewBadge();
        renderGrid();
        setAdminStatus("Published live to GitHub! Site updates in ~60 sec ✓");
        showToast("Published to GitHub Pages 🚀");
      })
      .catch(function (err) {
        setAdminStatus("GitHub publish failed: " + err.message);
      });
  }

  function saveToLocalServer() {
    readAdminFormIntoConfig();
    setAdminStatus("Saving to local tools/server.py…");
    Promise.all([
      fetch("api/save-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(CONFIG),
      }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); }),
      fetch("api/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildCatalogObject()),
      }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); }),
    ])
      .then(function () {
        localStorage.removeItem(LS_CFG_PREVIEW);
        localStorage.removeItem(LS_PROD_PREVIEW);
        syncStoreMetaAndBanner();
        syncPreviewBadge();
        renderGrid();
        setAdminStatus("Saved to store-config.js, products.json & data.js ✓");
        showToast("Saved locally ✓");
      })
      .catch(function () {
        setAdminStatus("Local server not running — use 'Apply Live Preview', 'Download', or 'Publish to GitHub'.");
      });
  }

  function openAdmin() {
    var drawer = document.getElementById("admin-drawer-backdrop");
    drawer.classList.add("open");
    var gate = document.getElementById("admin-pin-gate");
    var controls = document.getElementById("admin-controls");
    if (isAdminUnlocked()) {
      gate.classList.add("hidden");
      controls.classList.remove("hidden");
      populateAdminInputs();
    } else {
      gate.classList.remove("hidden");
      controls.classList.add("hidden");
      document.getElementById("admin-pin-error").classList.add("hidden");
      document.getElementById("admin-pin-input").value = "";
    }
  }

  function closeAdmin() {
    document.getElementById("admin-drawer-backdrop").classList.remove("open");
  }

  /* ---------- Event Wiring ---------- */
  chipsEl.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-cat]");
    if (!btn) return;
    state.category = btn.getAttribute("data-cat");
    state.maxPrice = null;
    state.limit = PAGE_STEP;
    apply();
  });

  document.getElementById("size-chips").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-size]");
    if (!btn) return;
    state.sizeBucket = btn.getAttribute("data-size");
    state.limit = PAGE_STEP;
    [].slice.call(document.querySelectorAll("#size-chips [data-size]")).forEach(function (el) {
      el.classList.toggle("active", el === btn);
    });
    renderGrid();
  });

  document.getElementById("catalog-sort").addEventListener("change", function (e) {
    state.sort = e.target.value;
    state.limit = PAGE_STEP;
    renderGrid();
  });

  loadMoreBtn.addEventListener("click", function () {
    state.limit += PAGE_STEP;
    renderGrid();
  });

  viewAllBtn.addEventListener("click", function () {
    state.limit = WORK.length;
    renderGrid();
  });

  function resetAllFilters() {
    state.category = "all";
    state.sizeBucket = "all";
    state.maxPrice = null;
    state.sort = "featured";
    state.query = "";
    state.limit = PAGE_STEP;
    document.getElementById("catalog-sort").value = "featured";
    [].slice.call(document.querySelectorAll("#size-chips [data-size]")).forEach(function (el) {
      el.classList.toggle("active", el.getAttribute("data-size") === "all");
    });
    searches.forEach(function (inp) { inp.value = ""; });
    apply();
  }

  if (resetFiltersBtn) {
    resetFiltersBtn.addEventListener("click", resetAllFilters);
  }

  document.addEventListener("click", function (e) {
    var catNav = e.target.closest("[data-cat-nav]");
    if (catNav) {
      resetAllFilters();
      state.category = catNav.getAttribute("data-cat-nav");
      apply();
      closeMenu();
      document.getElementById("catalog").scrollIntoView({ behavior: "smooth" });
      return;
    }

    var storyCat = e.target.closest("[data-story-cat]");
    if (storyCat) {
      resetAllFilters();
      state.category = storyCat.getAttribute("data-story-cat");
      apply();
      document.getElementById("catalog").scrollIntoView({ behavior: "smooth" });
      return;
    }

    var storyQuery = e.target.closest("[data-story-query]");
    if (storyQuery) {
      resetAllFilters();
      setQuery(storyQuery.getAttribute("data-story-query"));
      document.getElementById("catalog").scrollIntoView({ behavior: "smooth" });
      return;
    }

    var storyUnder = e.target.closest("[data-story-under]");
    if (storyUnder) {
      resetAllFilters();
      state.maxPrice = Number(storyUnder.getAttribute("data-story-under")) || 50;
      apply();
      document.getElementById("catalog").scrollIntoView({ behavior: "smooth" });
      return;
    }

    var qvBtn = e.target.closest("[data-qv]");
    if (qvBtn) {
      openQuickView(parseInt(qvBtn.getAttribute("data-qv"), 10));
      return;
    }

    var addBtn = e.target.closest("[data-add-bag]");
    if (addBtn) {
      addToCart(parseInt(addBtn.getAttribute("data-add-bag"), 10));
      return;
    }

    var incCard = e.target.closest("[data-card-inc]");
    if (incCard) {
      adjustDefaultProductQty(parseInt(incCard.getAttribute("data-card-inc"), 10), 1);
      return;
    }

    var decCard = e.target.closest("[data-card-dec]");
    if (decCard) {
      adjustDefaultProductQty(parseInt(decCard.getAttribute("data-card-dec"), 10), -1);
      return;
    }

    if (e.target.closest("[data-wa]")) {
      showToast("Opening WhatsApp… 🙏");
    }
  });

  var searches = [].slice.call(document.querySelectorAll("#header-search, #mobile-search, #catalog-search"));
  function setQuery(val) {
    state.query = val;
    state.limit = PAGE_STEP;
    searches.forEach(function (inp) { if (inp.value !== val) inp.value = val; });
    renderGrid();
  }
  searches.forEach(function (inp) {
    inp.addEventListener("input", function () { setQuery(inp.value); });
  });

  /* Cart events */
  document.getElementById("header-cart-btn").addEventListener("click", openCart);
  document.getElementById("dock-cart-btn").addEventListener("click", openCart);
  document.getElementById("close-cart-btn").addEventListener("click", closeCart);
  document.getElementById("cart-drawer-backdrop").addEventListener("click", function (e) {
    if (e.target === this) closeCart();
  });
  document.getElementById("cart-items-list").addEventListener("click", function (e) {
    var inc = e.target.closest("[data-cart-inc]");
    if (inc) { updateCartItemQty(parseInt(inc.getAttribute("data-cart-inc"), 10), 1); return; }
    var dec = e.target.closest("[data-cart-dec]");
    if (dec) { updateCartItemQty(parseInt(dec.getAttribute("data-cart-dec"), 10), -1); return; }
    var rem = e.target.closest("[data-cart-remove]");
    if (rem) { updateCartItemQty(parseInt(rem.getAttribute("data-cart-remove"), 10), -9999); }
  });
  document.getElementById("cust-pay").addEventListener("change", updateCartUI);
  document.getElementById("cart-whatsapp-checkout").addEventListener("click", checkoutOnWhatsApp);
  document.getElementById("cart-clear-btn").addEventListener("click", function () {
    cart = [];
    saveCart();
    updateCartUI();
    renderGrid();
  });

  /* Quick-View events */
  document.getElementById("close-qv-btn").addEventListener("click", closeQuickView);
  document.getElementById("product-modal-backdrop").addEventListener("click", function (e) {
    if (e.target === this) closeQuickView();
  });
  document.getElementById("qv-size-options").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-qv-size]");
    if (!btn) return;
    qvState.size = btn.getAttribute("data-qv-size");
    [].slice.call(document.querySelectorAll("#qv-size-options [data-qv-size]")).forEach(function (el) {
      el.classList.toggle("active", el === btn);
    });
    var p = findProductById(qvState.productId);
    if (p) document.getElementById("qv-wa-btn").href = singleWaLink(p, qvState.size);
  });
  document.getElementById("qv-add-btn").addEventListener("click", function () {
    if (qvState.productId !== null) {
      addToCart(qvState.productId, qvState.size);
      closeQuickView();
    }
  });
  document.getElementById("qv-open-guide").addEventListener("click", function () {
    closeQuickView();
    openSizeGuide();
  });

  /* Size Guide events */
  document.getElementById("open-size-guide").addEventListener("click", openSizeGuide);
  document.getElementById("close-size-guide").addEventListener("click", closeSizeGuide);
  document.getElementById("size-guide-backdrop").addEventListener("click", function (e) {
    if (e.target === this) closeSizeGuide();
  });

  /* Sale banner CTA */
  document.getElementById("sale-banner-cta").addEventListener("click", function () {
    state.sort = "discount-desc";
    state.limit = PAGE_STEP;
    document.getElementById("catalog-sort").value = "discount-desc";
    renderGrid();
    document.getElementById("product-grid").scrollIntoView({ behavior: "smooth" });
  });

  /* Admin events */
  document.getElementById("open-admin-btn").addEventListener("click", openAdmin);
  document.getElementById("close-admin-btn").addEventListener("click", closeAdmin);
  document.getElementById("admin-drawer-backdrop").addEventListener("click", function (e) {
    if (e.target === this) closeAdmin();
  });
  document.getElementById("admin-pin-unlock").addEventListener("click", function () {
    var entered = document.getElementById("admin-pin-input").value.trim();
    var expected = String(CONFIG.adminPin || "110043");
    if (entered === expected) {
      sessionStorage.setItem(SS_UNLOCKED, "1");
      document.getElementById("admin-pin-gate").classList.add("hidden");
      document.getElementById("admin-controls").classList.remove("hidden");
      populateAdminInputs();
    } else {
      var errEl = document.getElementById("admin-pin-error");
      errEl.textContent = "Incorrect PIN. Try again.";
      errEl.classList.remove("hidden");
    }
  });
  document.getElementById("admin-presets").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-preset]");
    if (!btn) return;
    document.getElementById("adm-global-disc").value = btn.getAttribute("data-preset");
    syncAdminPresets();
    applyAdminPreview();
  });
  document.getElementById("adm-global-disc").addEventListener("input", syncAdminPresets);
  document.getElementById("adm-preview-btn").addEventListener("click", applyAdminPreview);
  document.getElementById("adm-reset-preview").addEventListener("click", function () {
    localStorage.removeItem(LS_CFG_PREVIEW);
    localStorage.removeItem(LS_PROD_PREVIEW);
    CONFIG = loadActiveConfig();
    WORK = loadActiveProducts();
    populateAdminInputs();
    syncStoreMetaAndBanner();
    syncPreviewBadge();
    apply();
    updateCartUI();
    setAdminStatus("Reset to published file settings ✓");
  });
  document.getElementById("adm-toggle-inline").addEventListener("click", function () {
    INLINE_EDIT = !INLINE_EDIT;
    this.textContent = INLINE_EDIT ? "Disable Inline Product Card Editor" : "Enable Inline Product Card Editor";
    renderGrid();
    showToast(INLINE_EDIT ? "Inline product editor enabled on cards" : "Inline editor hidden");
  });
  document.getElementById("adm-dl-config").addEventListener("click", function () {
    readAdminFormIntoConfig();
    downloadTextFile("store-config.js", buildStoreConfigJsText());
  });
  document.getElementById("adm-dl-products").addEventListener("click", function () {
    downloadTextFile("data.js", buildDataJsText());
  });
  document.getElementById("adm-gh-publish").addEventListener("click", publishToGithub);
  document.getElementById("adm-server-save").addEventListener("click", saveToLocalServer);

  grid.addEventListener("input", function (e) {
    if (!INLINE_EDIT) return;
    var t = e.target.closest("[data-e]");
    if (!t) return;
    var wi = parseInt(t.getAttribute("data-i"), 10);
    var p = WORK[wi];
    if (!p) return;
    var kind = t.getAttribute("data-e");
    if (kind === "price") {
      p.price = Math.max(0, Math.round(Number(t.value) || 0));
      var pr = getEffectivePricing(p);
      var shown = grid.querySelector('[data-price-wi="' + wi + '"]');
      if (shown) shown.textContent = pr.isAsk ? "Complimentary / Ask" : formatPrice(pr.finalPrice);
    } else if (kind === "name") {
      p.name = t.value;
    }
  });
  grid.addEventListener("change", function (e) {
    if (!INLINE_EDIT) return;
    var t = e.target.closest("[data-e]");
    if (!t) return;
    var wi = parseInt(t.getAttribute("data-i"), 10);
    var p = WORK[wi];
    if (!p) return;
    if (t.getAttribute("data-e") === "cat") {
      p.category = t.value;
      apply();
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closeQuickView();
      closeCart();
      closeSizeGuide();
      closeAdmin();
    }
  });

  var menuToggle = document.getElementById("menu-toggle");
  var mobileMenu = document.getElementById("mobile-menu");
  var iconOpen = document.getElementById("icon-open");
  var iconClose = document.getElementById("icon-close");
  function closeMenu() {
    mobileMenu.classList.add("hidden");
    iconOpen.classList.remove("hidden");
    iconClose.classList.add("hidden");
  }
  if (menuToggle) {
    menuToggle.addEventListener("click", function () {
      var isHidden = mobileMenu.classList.toggle("hidden");
      iconOpen.classList.toggle("hidden", !isHidden);
      iconClose.classList.toggle("hidden", isHidden);
    });
  }

  var header = document.getElementById("site-header");
  window.addEventListener("scroll", function () {
    header.classList.toggle("scrolled", window.scrollY > 10);
  }, { passive: true });

  /* ---------- URL Query Routing & AI Agent API ---------- */
  function applyUrlParams() {
    var params = new URLSearchParams(window.location.search);
    var hasFilterParam = false;

    var q = params.get("q");
    if (q) {
      state.query = q;
      searches.forEach(function (inp) { inp.value = q; });
      hasFilterParam = true;
    }

    var cat = params.get("cat");
    if (cat && (cat === "all" || (BASE_DATA.categories || []).some(function (c) { return c.id === cat; }))) {
      state.category = cat;
      hasFilterParam = true;
    }

    var size = params.get("size");
    if (size) {
      state.sizeBucket = size;
      [].slice.call(document.querySelectorAll("#size-chips [data-size]")).forEach(function (el) {
        el.classList.toggle("active", el.getAttribute("data-size") === size);
      });
      hasFilterParam = true;
    }

    var maxP = params.get("max");
    if (maxP && Number(maxP) > 0) {
      state.maxPrice = Number(maxP);
      hasFilterParam = true;
    }

    var sort = params.get("sort");
    if (sort && ["featured", "price-asc", "price-desc", "discount-desc"].indexOf(sort) !== -1) {
      state.sort = sort;
      var sortEl = document.getElementById("catalog-sort");
      if (sortEl) sortEl.value = sort;
    }

    if (hasFilterParam) {
      apply();
      var catSec = document.getElementById("catalog");
      if (catSec) catSec.scrollIntoView({ behavior: "smooth" });
    }

    var prodId = params.get("product");
    if (prodId) {
      var idNum = parseInt(prodId, 10);
      if (findProductById(idNum)) openQuickView(idNum);
    }
  }

  function serializeProductForAgent(p) {
    var pr = getEffectivePricing(p);
    var sizes = parseSizeOptions(p);
    return {
      id: p.id,
      sku: "VW-" + p.id,
      name: p.name,
      categoryId: p.category,
      categoryName: catName(p.category),
      currency: "INR",
      basePrice: pr.basePrice,
      salePrice: pr.finalPrice,
      discountPercent: pr.discountPercent,
      sizes: sizes,
      warranty: p.warranty !== false,
      imageUrl: imgPath(p.image),
      productUrl: "?product=" + p.id,
      whatsappOrderUrl: singleWaLink(p, sizes[0]),
    };
  }

  window.VANSIWALA_AGENT = {
    version: "1.0",
    getStoreInfo: function () {
      return {
        name: "Vansiwala Dresses - Bal Gopal Handmade Poshak and Puja Bhandar",
        address: "Plot 70, Janta Vihar, Near RO Plant, Najafgarh, New Delhi - 110043, India",
        phone: CONFIG.phoneTel || "+919625979355",
        whatsapp: WHATSAPP,
        email: "vansiwaladresses@gmail.com",
        hours: CONFIG.storeHours,
        mapsUrl: CONFIG.mapsUrl,
        shipping: CONFIG.shipping,
        globalDiscountPercent: Number(CONFIG.globalDiscountPercent) || 0,
        categoryDiscounts: CONFIG.categoryDiscounts || {},
        totalProducts: WORK.length,
        llmsTxtUrl: "llms.txt",
        llmsFullTxtUrl: "llms-full.txt",
      };
    },
    searchProducts: function (opts) {
      var o = opts || {};
      var q = String(o.query || "").trim().toLowerCase();
      var cat = o.category || "all";
      var bucket = o.sizeBucket || "all";
      var maxP = o.maxPrice !== undefined && o.maxPrice !== null ? Number(o.maxPrice) : null;
      var limit = Math.max(1, Math.min(250, Number(o.limit) || 24));
      var matches = WORK.filter(function (p) {
        var okCat = cat === "all" || p.category === cat;
        var okSize = matchesSizeBucket(p, bucket);
        var pr = getEffectivePricing(p);
        var okMax = maxP === null || (pr.finalPrice > 0 && pr.finalPrice <= maxP);
        var okQ = !q || (p.name + " " + catName(p.category)).toLowerCase().indexOf(q) !== -1;
        return okCat && okSize && okMax && okQ;
      });
      return matches.slice(0, limit).map(serializeProductForAgent);
    },
    getProduct: function (id) {
      var p = findProductById(Number(id));
      return p ? serializeProductForAgent(p) : null;
    },
    addToBag: function (id, size, qty) {
      var count = Math.max(1, Math.min(20, Number(qty) || 1));
      for (var i = 0; i < count; i++) addToCart(Number(id), size);
      return this.getBag();
    },
    getBag: function () {
      var summary = buildCheckoutSummary({});
      return {
        itemCount: totalCartCount(),
        items: clone(cart),
        subtotal: summary.subtotal,
        savingsTotal: summary.savingsTotal,
        shippingFee: summary.shippingFee,
        total: summary.total,
        whatsappCheckoutUrl: summary.whatsappUrl,
      };
    },
    getWhatsAppCheckoutUrl: function (customer) {
      return buildCheckoutSummary(customer || {}).whatsappUrl;
    },
  };

  /* Progressive WebMCP registration for AI-enabled browsers */
  try {
    if (navigator.modelContext && typeof navigator.modelContext.registerTool === "function") {
      navigator.modelContext.registerTool({
        name: "search_vansiwala_products",
        description: "Search handmade Bal Gopal poshak, Khatu Shyam outfits, jhulas, and puja accessories with live INR pricing.",
        inputSchema: {
          type: "object",
          properties: {
            query: { type: "string" },
            category: { type: "string", enum: ["all", "bal-gopal-poshak", "khatu-shyam", "accessories", "handmade-special"] },
            sizeBucket: { type: "string", enum: ["all", "0-1", "2-3", "4-5", "6-8", "9-12"] },
            maxPrice: { type: "number" }
          }
        },
        execute: function (args) { return window.VANSIWALA_AGENT.searchProducts(args); }
      });
      navigator.modelContext.registerTool({
        name: "add_to_shringar_bag",
        description: "Add a Vansiwala Dresses product to the Shringar Bag and return updated cart totals and WhatsApp checkout URL.",
        inputSchema: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "number" },
            size: { type: "string" },
            qty: { type: "number" }
          }
        },
        execute: function (args) { return window.VANSIWALA_AGENT.addToBag(args.id, args.size, args.qty); }
      });
    }
  } catch (_) {}

  /* Boot */
  document.getElementById("year").textContent = new Date().getFullYear();
  syncStoreMetaAndBanner();
  syncPreviewBadge();
  apply();
  updateCartUI();
  applyUrlParams();

  if (window.location.hash.indexOf("admin") !== -1 || window.location.hash.indexOf("edit") !== -1) {
    openAdmin();
  }
  window.addEventListener("hashchange", function () {
    if (window.location.hash.indexOf("admin") !== -1 || window.location.hash.indexOf("edit") !== -1) {
      openAdmin();
    }
  });
})();
