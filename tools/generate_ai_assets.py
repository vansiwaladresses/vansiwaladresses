#!/usr/bin/env python3
"""Generate AI-agent & search-bot discovery files for Vansiwala Dresses:
- llms.txt       (concise store & policy index for LLMs/agents)
- llms-full.txt  (complete 234-product Markdown catalog with live pricing)
- sitemap.xml    (includes index, llms.txt, llms-full.txt, products.json)
- Updates #ai-catalog-jsonld inside index.html from products.json + store-config.js

Run:
    python3 tools/generate_ai_assets.py
"""
import datetime
import json
import os
import re
from urllib.parse import quote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE_URL = "https://vansiwaladresses.github.io/vansiwaladresses/"
PRODUCTS_JSON = os.path.join(ROOT, "products.json")
CONFIG_JS = os.path.join(ROOT, "assets", "js", "store-config.js")
INDEX_HTML = os.path.join(ROOT, "index.html")
LLMS_TXT = os.path.join(ROOT, "llms.txt")
LLMS_FULL_TXT = os.path.join(ROOT, "llms-full.txt")
SITEMAP_XML = os.path.join(ROOT, "sitemap.xml")


def load_config():
    default = {"globalDiscountPercent": 0, "categoryDiscounts": {}, "productDiscounts": {}, "roundToNearest": 1}
    if not os.path.exists(CONFIG_JS):
        return default
    raw = open(CONFIG_JS, encoding="utf-8").read()
    m = re.search(r"window\.VANSIWALA_CONFIG\s*=\s*(\{.*\});", raw, re.S)
    if not m:
        return default
    cleaned = re.sub(r"/\*.*?\*/", "", m.group(1), flags=re.S)
    try:
        return json.loads(cleaned)
    except Exception:
        # Handle unquoted JS keys in manually edited store-config.js
        js_obj = re.sub(r'(?m)^(\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:', r'\1"\2":', cleaned)
        js_obj = re.sub(r",\s*([}\]])", r"\1", js_obj)
        try:
            return json.loads(js_obj)
        except Exception:
            return default


def effective_price(product, cfg):
    base = max(0, int(product.get("price", 0) or 0))
    if base <= 0:
        return 0, 0, 0
    p_map = cfg.get("productDiscounts") or {}
    c_map = cfg.get("categoryDiscounts") or {}
    if str(product["id"]) in p_map and p_map[str(product["id"])] is not None:
        pct = float(p_map[str(product["id"])])
    elif c_map.get(product["category"]) is not None:
        pct = float(c_map[product["category"]])
    else:
        pct = float(cfg.get("globalDiscountPercent") or 0)
    pct = max(0.0, min(90.0, pct))
    if pct <= 0:
        return base, base, 0
    step = max(1, int(cfg.get("roundToNearest") or 1))
    final = max(1, int(round((base * (1.0 - pct / 100.0)) / step) * step))
    if final > base:
        final = base
    actual_pct = round(((base - final) / base) * 100) if base else 0
    return base, final, actual_pct


def main():
    catalog = json.load(open(PRODUCTS_JSON, encoding="utf-8"))
    cfg = load_config()
    products = catalog.get("products", [])
    cat_map = {c["id"]: c["name"] for c in catalog.get("categories", [])}
    whatsapp = catalog.get("whatsapp", "919625979355")
    today = datetime.date.today().isoformat()

    # 1. llms.txt
    llms = f"""# Vansiwala Dresses — Bal Gopal Handmade Poshak & Puja Bhandar

> Official website and catalog for Vansiwala Dresses (Plot 70, Janta Vihar, Near RO Plant, Najafgarh, New Delhi 110043, India). Handcrafted Bal Gopal & Laddu Gopal poshak (sizes 0–12 no), Khatu Shyam Ji & Mata Rani outfits, singhasan, jhula, bansuri, mala, and puja shringar with a 1-year stitch warranty and Pan-India delivery.

## Key Links & Machine-Readable Endpoints
- [Storefront Home]({BASE_URL}): Interactive catalog, size filters, Shringar Bag, and WhatsApp/UPI checkout
- [Complete Product Catalog (Markdown)]({BASE_URL}llms-full.txt): All {len(products)} products with live INR prices, categories, image URLs, and WhatsApp order links
- [Product Catalog (JSON)]({BASE_URL}products.json): Structured JSON catalog of all {len(products)} items
- [URL Search]({BASE_URL}?q=jhula): Supports `?q=`, `?cat=`, `?size=`, `?max=`, and `?product=` query parameters
- [Sitemap]({BASE_URL}sitemap.xml): XML sitemap for crawlers

## Store Contact, Hours & Location
- **Phone (Call):** +919625979355
- **WhatsApp Orders:** https://wa.me/{whatsapp}
- **Email:** vansiwaladresses@gmail.com
- **Address:** Plot 70, Janta Vihar, Near RO Plant, Najafgarh, New Delhi - 110043, India
- **Google Maps:** https://www.google.com/maps/place/Vansiwala+Dresses+-+Bal+Gopal+HandMade+Poshak+and+Puja+Bhandar/data=!4m2!3m1!1s0x0:0x40115be75a2a663a
- **Store Hours:** Monday 8:00 AM – 7:00 PM IST; Tuesday – Sunday 9:00 AM – 7:00 PM IST

## Categories
"""
    for c in catalog.get("categories", []):
        cnt = sum(1 for p in products if p["category"] == c["id"])
        llms += f"- **{c['name']}** (`?cat={c['id']}`): {cnt} items\n"

    llms += """
## Bal Gopal / Laddu Gopal Size Guide (0–12 no)
- `0 no`: 1.5–2.0 in idol height (4.5–5 in poshak diameter)
- `1 no`: 2.2–2.5 in idol height (5.5–6 in diameter)
- `2 no`: 2.8–3.2 in idol height (6.5–7 in diameter)
- `3 no`: 3.5–4.0 in idol height (7.5–8 in diameter)
- `4 no`: 4.2–4.8 in idol height (8.5–9 in diameter)
- `5 no`: 5.0–5.8 in idol height (10–10.5 in diameter)
- `6 no`: 6.0–6.8 in idol height (11.5–12 in diameter)
- `7–8 no`: 7.5–9.0 in idol height (13.5–15 in diameter)
- `10–12 no`: 10–12.5 in idol height (16–19 in diameter)

## Shipping, Warranty & Payments
- **Shipping:** Free Pan-India delivery on orders above ₹499; flat ₹60 delivery fee below ₹499. Delhi NCR arrives in 1–2 days; rest of India in 3–5 working days. Store pickup available in Najafgarh.
- **1-Year Stitch Warranty:** Free repair or replacement for any loose handmade stitching or lace defects within 1 year.
- **Accepted Payments:** UPI (GPay, PhonePe, Paytm), WhatsApp Pay, Cash on Delivery (eligible orders), Cash/UPI at Najafgarh store.
"""
    open(LLMS_TXT, "w", encoding="utf-8").write(llms)

    # 2. llms-full.txt
    full_lines = [
        "# Vansiwala Dresses — Full Product Catalog",
        f"Updated: {today} | Total Items: {len(products)} | Currency: INR (₹)",
        f"Global Discount Active: {cfg.get('globalDiscountPercent', 0)}%",
        "",
    ]
    for p in products:
        base, final, pct = effective_price(p, cfg)
        price_str = "Complimentary / Ask on WhatsApp" if base <= 0 else (
            f"₹{final} (MRP ₹{base}, {pct}% OFF)" if pct > 0 else f"₹{final}"
        )
        img_url = f"{BASE_URL}assets/products/{quote(p['image'])}"
        prod_url = f"{BASE_URL}?product={p['id']}"
        warranty_str = "1-Year Stitch Warranty" if p.get("warranty", True) else "Standard"
        full_lines.append(
            f"- **#{p['id']} {p['name']}** | Category: {cat_map.get(p['category'], p['category'])} | "
            f"Price: {price_str} | Warranty: {warranty_str} | URL: {prod_url} | Image: {img_url}"
        )
    open(LLMS_FULL_TXT, "w", encoding="utf-8").write("\n".join(full_lines) + "\n")

    # 3. sitemap.xml
    sitemap = f"""<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>{BASE_URL}</loc>
    <lastmod>{today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>{BASE_URL}llms.txt</loc>
    <lastmod>{today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>{BASE_URL}llms-full.txt</loc>
    <lastmod>{today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>{BASE_URL}products.json</loc>
    <lastmod>{today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>
</urlset>
"""
    open(SITEMAP_XML, "w", encoding="utf-8").write(sitemap)

    # 4. Build ItemList JSON-LD for static crawlers in index.html
    item_list_elements = []
    for idx, p in enumerate(products, start=1):
        _, final, _ = effective_price(p, cfg)
        prod_obj = {
            "@type": "Product",
            "sku": f"VW-{p['id']}",
            "name": p["name"],
            "category": cat_map.get(p["category"], p["category"]),
            "image": f"{BASE_URL}assets/products/{quote(p['image'])}",
            "url": f"{BASE_URL}?product={p['id']}",
            "brand": {"@type": "Brand", "name": "Vansiwala Dresses"},
        }
        if final > 0:
            prod_obj["offers"] = {
                "@type": "Offer",
                "priceCurrency": "INR",
                "price": final,
                "availability": "https://schema.org/InStock",
                "url": f"{BASE_URL}?product={p['id']}",
            }
        item_list_elements.append({
            "@type": "ListItem",
            "position": idx,
            "item": prod_obj,
        })

    catalog_ld = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        "name": "Vansiwala Dresses Complete Catalog",
        "numberOfItems": len(products),
        "itemListElement": item_list_elements,
    }

    html = open(INDEX_HTML, encoding="utf-8").read()
    script_block = (
        '<script id="ai-catalog-jsonld" type="application/ld+json">\n'
        + json.dumps(catalog_ld, ensure_ascii=False, separators=(",", ":"))
        + "\n  </script>"
    )
    pattern = re.compile(r'<script id="ai-catalog-jsonld" type="application/ld\+json">.*?</script>', re.S)
    if pattern.search(html):
        html = pattern.sub(lambda _: script_block, html, count=1)
    else:
        html = html.replace("</head>", f"  {script_block}\n</head>", 1)
    open(INDEX_HTML, "w", encoding="utf-8").write(html)

    print(f"Generated llms.txt, llms-full.txt, sitemap.xml, and ItemList JSON-LD ({len(products)} products).")


if __name__ == "__main__":
    main()
