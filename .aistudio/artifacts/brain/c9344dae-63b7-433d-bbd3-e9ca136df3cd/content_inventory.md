# Complete Content Inventory: Sri Mahavishnu Colour Graphicz

This inventory maps all detected website pages, sections, content fields, images, and persistence sources across the project.

---

## 1. Page: Home (`index.html`)

| Section ID | Section Name | Source File / Key | Detected Content Fields | Existing Images | Current Storage | Status / Migration |
|---|---|---|---|---|---|---|
| `#heroDeckSection` | Hero Banner Section | `index.html` + `data/website-content.json` | Kicker (`{ Sivakasi Premier Offset & Digital Press }`), Heading (`Your ideas deserve centre stage.`), Subtitle, Primary CTA Button (`Get a Free Quotation` -> `#quote`), Secondary CTA Button (`Explore our work` -> `#portfolio`) | None (pure typography & CSS backdrop) | `data/website-content.json` (`pages.home.sections[0]`) & `cms-sections.json` | Editable immediately; hydrated live via `cms-bridge.js` |
| `#about` | Our Story & Experience Stats | `index.html` + `data/website-content.json` | Kicker (`{ About Sri Mahavishnu Colour Graphicz }`), Heading (`WE ARE LEADING CREATIVE DESIGN & PRINTING AGENCY`), Narrative text, 4 Key Metrics (Years Experience: `18+`, Projects Done: `25,000+`, Happy Clients: `4,200+`, Satisfied Clients: `99.4%`) | `/assets/images/agency_main.webp`, `/assets/images/agency_desk.webp` | `data/website-content.json` (`story`, `metrics`) | Editable immediately; hydrated live via `cms-bridge.js` |
| `#clients` | Our Esteemed Clients & Brands | `index.html` + `data/website-content.json` | Kicker (`{ Trusted Partners }`), Heading (`OUR ESTEEMED CLIENTS & BRANDS`), Description paragraph, 11+ Partner Brand Logos (Google, Amazon, Meta, YouTube, Instagram, Zomato, Flipkart, Domino's, KFC, 4 Colours, Yahoo) with alt text | 11 brand logos in `/assets/images/Clients LOGO/*` | `data/website-content.json` (`esteemed_clients`) | Editable immediately; logo repeater with live preview |
| `#impactfulWorkSection` | Showcasing Our Most Impactful Work | `index.html` + `data/website-content.json` | Kicker (`{ Featured Portfolio }`), Heading (`SHOWCASING OUR MOST IMPACTFUL WORK`), Description paragraph, 4 Landmark Portfolio Projects (Velocity, Aura Botanicals, Spectrum Editorial, Prism Cartons) with tags, images, titles, descriptions, and links | `/assets/images/services/packaging.webp`, `/assets/images/services/branding.webp`, `/assets/images/agency_main.webp`, `/assets/images/agency_desk.webp` | `data/website-content.json` (`impactful_work`) | Editable immediately; project repeater with live preview |
| `#services` | Our Services & Specialized Divisions | `index.html` + `data/website-content.json` | Kicker (`{ Our Services }`), Heading (`EXPLORE WHAT WE CAN DO FOR YOU`), 9 Service Rows (Brand Identity, Commercial Printing, Product Packaging, Labels & Stickers, Catalogues, Books, Large Format, Promo, UI/UX) + "View All Services" link | 9 hover preview images in `/assets/images/services/*` | `data/website-content.json` (`specialized_divisions`) | Editable immediately; linked to Our Services (`/pages/services.html`) |
| `#howWeWorkSection` | Strategic Steps to Impactful Results | `index.html` + `data/website-content.json` | Kicker (`{ Our Methodology }`), Heading (`STRATEGIC STEPS TO IMPACTFUL RESULTS`), Description paragraph, 4 Workflow Steps (01 Discovery, 02 Precision Prepress, 03 High-Speed Offset, 04 Finishing & Dispatch) | None (SVG icons & badges) | `data/website-content.json` (`pages.home.sections[5]`) | Editable immediately; step cards editor |
| `#site-cta-section` | Bottom Call-to-Action Banner | `index.html` + `data/website-content.json` | Heading (`Ready to Print Your Next Batch?`), Subtitle (`Quality • Creativity • Commitment`), CTA Button Label (`Request Free Sample Kit`), CTA Link (`quotation.html`), Phone (`+91 84382 83441`) | None | `data/website-content.json` (`pages.home.sections[6]`) | Editable immediately |
| Storefront SEO | Home Meta Tags | `index.html` + `<head>` | Document Title (`Sri Mahavishnu Colour Graphicz`), Meta Description, Meta Keywords, Canonical URL, OpenGraph tags | Favicon & OG Image | `data/website-content.json` (`pages_seo.home`) | Editable immediately with Google SERP simulator |

---

## 2. Page: About Us (`pages/about.html`)

| Section ID | Section Name | Source File / Key | Detected Content Fields | Existing Images | Current Storage | Status / Migration |
|---|---|---|---|---|---|---|
| `#page-banner` | Page Header Banner | `pages/about.html` | Title (`Crafting Vision into Tangible Excellence`), Subtitle description | None | `data/website-content.json` (`pages_seo.about`) | Editable immediately |
| `#about-content-section` | Company Story & Mission | `pages/about.html` | Card 1: Our Story, Card 2: Our Mission, Card 3: State-of-the-Art Finishing & Technology | None | `data/website-content.json` (`story`) | Editable immediately; synchronized to storefront |
| `#site-cta-section` | Bottom CTA Banner | `pages/about.html` | Heading, Subtitle, Sample Kit button, Telephone link | None | `data/website-content.json` | Editable immediately |

---

## 3. Page: Services (`pages/services.html`)

| Section ID | Section Name | Source File / Key | Detected Content Fields | Existing Images | Current Storage | Status / Migration |
|---|---|---|---|---|---|---|
| `#svcHeroSlider` | Services Hero Slider | `pages/services.html` | Heading (`Premium Print Production at Scale`), Subtitle, CTA buttons | Slider slides | `data/website-content.json` (`pages_seo.services`) | Editable immediately |
| `#capabilities-section` | Specialized Printing Capabilities | `pages/services.html` | Grid of printing capabilities: Multi-color Heidelberg offset, UV varnishing, foil stamping, auto carton gluing | Machine iconography | `data/services-store.json` | Managed via Services store |
| `#bestsellers-section` | Best Selling Products | `pages/services.html` | 4 Featured Best Seller products with pricing, specifications, and links | 4 product images | `data/products-store.json` | Managed via Products catalog |
| `#bento-showcase-section` | Production Ecosystem & Facility | `pages/services.html` | Press machinery highlights, turnaround times, factory capacity | Press photos | `data/website-content.json` | Editable immediately |
| `#testimonials-section` | Client Testimonials & Trust | `pages/services.html` | Client ratings, quotes, company names, cities | None | `data/website-content.json` | Editable immediately |
| `#site-cta-section` | Bottom CTA Banner | `pages/services.html` | Heading, Subtitle, Sample Kit CTA, Phone link | None | `data/website-content.json` | Editable immediately |

---

## 4. Page: Portfolio (`pages/portfolio.html`)

| Section ID | Section Name | Source File / Key | Detected Content Fields | Existing Images | Current Storage | Status / Migration |
|---|---|---|---|---|---|---|
| `#page-banner` | Portfolio Banner | `pages/portfolio.html` | Title (`Our Featured Work`), Subtitle | None | `data/website-content.json` (`pages_seo.portfolio`) | Editable immediately |
| Portfolio Gallery Grid | Filterable Portfolio Projects | `pages/portfolio.html` | Projects by category (Luxury Rigid Packaging, Mono Cartons, Roll Labels, Signage, Books) with titles, descriptions, and high-res photos | 8+ project photos | `data/website-content.json` (`impactful_work`) | Editable immediately |
| `#site-cta-section` | Bottom CTA Banner | `pages/portfolio.html` | Heading, Subtitle, Sample Kit CTA, Phone link | None | `data/website-content.json` | Editable immediately |

---

## 5. Page: Gallery (`pages/gallery.html`)

| Section ID | Section Name | Source File / Key | Detected Content Fields | Existing Images | Current Storage | Status / Migration |
|---|---|---|---|---|---|---|
| `#page-banner` | Gallery Banner | `pages/gallery.html` | Title (`Behind the Scenes & Machinery`), Subtitle | None | `data/website-content.json` (`pages_seo.gallery`) | Editable immediately |
| Press Photo Grid | Factory & Machine Tour | `pages/gallery.html` | Heidelberg presses, CTP prepress, carton die-cutters, inspection table photos | 6+ facility photos | `data/website-content.json` | Editable immediately |
| `#site-cta-section` | Bottom CTA Banner | `pages/gallery.html` | Heading, Subtitle, Sample Kit CTA, Phone link | None | `data/website-content.json` | Editable immediately |

---

## 6. Page: Contact Us (`pages/contact.html`)

| Section ID | Section Name | Source File / Key | Detected Content Fields | Existing Images | Current Storage | Status / Migration |
|---|---|---|---|---|---|---|
| `#page-banner` | Contact Header Banner | `pages/contact.html` | Title (`Contact Our Creative Press Team`), Subtitle | None | `data/website-content.json` (`pages_seo.contact`) | Editable immediately |
| Contact Cards & Form | Office Coordinates & Inquiries | `pages/contact.html` | Physical Address (Sivakasi), Phone (`+91 84382 83441`), Email, Operating Hours, Interactive Contact Form | Google Map & icons | `data/website-content.json` + `cms-settings.json` | Editable immediately |
| `#site-cta-section` | Bottom CTA Banner | `pages/contact.html` | Heading, Subtitle, Sample Kit CTA, Phone link | None | `data/website-content.json` | Editable immediately |

---

## 7. Page: Free Quotation (`pages/quotation.html`)

| Section ID | Section Name | Source File / Key | Detected Content Fields | Existing Images | Current Storage | Status / Migration |
|---|---|---|---|---|---|---|
| `#page-banner` | Quotation Header Banner | `pages/quotation.html` | Title (`Request Your Custom Print Quotation`), Subtitle | None | `data/website-content.json` | Editable immediately |
| Quote Customizer Form | Print Estimator Form | `pages/quotation.html` | Product Selector, Substrate / Board GSM dropdown, Dimensions (L x W x H), Quantity tiers, Finishing options, Dieline file attachment | Icons & samples | `pages/quotation.html` + `js/quotation.js` | Form fields linked to order submission |
| `#site-cta-section` | Bottom CTA Banner | `pages/quotation.html` | Heading, Subtitle, Sample Kit CTA, Phone link | None | `data/website-content.json` | Editable immediately |
