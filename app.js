import { db } from "./firebase.js";

import {
  collection, getDocs, addDoc, doc, getDoc, query, where, serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

/* ================= GLOBAL STATE ================= */
let currentTenantId = null;
let currentTenant = null;
let currentWebsiteMode = null;
let allProducts = [];
let filteredProducts = [];
let currentProduct = null;
let captchaAnswer = null;

const LEGACY_WHATSAPP_NUMBER = "919663116089";


const MEDIA_API_BASE =
  "https://rb-tech-media-api.ajayhasda623.workers.dev";
const RBTECH_LOGO = "images/rb-tech-logo.svg";
const DEFAULT_IMAGE = "images/rb-tech-logo.svg";

/* ================= TENANT RESOLVER ================= */

/* ================= TENANT RESOLVER ================= */
async function resolveWebsiteTenant() {
  try {
    currentTenantId = "rbtechelectrical";
    currentWebsiteMode = "customer";

    const customerSnap = await getDoc(
      doc(db, "customers", currentTenantId)
    );

    if (!customerSnap.exists()) {
      throw new Error("Electrical customer account not found.");
    }

    const customerRecord = customerSnap.data();

    if (customerRecord.status !== "active") {
      throw new Error("Electrical customer account is inactive.");
    }

    currentTenant = {
      businessName: customerRecord.businessName || "RB Tech Solution Electrical",
      phone: customerRecord.phone || "9663116089",
      whatsapp: customerRecord.phone || "9663116089",
      email: customerRecord.email || "ajayhasda623@gmail.com",
      websiteLogo: RBTECH_LOGO,
      logoUrl: RBTECH_LOGO,
      ownerName: customerRecord.ownerName || "AJAY HASDA",
      uid: customerRecord.uid || ""
    };

    return true;

  } catch (error) {
    console.error("Electrical tenant error:", error);
    return false;
  }
}

/* ================= BRANDING ================= */
function getBrandName() {
  if (currentWebsiteMode === "legacy") return "RB Tech Solution";
  return currentTenant?.businessName || "RB Tech Solution";
}

function getWhatsAppNumber() {
  if (currentWebsiteMode === "legacy") return LEGACY_WHATSAPP_NUMBER;

  const raw = String(
    currentTenant?.phone || LEGACY_WHATSAPP_NUMBER
  ).replace(/\D/g, "");

  return raw.startsWith("91") ? raw : `91${raw}`;
}

function getFallbackImage() {
  return DEFAULT_IMAGE;
}

function getTenantEmail() {
  return currentTenant?.email || currentTenant?.businessEmail || "ajayhasda623@gmail.com";
}

function getTenantPhoneDisplay() {
  const number = getWhatsAppNumber();
  return `+${number.slice(0, 2)} ${number.slice(2)}`;
}


function applyTenantBranding() {
  const name = "RB Tech Solution";
  const phone = "+91 96631 16089";
  const digits = LEGACY_WHATSAPP_NUMBER;
  const email = "ajayhasda623@gmail.com";
  const logoPath = RBTECH_LOGO;

  document.title = `${name} | Electrical Products & Services`;
  document.querySelector('meta[name="description"]')
    ?.setAttribute("content", `${name} - Electrical products, supplies and services.`);
  document.querySelector('meta[name="author"]')?.setAttribute("content", name);

  document.querySelectorAll(".brand img, #siteLogo, #siteFavicon, #siteBrandLogo, link[rel='icon']").forEach(el => {
    if (el.tagName === "LINK") el.href = "images/rb-tech-favicon.svg";
    else { el.src = logoPath; el.alt = `${name} Logo`; el.style.display = "block"; el.style.objectFit = "contain"; }
  });
  document.querySelectorAll('a[href^="tel:"], #topPhoneLink').forEach(link => { link.href = `tel:${digits}`; link.textContent = phone; });
  document.querySelectorAll('a[href*="wa.me"], .whatsapp-float, #floatingWhatsApp').forEach(link => { link.href = `https://wa.me/${digits}`; link.setAttribute("aria-label", `Contact ${name} on WhatsApp`); });
  document.querySelectorAll('a[href^="mailto:"]').forEach(link => { link.href = `mailto:${email}`; link.textContent = email; });
  document.querySelectorAll("#footerBrandName, #footerCopyrightBrand, #popupCompanyName, #siteBrandName").forEach(el => el.textContent = name);
  document.querySelectorAll("#footerPhoneLink, #popupPhoneLink").forEach(link => { link.href = `https://wa.me/${digits}`; link.textContent = phone; });
  document.querySelectorAll("#footerEmailLink, #popupEmailLink").forEach(link => { link.href = `mailto:${email}`; link.textContent = email; });
  const tagline = document.getElementById("siteBrandTagline");
  if (tagline) tagline.textContent = "ELECTRICAL PRODUCTS & SERVICES";
}

/* ================= GENERAL HELPERS ================= */
function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[ch]);
}

function safeURL(value = "") {
  const url = String(value || "").trim();
  return /^https?:\/\//i.test(url) ? url : getFallbackImage();
}

function showMessage(message, type = "info") {
  let box = document.getElementById("appMessage");

  if (!box) {
    box = document.createElement("div");
    box.id = "appMessage";

    Object.assign(box.style, {
      position: "fixed",
      bottom: "20px",
      left: "50%",
      transform: "translateX(-50%)",
      zIndex: "999999",
      padding: "13px 22px",
      borderRadius: "7px",
      color: "#fff",
      fontSize: "14px",
      maxWidth: "90%",
      textAlign: "center",
      boxShadow: "0 4px 15px rgba(0,0,0,.25)"
    });

    document.body.appendChild(box);
  }

  box.style.background =
    type === "error" ? "#dc2626" :
    type === "success" ? "#087f3c" : "#26352b";

  box.textContent = message;
  box.style.display = "block";

  clearTimeout(box.hideTimer);

  box.hideTimer = setTimeout(() => {
    box.style.display = "none";
  }, 4000);
}

function normalizeArray(value) {
  if (Array.isArray(value)) return value;

  if (typeof value === "string") {
    return value.split(/\n|,/).map(x => x.trim()).filter(Boolean);
  }

  if (value && typeof value === "object") {
    return Object.entries(value).map(([k, v]) => `${k}: ${v}`);
  }

  return [];
}

function getProductImage(product) {
  return safeURL(
    product.imageUrl ||
    product.image ||
    product.photo ||
    product.productImage ||
    getFallbackImage()
  );
}

function getProductName(product) {
  return product.name || product.productName || "Security Product";
}

function getProductCategory(product) {
  return product.category || "Accessories";
}

function isTrending(product) {
  return (
    product.trending === true ||
    product.isTrending === true ||
    product.featured === true
  );
}

/* ================= PRODUCT DETAILS STYLES ================= */
function addProductDetailsStyles() {
  if (document.getElementById("rbProductDetailsStyles")) return;

  const style = document.createElement("style");
  style.id = "rbProductDetailsStyles";

  style.textContent = `
    /* PRODUCT IMAGE - SHOW FULL UPLOADED PHOTO */
    #productGrid .product-image,
    #trendingGrid .product-image {
      width: 100%;
      height: 230px;
      padding: 12px;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      background: #ffffff;
    }

    #productGrid .product-image img,
    #trendingGrid .product-image img {
      display: block;
      width: 100%;
      height: 100%;
      max-width: 100%;
      max-height: 100%;
      object-fit: contain !important;
      object-position: center center;
    }

    /* PRODUCT DETAILS MODAL */
    #productModal {
      display: none;
      position: fixed;
      inset: 0;
      z-index: 99990;
      background: rgba(0,0,0,.78);
      padding: 18px;
      overflow-y: auto;
      align-items: flex-start;
      justify-content: center;
    }

    #productModal.active {
      display: flex !important;
    }

    #productModal #modalContent {
      position: relative;
      width: 100%;
      max-width: 1250px;
      margin: 15px auto;
      padding: 28px;
      background: #fff;
      color: #202b35;
      border-radius: 8px;
      box-sizing: border-box;
      font-family: Arial, sans-serif;
    }

    .rb-detail-header {
      border-bottom: 3px solid #13a6b5;
      padding-bottom: 15px;
      margin-bottom: 22px;
    }

    .rb-detail-brand {
      color: #087b91;
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 1.5px;
    }

    .rb-detail-header h2 {
      margin: 8px 0;
      font-size: 25px;
      color: #172b3a;
    }

    .rb-detail-layout {
      display: grid;
      grid-template-columns: minmax(0,1.25fr) minmax(300px,.75fr);
      gap: 25px;
      align-items: start;
    }

    .rb-detail-main,
    .rb-rfi-column {
      min-width: 0;
    }

    .rb-detail-product {
      display: grid;
      grid-template-columns: 220px 1fr;
      gap: 22px;
      align-items: start;
      margin-bottom: 25px;
    }

    .rb-detail-photo {
      background: #f6f8fa;
      border: 1px solid #e2e8ee;
      padding: 15px;
      text-align: center;
    }

    .rb-detail-photo img {
      width: 100%;
      height: 210px;
      object-fit: contain;
    }

    .rb-detail-summary h3 {
      color: #172b3a;
      font-size: 21px;
      margin: 0 0 12px;
    }

    .rb-detail-summary p {
      line-height: 1.6;
      font-size: 14px;
      margin: 8px 0;
    }

    .rb-detail-section {
      margin-top: 24px;
    }

    .rb-detail-section h3 {
      color: #fff;
      background: #087f95;
      padding: 12px 15px;
      margin: 0;
      font-size: 16px;
    }

    .rb-detail-description {
      line-height: 1.7;
      padding: 14px;
      background: #f7f9fb;
      border: 1px solid #e3e9ee;
    }

    .rb-detail-features {
      padding: 15px 15px 15px 35px;
      line-height: 1.8;
      border: 1px solid #e3e9ee;
      margin: 0;
    }

    .rb-spec-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }

    .rb-spec-table th,
    .rb-spec-table td {
      border: 1px solid #dce3e9;
      padding: 10px 12px;
      text-align: left;
      vertical-align: top;
      overflow-wrap: anywhere;
    }

    .rb-spec-table th {
      width: 36%;
      background: #f0f4f7;
      color: #263746;
      font-weight: 700;
    }

    .rb-spec-table tr:nth-child(even) td {
      background: #fafcfd;
    }

    .rb-rfi-column {
      border: 1px solid #dce3e9;
      background: #f8fafc;
      padding: 18px;
      border-top: 4px solid #087f95;
    }

    .rb-rfi-heading {
      color: #173447;
      font-size: 20px;
      font-weight: 800;
      margin: 0 0 6px;
    }

    .rb-rfi-subtitle {
      color: #647381;
      font-size: 13px;
      line-height: 1.5;
      margin-bottom: 17px;
    }

    .rb-rfi-form label {
      display: block;
      font-size: 13px;
      font-weight: 700;
      color: #263746;
      margin: 12px 0 6px;
    }

    .rb-rfi-form input,
    .rb-rfi-form select,
    .rb-rfi-form textarea {
      display: block;
      width: 100%;
      min-width: 0;
      box-sizing: border-box;
      padding: 11px 12px;
      border: 1px solid #cbd5df;
      border-radius: 3px;
      background: #fff;
      color: #263746;
      font-size: 14px;
      outline: none;
    }

    .rb-rfi-form textarea {
      min-height: 95px;
      resize: vertical;
    }

    .rb-phone-row {
      display: grid;
      grid-template-columns: 105px 1fr;
      gap: 7px;
    }

    .rb-rfi-privacy {
      display: flex;
      gap: 9px;
      align-items: flex-start;
      margin: 15px 0;
      font-size: 12px;
      line-height: 1.5;
      color: #4b5965;
    }

    .rb-rfi-privacy input {
      width: auto;
      margin-top: 3px;
    }

    .rb-rfi-captcha {
      background: #edf3f6;
      border: 1px solid #d7e0e6;
      padding: 12px;
      margin: 12px 0;
    }

    .rb-rfi-captcha strong {
      display: block;
      margin-bottom: 8px;
      color: #263746;
    }

    .rb-rfi-submit,
    .rb-rfi-whatsapp {
      display: block;
      width: 100%;
      padding: 13px;
      border: 0;
      border-radius: 3px;
      cursor: pointer;
      font-size: 14px;
      font-weight: 800;
      margin-top: 10px;
    }

    .rb-rfi-submit {
      color: #fff;
      background: #087f95;
    }

    .rb-rfi-submit:disabled {
      opacity: .6;
      cursor: wait;
    }

    .rb-rfi-whatsapp {
      background: #159447;
      color: #fff;
    }

    .rb-detail-brochure {
      display: inline-block;
      margin-top: 15px;
      color: #087f95;
      font-weight: 700;
    }

    #modalClose {
      position: absolute;
      top: 10px;
      right: 13px;
      z-index: 5;
      border: 0;
      background: #172b3a;
      color: #fff;
      border-radius: 50%;
      width: 35px;
      height: 35px;
      font-size: 25px;
      line-height: 30px;
      cursor: pointer;
    }

    .rb-detail-actions {
      display: flex;
      gap: 10px;
      margin-top: 15px;
      flex-wrap: wrap;
    }

    .rb-detail-actions button {
      padding: 11px 16px;
      border: 0;
      background: #087f95;
      color: #fff;
      cursor: pointer;
      border-radius: 3px;
      font-weight: 700;
    }

    @media(max-width:850px) {
      #productModal #modalContent {
        padding: 20px 14px;
      }

      .rb-detail-layout {
        grid-template-columns: 1fr;
      }

      .rb-rfi-column {
        order: 2;
      }
    }

    @media(max-width:520px) {
      #productModal {
        padding: 5px;
      }

      #productModal #modalContent {
        margin: 5px auto;
        padding: 17px 11px;
      }

      .rb-detail-product {
        grid-template-columns: 1fr;
      }

      .rb-detail-photo img {
        height: 190px;
      }

      .rb-detail-header h2 {
        font-size: 20px;
        padding-right: 25px;
      }

      .rb-spec-table {
        font-size: 12px;
      }

      .rb-spec-table th,
      .rb-spec-table td {
        padding: 8px 6px;
      }
    }
  `;

  document.head.appendChild(style);
}
/* ================= CATEGORY IMAGES =================
   Existing Firebase category image is preferred.
   If unavailable, use remote category image.
===================================================== */
function renderCategoryImages() {
  const categoryData = {
    "Switches & Sockets": { aliases: ["switches and sockets", "switches", "sockets", "modular switches", "switch plates"], online: "https://images.unsplash.com/photo-1558002038-1055907df827?w=800" },
    "LED Lighting": { aliases: ["led lighting", "led lights", "led bulb", "panel lights", "tube lights", "lighting"], online: "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=800" },
    "Wires & Cables": { aliases: ["wires and cables", "wire", "cable", "electrical wire"], online: "https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?w=800" },
    "MCB, RCCB & DB": { aliases: ["mcb rccb and db", "mcb", "rccb", "distribution board", "circuit breaker"], online: "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=800" },
    "Fans & Ventilation": { aliases: ["fans and ventilation", "ceiling fan", "exhaust fan", "fan"], online: "https://images.unsplash.com/photo-1618941716939-553df3c6c278?w=800" },
    "Motors & Pumps": { aliases: ["motors and pumps", "motor", "water pump", "pump"], online: "https://images.unsplash.com/photo-1581092160562-40aa08e78837?w=800" },
    "Inverter & Battery": { aliases: ["inverter and battery", "inverter", "battery", "ups"], online: "https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=800" },
    "Electrical Tools": { aliases: ["electrical tools", "multimeter", "tester", "pliers", "electrical tool"], online: "https://images.unsplash.com/photo-1581147036324-c1c89c2c8b5c?w=800" },
    "Electrical Accessories": { aliases: ["electrical accessories", "accessories", "junction box", "conduit"], online: "https://images.unsplash.com/photo-1498049794561-7780e7231661?w=800" },
    "Solar Products": { aliases: ["solar products", "solar panel", "solar inverter", "solar"], online: "https://images.unsplash.com/photo-1509391366360-2e959784a276?w=800" }
  };;

  const normalize = value => String(value || "")
    .toLowerCase()
    .trim()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const imageOf = product => {
    const value =
      product.imageUrl ||
      product.image ||
      product.photo ||
      product.productImage ||
      "";

    return /^https?:\/\//i.test(String(value).trim())
      ? String(value).trim()
      : "";
  };

  document.querySelectorAll(
    "#productCategories .category-card[data-category]"
  ).forEach(card => {
    const category = card.dataset.category;
    const img = card.querySelector("img");
    const config = categoryData[category];

    if (!img || !config) return;

    const aliases = config.aliases.map(normalize);

    const matchingProduct = allProducts.find(product =>
      aliases.includes(normalize(getProductCategory(product))) &&
      imageOf(product)
    );

    img.dataset.onlineFallback = config.online;
    img.dataset.imageSource = matchingProduct ? "product" : "online";

    img.onerror = function () {
      if (this.dataset.imageSource === "product") {
        this.dataset.imageSource = "online";
        this.src = this.dataset.onlineFallback;
        return;
      }

      if (this.dataset.imageSource !== "logo") {
        this.dataset.imageSource = "logo";
        this.src = RBTECH_LOGO;
        return;
      }

      // If even the local fallback cannot load, remove the broken-image icon.
      const placeholder = document.createElement("div");
      placeholder.className = "category-image-unavailable";
      placeholder.textContent = category;
      placeholder.setAttribute("role", "img");
      placeholder.setAttribute("aria-label", category + " image unavailable");
      placeholder.style.cssText =
        "width:100%;height:100%;min-height:120px;display:grid;place-items:center;background:#f1f5f3;color:#64748b;text-align:center;padding:12px;box-sizing:border-box;";
      this.replaceWith(placeholder);
    };

    img.alt = category;
    img.loading = "eager";

    img.src = matchingProduct
      ? imageOf(matchingProduct)
      : config.online;
  });
}

/* ================= LOAD PRODUCTS ================= */
async function loadProducts() {
  const grid = document.getElementById("productGrid");
  const trendingGrid = document.getElementById("trendingGrid");

  if (grid) grid.innerHTML = "<p>Loading products...</p>";

  try {
    const productMap = new Map();

    if (!currentTenantId || !["legacy", "customer"].includes(currentWebsiteMode)) {
      throw new Error("Website tenant is not verified.");
    }

    const customerSnap = await getDocs(query(
      collection(db, "customerProducts"),
      where("customerId", "==", currentTenantId),
      where("active", "==", true)
    ));

    customerSnap.forEach(item => productMap.set("customerProducts:" + item.id, {
      id: item.id,
      ...item.data(),
      sourceCollection: "customerProducts"
    }));

    allProducts = Array.from(productMap.values());
    filteredProducts = [...allProducts];

    renderCategoryImages();
    renderProducts();
    renderTrendingProducts();

  } catch (error) {
    console.error("Product loading error:", error);

    allProducts = [];
    filteredProducts = [];

    renderCategoryImages();

    if (grid) {
      grid.innerHTML = "<p>Unable to load products. Please try again later.</p>";
    }

    if (trendingGrid) {
      trendingGrid.innerHTML = "<p>Trending products are currently unavailable.</p>";
    }
  }
}

/* ================= PRODUCT CARDS ================= */
function productCardHTML(product) {
  const name = escapeHTML(getProductName(product));
  const category = escapeHTML(getProductCategory(product));
  const model = escapeHTML(product.model || "");
  const image = escapeHTML(getProductImage(product));
  const id = escapeHTML(product.id);

  return `
    <div class="product-card">
      <div class="product-image" onclick="window.openProductDetails('${id}')">
        <img src="${image}" alt="${name}" loading="lazy"
          onerror="this.onerror=null;this.src='${getFallbackImage()}'">
      </div>

      <div class="product-info">
        <span class="product-category">${category}</span>
        <h3>${name}</h3>
        ${model ? `<p>Model: ${model}</p>` : ""}

        <button type="button" onclick="window.openProductDetails('${id}')">
          VIEW DETAILS
        </button>

        <button type="button" onclick="window.whatsappProduct('${id}')">
          ENQUIRE NOW
        </button>
      </div>
    </div>`;
}

function renderProducts() {
  const grid = document.getElementById("productGrid");
  if (!grid) return;

  grid.innerHTML = filteredProducts.length
    ? filteredProducts.map(productCardHTML).join("")
    : "<p>No products found.</p>";
}

function renderTrendingProducts() {
  const grid = document.getElementById("trendingGrid");
  if (!grid) return;

  const trending = allProducts.filter(isTrending);

  grid.innerHTML = trending.length
    ? trending.map(productCardHTML).join("")
    : "<p>No trending products available.</p>";
}

/* ================= SEARCH AND FILTER ================= */
function filterProducts() {
  const search = document.getElementById("searchInput")?.value.trim().toLowerCase() || "";
  const category = document.getElementById("categoryFilter")?.value || "";

  filteredProducts = allProducts.filter(product => {
    const searchable = [
      product.name,
      product.productName,
      product.model,
      product.category,
      product.description
    ].filter(Boolean).join(" ").toLowerCase();

    return (!search || searchable.includes(search)) &&
      (!category || getProductCategory(product) === category);
  });

  renderProducts();
}

/* ================= SPECIFICATIONS ================= */
function specificationsHTML(specifications) {
  if (!specifications) return "";

  let rows = [];

  if (Array.isArray(specifications)) {
    rows = specifications.map(item => ({
      key: item.label || item.name || item.key || "",
      value: item.value ?? item.description ?? ""
    }));
  } else if (typeof specifications === "object") {
    rows = Object.entries(specifications).map(([key, value]) => ({
      key,
      value
    }));
  }

  rows = rows.filter(row => row.key && row.value !== "");

  if (!rows.length) return "";

  return `
    <div class="rb-detail-section">
      <h3>Technical Specifications</h3>
      <table class="rb-spec-table">
        <tbody>
          ${rows.map(row => `
            <tr>
              <th>${escapeHTML(row.key)}</th>
              <td>${escapeHTML(
                typeof row.value === "object"
                  ? JSON.stringify(row.value)
                  : row.value
              )}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>`;
}

/* ================= RFI FORM ================= */
function countryOptionsHTML() {
  const countries = [
    ["+91", "India (+91)"],
    ["+1", "USA / Canada (+1)"],
    ["+44", "United Kingdom (+44)"],
    ["+971", "UAE (+971)"],
    ["+966", "Saudi Arabia (+966)"],
    ["+65", "Singapore (+65)"],
    ["+61", "Australia (+61)"],
    ["+880", "Bangladesh (+880)"],
    ["+977", "Nepal (+977)"],
    ["+94", "Sri Lanka (+94)"]
  ];

  return countries.map(([code, label]) =>
    `<option value="${code}" ${code === "+91" ? "selected" : ""}>${label}</option>`
  ).join("");
}

function productRFIFormHTML(product) {
  const name = escapeHTML(getProductName(product));
  const model = escapeHTML(product.model || "");

  const a = Math.floor(Math.random() * 8) + 2;
  const b = Math.floor(Math.random() * 8) + 1;

  captchaAnswer = a + b;

  return `
    <div class="rb-rfi-column">
      <h3 class="rb-rfi-heading">Request for Information</h3>

      <p class="rb-rfi-subtitle">
        Please complete the form below. Our team will contact you regarding this product.
      </p>

      <form id="productRFIForm" class="rb-rfi-form">
        <label>Product</label>
        <input type="text" value="${name}" readonly>

        ${model ? `<label>Model Number</label><input type="text" value="${model}" readonly>` : ""}

        <label for="rfiName">Name *</label>
        <input id="rfiName" type="text" name="name"
          placeholder="Enter your full name" required maxlength="100">

        <label for="rfiEmail">Email Address *</label>
        <input id="rfiEmail" type="email" name="email"
          placeholder="Enter your email address" required maxlength="150">

        <label>Phone Number *</label>
        <div class="rb-phone-row">
          <select name="countryCode" aria-label="Country code" required>
            ${countryOptionsHTML()}
          </select>

          <input type="tel" name="phone" placeholder="Phone number"
            required inputmode="numeric" pattern="[0-9]{6,15}" maxlength="15">
        </div>

        <label for="rfiCompany">Company Name</label>
        <input id="rfiCompany" type="text" name="company"
          placeholder="Enter company name" maxlength="150">

        <label for="rfiMessage">Message *</label>
        <textarea id="rfiMessage" name="message"
          placeholder="Tell us about your requirements"
          required maxlength="2000"></textarea>

        <div class="rb-rfi-captcha">
          <strong>Security Verification</strong>
          <label for="rfiCaptcha">What is ${a} + ${b}?</label>
          <input id="rfiCaptcha" type="number" name="captcha"
            placeholder="Enter answer" required>
        </div>

        <label class="rb-rfi-privacy">
          <input type="checkbox" name="privacy" required>
          <span>
            I agree to the Privacy Policy and consent to being contacted by
            ${escapeHTML(getBrandName())} regarding this enquiry.
          </span>
        </label>

        <button type="submit" class="rb-rfi-submit">SUBMIT REQUEST</button>
      </form>

      <button type="button" class="rb-rfi-whatsapp" id="productWhatsApp">
        WhatsApp Enquiry
      </button>
    </div>`;
}
/* ================= PRODUCT DETAILS MODAL ================= */
function openProductDetails(productId) {
  const product = allProducts.find(item => item.id === productId);

  if (!product) {
    return showMessage("Product not found.", "error");
  }

  currentProduct = product;
  addProductDetailsStyles();

  const modal = document.getElementById("productModal");
  const content = document.getElementById("modalContent");

  if (!modal || !content) {
    return showMessage("Product details modal not found in HTML.", "error");
  }

  const features = normalizeArray(product.features);
  const brochure = product.brochureUrl || product.pdfUrl || "";

  content.innerHTML = `
    <button id="modalClose" type="button" aria-label="Close product details">×</button>

    <div class="rb-detail-header">
      <div class="rb-detail-brand">
        ${escapeHTML(getBrandName().toUpperCase())} | ELECTRICAL PRODUCTS & SERVICES
      </div>
      <h2>${escapeHTML(getProductName(product))}</h2>
    </div>

    <div class="rb-detail-layout">
      <div class="rb-detail-main">

        <div class="rb-detail-product">
          <div class="rb-detail-photo">
            <img src="${escapeHTML(getProductImage(product))}"
              alt="${escapeHTML(getProductName(product))}"
              onerror="this.onerror=null;this.src='${getFallbackImage()}'">
          </div>

          <div class="rb-detail-summary">
            <h3>${escapeHTML(getProductName(product))}</h3>

            <p><strong>Category:</strong>
              ${escapeHTML(getProductCategory(product))}
            </p>

            ${product.model ? `
              <p><strong>Model:</strong>
                ${escapeHTML(product.model)}
              </p>
            ` : ""}

            ${product.description ? `
              <p>${escapeHTML(product.description)}</p>
            ` : ""}

            <div class="rb-detail-actions">
              <button type="button" id="productWhatsAppTop">
                WhatsApp Enquiry
              </button>
            </div>

            ${brochure ? `
              <a class="rb-detail-brochure"
                href="${escapeHTML(safeURL(brochure))}"
                target="_blank" rel="noopener">
                View / Download Product Brochure
              </a>
            ` : ""}
          </div>
        </div>

        ${product.description ? `
          <div class="rb-detail-section">
            <h3>Product Description</h3>
            <div class="rb-detail-description">
              ${escapeHTML(product.description)}
            </div>
          </div>
        ` : ""}

        ${features.length ? `
          <div class="rb-detail-section">
            <h3>Key Features</h3>
            <ul class="rb-detail-features">
              ${features.map(x => `<li>${escapeHTML(x)}</li>`).join("")}
            </ul>
          </div>
        ` : ""}

        ${specificationsHTML(product.specifications)}

      </div>

      ${productRFIFormHTML(product)}
    </div>
  `;

  modal.style.display = "flex";
  modal.classList.add("active");
  document.body.style.overflow = "hidden";

  document.getElementById("modalClose")
    ?.addEventListener("click", closeProductModal);

  document.getElementById("productWhatsApp")
    ?.addEventListener("click", () => whatsappProduct(productId));

  document.getElementById("productWhatsAppTop")
    ?.addEventListener("click", () => whatsappProduct(productId));

  document.getElementById("productRFIForm")
    ?.addEventListener("submit", submitProductRFI);
}

function closeProductModal() {
  const modal = document.getElementById("productModal");

  if (modal) {
    modal.classList.remove("active");
    modal.style.display = "none";
  }

  document.body.style.overflow = "";
}

/* ================= WHATSAPP ================= */
function whatsappProduct(productId) {
  const product = allProducts.find(item => item.id === productId);
  if (!product) return;

  const message = [
    `Hello ${getBrandName()},`,
    "",
    "I am interested in this product:",
    `Product: ${getProductName(product)}`,
    `Category: ${getProductCategory(product)}`,
    `Model: ${product.model || "Not specified"}`,
    "",
    "Please share more details."
  ].join("\n");

  window.open(
    `https://wa.me/${getWhatsAppNumber()}?text=${encodeURIComponent(message)}`,
    "_blank",
    "noopener"
  );
}
/* ================= EMAIL NOTIFICATION ================= */

async function sendEnquiryEmail(data) {
  const response = await fetch(
    `${MEDIA_API_BASE}/send-enquiry`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name: data.name,
        email: data.email,
        phone: data.phone,
        company: data.company || "",
        message: data.message || "",
        productName: data.productName,
        productModel: data.productModel || ""
      })
    }
  );

  let result = {};

  try {
    result = await response.json();
  } catch (error) {
    result = {};
  }

  if (!response.ok) {
    throw new Error(
      result.message || result.error || "Email notification failed."
    );
  }

  console.log("Enquiry email notification sent:", result);
  return result;
}


/* ================= SAVE ENQUIRY ================= */
async function saveEnquiry(data) {
  if (
    !currentTenantId ||
    !["legacy", "customer"].includes(currentWebsiteMode)
  ) {
    throw new Error("Customer website identify nahi hua.");
  }

  const tenantUid = String(
    currentTenant?.uid || ""
  ).trim();

  // UID must match customers/{customerId}.uid
  if (!tenantUid) {
    console.error("Tenant UID missing:", {
      currentTenantId,
      currentWebsiteMode,
      currentTenant
    });

    throw new Error(
      "Customer UID missing. Please check website tenant configuration."
    );
  }

  const enquiryPayload = {
    ...data,
    customerId: currentTenantId,
    customerUid: tenantUid,
    status: "new",
    read: false,
    source: "website-inquiry",
    createdAt: serverTimestamp()
  };

  console.log("Enquiry payload check:", {
    customerId: enquiryPayload.customerId,
    customerUid: enquiryPayload.customerUid,
    type: enquiryPayload.type,
    phone: enquiryPayload.phone,
    privacyAccepted: enquiryPayload.privacyAccepted
  });

  await addDoc(
    collection(db, "enquiries"),
    enquiryPayload
  );

  console.log(
    "Enquiry saved successfully:",
    currentTenantId
  );
}


/* ================= PRODUCT RFI SUBMISSION ================= */

async function submitProductRFI(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const formData = new FormData(form);

  if (Number(formData.get("captcha")) !== captchaAnswer) {
    showMessage("Incorrect security verification answer.", "error");
    return;
  }

  if (!formData.get("privacy")) {
    showMessage("Please accept the Privacy Policy.", "error");
    return;
  }

  const phone = String(
    formData.get("phone") || ""
  ).replace(/\D/g, "");

  if (phone.length < 6 || phone.length > 15) {
    showMessage("Please enter a valid phone number.", "error");
    return;
  }

  const submitButton = form.querySelector(
    'button[type="submit"]'
  );

  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = "Submitting...";
  }

  try {
    const enquiryData = {
      type: "Product RFI",

      name: String(formData.get("name") || "").trim(),

      email: String(formData.get("email") || "").trim(),

      countryCode: formData.get("countryCode") || "+91",

      phone: `${formData.get("countryCode") || "+91"} ${phone}`,

      company: String(formData.get("company") || "").trim(),

      message: String(formData.get("message") || "").trim(),

      productName: currentProduct
        ? getProductName(currentProduct)
        : "",

      productModel: currentProduct?.model || "",

      customerProductId: currentProduct?.id || "",

      privacyAccepted: true
    };

    // STEP 1: Save enquiry in Firestore
    await saveEnquiry(enquiryData);

    // STEP 2: Send email notification
    try {
      if (currentWebsiteMode === "customer") {
        await sendEnquiryEmail(enquiryData);
      }
    } catch (emailError) {
      // Email failure will NOT cancel the saved enquiry.
      console.error(
        "Email notification error:",
        emailError
      );
    }

    // STEP 3: Show success
    showMessage(
      "Your enquiry has been submitted successfully.",
      "success"
    );

    form.reset();
    closeProductModal();

  } catch (error) {
    console.error("RFI submission error:", error);

    showMessage(
      "Unable to submit enquiry. Please try WhatsApp.",
      "error"
    );

  } finally {
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = "SUBMIT REQUEST";
    }
  }
}
/* ================= GENERAL WEBSITE FORM ================= */
function setupWebsiteInquiryForm() {
  const form = document.getElementById("websiteInquiryForm");
  if (!form) return;

  form.addEventListener("submit", async event => {
    event.preventDefault();

    const formData = new FormData(form);

    try {
      await saveEnquiry({
        type: "Website Inquiry",
        name: formData.get("name") || "",
        email: formData.get("email") || "",
        phone: formData.get("phone") || "",
        message: formData.get("message") || ""
      });

      showMessage("Your enquiry has been submitted.", "success");
      form.reset();

    } catch (error) {
      console.error(error);
      showMessage("Unable to submit enquiry.", "error");
    }
  });
}

/* ================= CATEGORY BUTTONS ================= */
function setupCategoryButtons() {
  document.querySelectorAll("[data-category]").forEach(button => {
    button.addEventListener("click", event => {
      event.preventDefault();

      const filter = document.getElementById("categoryFilter");

      if (filter) {
        filter.value = button.dataset.category;
      }

      filterProducts();

      document.getElementById("products")
        ?.scrollIntoView({ behavior: "smooth" });
    });
  });
}

/* ================= MODAL EVENTS ================= */
function setupModalEvents() {
  const modal = document.getElementById("productModal");

  modal?.addEventListener("click", event => {
    if (event.target === modal) {
      closeProductModal();
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeProductModal();
    }
  });
}

/* ================= GLOBAL FUNCTIONS ================= */
window.openProductDetails = openProductDetails;
window.whatsappProduct = whatsappProduct;
window.closeProductModal = closeProductModal;

/* ================= INITIALIZE WEBSITE ================= */
async function initializeWebsite() {
  try {
    const tenantReady = await resolveWebsiteTenant();

    if (!tenantReady) {
      throw new Error(
        "RB Tech Solution website could not initialize. Please check the Firebase connection and customer1 profile."
      );
    }

    applyTenantBranding();

    requestAnimationFrame(applyTenantBranding);

    document.getElementById("searchInput")
      ?.addEventListener("input", filterProducts);

    document.getElementById("categoryFilter")
      ?.addEventListener("change", filterProducts);

    setupCategoryButtons();
    setupModalEvents();
    setupWebsiteInquiryForm();
    addProductDetailsStyles();

    // Show category pictures without waiting for Firestore.
    renderCategoryImages();

    // Load tenant products and replace matching category pictures with product photos.
    await loadProducts();

    console.log("Customer website initialized:", currentTenantId);

  } catch (error) {
    console.error("Website initialization error:", error);

    // Even if tenant resolution fails, show the online category pictures.
    renderCategoryImages();

    const grid = document.getElementById("productGrid");

    if (grid) {
      grid.innerHTML =
        "<p>Website configuration error. Please contact support.</p>";
    }
  }
}

initializeWebsite();
