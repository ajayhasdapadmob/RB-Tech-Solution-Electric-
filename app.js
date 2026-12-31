
import { db } from "./firebase.js";

import {
  collection,
  getDocs,
  addDoc,
  doc,
  getDoc,
  query,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

/* ================= CONFIGURATION ================= */

const TENANT_ID = "roshanipowerservices";
const PUBLIC_WEBSITE_CONFIG_ID = "roshanipowerservices.com";

const MEDIA_API_BASE =
  "https://rb-tech-media-api.ajayhasda623.workers.dev";

const PUBLIC_BRAND_NAME = "ROSHANI POWER SERVICES";
const ROSHANI_LOGO = "images/roshani-power-services-logo.png";
const DEFAULT_IMAGE = "images/roshani-power-services-logo.png";
const LEGACY_WHATSAPP_NUMBER = "919606140897";

let currentTenantId = null;
let currentTenant = null;
let currentWebsiteMode = null;

let allProducts = [];
let filteredProducts = [];
let currentProduct = null;
let captchaAnswer = null;
let websiteExpired = false;

/* ================= HELPERS ================= */

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function safeURL(value) {
  try {
    const url = new URL(value, window.location.origin);

    if (!["http:", "https:"].includes(url.protocol)) {
      return "";
    }

    return url.href;
  } catch {
    return "";
  }
}

function normalizeArray(value) {
  if (Array.isArray(value)) return value;

  if (typeof value === "string" && value.trim()) {
    return value.split(",").map(item => item.trim()).filter(Boolean);
  }

  return [];
}

function getBrandName() {
  return PUBLIC_BRAND_NAME;
}

function getWhatsAppNumber() {
  return String(
    currentTenant?.whatsapp ||
    currentTenant?.phone ||
    LEGACY_WHATSAPP_NUMBER
  ).replace(/\D/g, "");
}

function getProductName(product) {
  return product?.name ||
    product?.productName ||
    "Product";
}

function getProductCategory(product) {
  return product?.category || "General";
}

function getProductImage(product) {
  return safeURL(product?.imageUrl || product?.image || "") ||
    DEFAULT_IMAGE;
}

function getFallbackImage() {
  return DEFAULT_IMAGE;
}

function isTrending(product) {
  return product?.trending === true ||
    product?.isTrending === true;
}

function showMessage(message, type = "info") {
  let box = document.getElementById("websiteMessage");

  if (!box) {
    box = document.createElement("div");
    box.id = "websiteMessage";
    box.style.cssText = `
      position:fixed;
      top:20px;
      left:50%;
      transform:translateX(-50%);
      z-index:999999;
      padding:14px 22px;
      border-radius:8px;
      background:#071b2b;
      color:white;
      max-width:90%;
      text-align:center;
      box-shadow:0 4px 15px #0003;
    `;
    document.body.appendChild(box);
  }

  box.textContent = message;
  box.dataset.type = type;
  box.style.display = "block";

  window.setTimeout(() => {
    box.style.display = "none";
  }, 5000);
}

/* ================= SUBSCRIPTION CHECK ================= */

/*
  Public website reads only the publicWebsites document.
  Do NOT grant public read access to customers/{customerId}.
*/

async function checkWebsiteSubscription() {
  const statusRef = doc(
    db,
    "publicWebsites",
    TENANT_ID
  );

  const statusSnap = await getDoc(statusRef);

  if (!statusSnap.exists()) {
    throw new Error(
      "Public website configuration not found."
    );
  }

  const status = statusSnap.data();

  if (status.customerId !== TENANT_ID) {
    throw new Error("Website customer verification failed.");
  }

  if (
    status.active !== true ||
    status.domainVerified !== true
  ) {
    return false;
  }

  const expiry = status.subscriptionExpiry;

  if (!expiry || typeof expiry.toDate !== "function") {
    throw new Error("Subscription expiry date is missing.");
  }

  return expiry.toDate().getTime() > Date.now();
}

/* ================= EXPIRY SCREEN ================= */

function showExpiredWebsite() {
  websiteExpired = true;

  document.body.innerHTML = `
    <main style="
      min-height:100vh;
      display:flex;
      align-items:center;
      justify-content:center;
      padding:24px;
      box-sizing:border-box;
      background:#071b2b;
      color:white;
      font-family:Arial,sans-serif;
      text-align:center;
    ">
      <section style="
        max-width:600px;
        background:#102d42;
        padding:40px 25px;
        border-radius:16px;
        box-shadow:0 10px 40px #0005;
      ">
        <h1 style="color:#ffbd45">
          Website Subscription Expired
        </h1>

        <p style="font-size:17px;line-height:1.7">
          This website subscription has expired.
          Please contact the administrator for renewal.
        </p>

        <p>
          Website: ${escapeHTML(getBrandName())}
        </p>

        <a href="https://wa.me/${getWhatsAppNumber()}"
          style="
            display:inline-block;
            padding:13px 25px;
            margin-top:15px;
            background:#16a34a;
            color:white;
            text-decoration:none;
            border-radius:7px;
            font-weight:bold;
          ">
          CONTACT ADMINISTRATOR
        </a>
      </section>
    </main>
  `;
}

/* ================= TENANT RESOLVER ================= */



async function resolveWebsiteTenant() {
  try {
    currentTenantId = TENANT_ID;
    currentWebsiteMode = "customer";

    const publicRef = doc(
      db,
      "publicWebsites",
      PUBLIC_WEBSITE_CONFIG_ID
    );

    const publicSnap = await getDoc(publicRef);

    if (!publicSnap.exists()) {
      throw new Error("Public website configuration not found.");
    }

    const config = publicSnap.data();

    if (config.customerId !== TENANT_ID) {
      throw new Error("Website customer verification failed.");
    }

    if (
      config.active !== true ||
      config.domainVerified !== true
    ) {
      throw new Error("Website is inactive or domain is not verified.");
    }

    const expiry = config.subscriptionExpiry;

    if (!expiry || typeof expiry.toDate !== "function") {
      throw new Error("Subscription expiry date is missing.");
    }

    if (expiry.toDate().getTime() <= Date.now()) {
      websiteExpired = true;
      return false;
    }

    websiteExpired = false;

    currentTenant = {
      businessName: config.businessName || PUBLIC_BRAND_NAME,
      phone: config.phone || "",
      whatsapp: config.whatsapp || config.phone || "",
      email: config.email || "",
      websiteLogo: config.logoUrl || config.websiteLogo || ROSHANI_LOGO,
      logoUrl: config.logoUrl || config.websiteLogo || ROSHANI_LOGO,
      ownerName: config.ownerName || "",
      uid: config.uid || ""
    };

    return true;

  } catch (error) {
    console.error("Tenant verification error:", error);
    throw error;
  }
}

/* ================= INSTANT WEBSITE BRANDING ================= */

function showInstantWebsiteBranding() {
  document.title = `${PUBLIC_BRAND_NAME} | Electrical Products & Services`;

  document.querySelectorAll("[data-brand-name]").forEach(element => {
    element.textContent = PUBLIC_BRAND_NAME;
  });

  document.querySelectorAll("[data-brand-logo]").forEach(element => {
    element.src = ROSHANI_LOGO;
    element.loading = "eager";
    element.decoding = "async";
    element.fetchPriority = "high";
  });
}

/* ================= WEBSITE BRANDING ================= */

function applyTenantBranding() {
  if (!currentTenant) return;

  document.querySelectorAll("[data-brand-name]").forEach(element => {
    element.textContent = getBrandName();
  });

  document.querySelectorAll("[data-brand-phone]").forEach(element => {
    element.textContent = currentTenant.phone;
  });

  document.querySelectorAll("[data-brand-email]").forEach(element => {
    element.textContent = currentTenant.email;
  });

  document.querySelectorAll("[data-brand-logo]").forEach(element => {
    element.src = safeURL(currentTenant.websiteLogo) || ROSHANI_LOGO;
  });

  document.title = `${getBrandName()} | Electrical Products & Services`;
}

/* ================= CATEGORY IMAGES ================= */

function renderCategoryImages() {
  document.querySelectorAll("[data-category]").forEach(button => {
    button.addEventListener("click", () => {
      const filter = document.getElementById("categoryFilter");

      if (filter) {
        filter.value = button.dataset.category;
        filterProducts();
      }
    });
  });
}

/* ================= PRODUCT LOADING ================= */

async function loadProducts() {
  const grid = document.getElementById("productGrid");
  const trendingGrid = document.getElementById("trendingGrid");

  if (grid) grid.innerHTML = "<p>Loading products...</p>";

  try {
    const productMap = new Map();

    const productQuery = query(
      collection(db, "customerProducts"),
      where("customerId", "==", currentTenantId),
      where("active", "==", true)
    );

    const productSnap = await getDocs(productQuery);

    productSnap.forEach(item => {
      productMap.set(item.id, {
        id: item.id,
        ...item.data()
      });
    });

    allProducts = Array.from(productMap.values());
    filteredProducts = [...allProducts];

    renderProducts();
    renderTrendingProducts();

  } catch (error) {
    console.error("Product loading error:", error);

    if (grid) {
      grid.innerHTML =
        "<p>Unable to load products. Please try again later.</p>";
    }

    if (trendingGrid) {
      trendingGrid.innerHTML =
        "<p>Trending products are currently unavailable.</p>";
    }
  }
}
/* ================= LAZY PRODUCT LOADING ================= */

let productsLoadingStarted = false;

function scheduleProductLoading() {
  if (productsLoadingStarted) return;

  const target =
    document.getElementById("products") ||
    document.getElementById("productGrid");

  if (!target) {
    productsLoadingStarted = true;
    loadProducts();
    return;
  }

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        productsLoadingStarted = true;
        observer.disconnect();
        loadProducts();
      }
    }, {
      rootMargin: "600px 0px"
    });

    observer.observe(target);
  } else {
    productsLoadingStarted = true;
    loadProducts();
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
      <div class="product-image"
        onclick="window.openProductDetails('${id}')">

        <img
          src="${image}"
          alt="${name}"
          loading="lazy"
          decoding="async"
          fetchpriority="low"
          onerror="this.onerror=null;this.src='${getFallbackImage()}'">
      </div>

      <div class="product-info">
        <span class="product-category">${category}</span>
        <h3>${name}</h3>

        ${model ? `<p>Model: ${model}</p>` : ""}

        <button type="button"
          onclick="window.openProductDetails('${id}')">
          VIEW DETAILS
        </button>

        <button type="button"
          onclick="window.whatsappProduct('${id}')">
          ENQUIRE NOW
        </button>
      </div>
    </div>`;
}


function renderProducts() {
  const grid = document.getElementById("productGrid");
  if (!grid) return;

  grid.innerHTML = filteredProducts.length
    ? filteredProducts.map((product, index) => {
        let html = productCardHTML(product);

        if (index < 2) {
          html = html.replace(
            'loading="lazy"',
            'loading="eager"'
          ).replace(
            'fetchpriority="low"',
            'fetchpriority="high"'
          );
        }

        return html;
      }).join("")
    : "<p>No products found.</p>";
}
/* =====================================
   RENDER TRENDING PRODUCTS
===================================== */

function renderTrendingProducts() {
  const grid = document.getElementById("trendingGrid");

  if (!grid) {
    console.warn("Trending products grid not found");
    return;
  }

  const trendingProducts = allProducts.filter(isTrending);

  grid.innerHTML = trendingProducts.length
    ? trendingProducts.map((product, index) => {
        let html = productCardHTML(product);

        if (index < 2) {
          html = html.replace(
            'loading="lazy"',
            'loading="eager"'
          ).replace(
            'fetchpriority="low"',
            'fetchpriority="high"'
          );
        }

        return html;
      }).join("")
    : "<p>No trending products available right now.</p>";
}
/* ================= SEARCH AND FILTER ================= */

function filterProducts() {
  const search =
    document.getElementById("searchInput")
      ?.value.trim().toLowerCase() || "";

  const category =
    document.getElementById("categoryFilter")?.value || "";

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
        <input id="rfiName" type="text" name="name" required maxlength="100">

        <label for="rfiEmail">Email Address *</label>
        <input id="rfiEmail" type="email" name="email" required maxlength="150">

        <label>Phone Number *</label>
        <div class="rb-phone-row">
          <select name="countryCode" required>
            ${countryOptionsHTML()}
          </select>

          <input type="tel" name="phone"
            placeholder="Phone number"
            required inputmode="numeric"
            pattern="[0-9]{6,15}" maxlength="15">
        </div>

        <label for="rfiCompany">Company Name</label>
        <input id="rfiCompany" type="text" name="company" maxlength="150">

        <label for="rfiMessage">Message *</label>
        <textarea id="rfiMessage" name="message"
          required maxlength="2000"></textarea>

        <div class="rb-rfi-captcha">
          <strong>Security Verification</strong>
          <label>What is ${a} + ${b}?</label>
          <input id="rfiCaptcha" type="number"
            name="captcha" required>
        </div>

        <label class="rb-rfi-privacy">
          <input type="checkbox" name="privacy" required>
          <span>
            I agree to the Privacy Policy and consent to being contacted by
            ${escapeHTML(getBrandName())} regarding this enquiry.
          </span>
        </label>

        <button type="submit" class="rb-rfi-submit">
          SUBMIT REQUEST
        </button>
      </form>

      <button type="button"
        class="rb-rfi-whatsapp"
        id="productWhatsApp">
        WhatsApp Enquiry
      </button>
    </div>`;
}

/* ================= PRODUCT DETAILS MODAL ================= */

function openProductDetails(productId) {
  if (websiteExpired) return;

  const product = allProducts.find(item => item.id === productId);

  if (!product) {
    return showMessage("Product not found.", "error");
  }

  currentProduct = product;

  const modal = document.getElementById("productModal");
  const content = document.getElementById("modalContent");

  if (!modal || !content) {
    return showMessage(
      "Product details modal not found in HTML.",
      "error"
    );
  }

  const features = normalizeArray(product.features);
  const brochure = product.brochureUrl || product.pdfUrl || "";

  content.innerHTML = `
    <button id="modalClose" type="button"
      aria-label="Close product details">×</button>

    <div class="rb-detail-header">
      <h2>${escapeHTML(getProductName(product))}</h2>
    </div>

    <div class="rb-detail-layout">
      <div class="rb-detail-main">

        <div class="rb-detail-product">
          <div class="rb-detail-photo">
            <img id="rbDetailProductImage" src="${escapeHTML(getProductImage(product))}"
              alt="${escapeHTML(getProductName(product))}"
              onerror="this.onerror=null;this.src='${getFallbackImage()}'">
            <button type="button" class="rb-view-full-image" id="rbViewFullImage">
              <span aria-hidden="true">⛶</span> View Full Image
            </button>
          </div>

          <div class="rb-detail-summary">
            <h3>${escapeHTML(getProductName(product))}</h3>

            <p><strong>Category:</strong>
              ${escapeHTML(getProductCategory(product))}
            </p>

            ${product.model ? `
              <p><strong>Model:</strong>
                ${escapeHTML(product.model)}
              </p>` : ""}

            ${product.description ? `
              <p>${escapeHTML(product.description)}</p>` : ""}

            <button type="button" id="productWhatsAppTop">
              WhatsApp Enquiry
            </button>

            ${brochure ? `
              <a class="rb-detail-brochure"
                href="${escapeHTML(safeURL(brochure))}"
                target="_blank" rel="noopener">
                View / Download Product Brochure
              </a>` : ""}
          </div>
        </div>

        ${product.description ? `
          <div class="rb-detail-section">
            <h3>Product Description</h3>
            <p>${escapeHTML(product.description)}</p>
          </div>` : ""}

        ${features.length ? `
          <div class="rb-detail-section">
            <h3>Key Features</h3>
            <ul class="rb-detail-features">
              ${features.map(item =>
                `<li>${escapeHTML(item)}</li>`
              ).join("")}
            </ul>
          </div>` : ""}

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

  document.getElementById("rbViewFullImage")
    ?.addEventListener("click", () => {
      const image = document.getElementById("rbDetailProductImage");
      if (image) openProductImageViewer(image.src, image.alt);
    });

  document.getElementById("productWhatsApp")
    ?.addEventListener("click", () => whatsappProduct(productId));

  document.getElementById("productWhatsAppTop")
    ?.addEventListener("click", () => whatsappProduct(productId));

  document.getElementById("productRFIForm")
    ?.addEventListener("submit", submitProductRFI);
}

/* ================= FULL PRODUCT IMAGE VIEWER ================= */

function openProductImageViewer(imageUrl, imageAlt = "Product image") {
  closeProductImageViewer();

  const viewer = document.createElement("div");
  viewer.className = "rb-product-image-viewer";
  viewer.id = "rbProductImageViewer";
  viewer.setAttribute("role", "dialog");
  viewer.setAttribute("aria-modal", "true");
  viewer.setAttribute("aria-label", "Full product image");

  viewer.innerHTML = `
    <button type="button" class="rb-image-viewer-close"
      aria-label="Close full image">×</button>
    <div class="rb-image-viewer-toolbar">
      <button type="button" class="rb-image-zoom-out" aria-label="Zoom out">−</button>
      <button type="button" class="rb-image-zoom-reset">Fit to screen</button>
      <button type="button" class="rb-image-zoom-in" aria-label="Zoom in">+</button>
    </div>
    <div class="rb-image-viewer-stage">
      <img class="rb-image-viewer-photo" src="${escapeHTML(imageUrl)}"
        alt="${escapeHTML(imageAlt)}">
    </div>
    <p class="rb-image-viewer-hint">Use + / − to zoom. On mobile, pinch to zoom.</p>
  `;

  document.body.appendChild(viewer);
  document.body.classList.add("rb-image-viewer-open");

  const photo = viewer.querySelector(".rb-image-viewer-photo");
  let zoom = 1;
  const applyZoom = () => {
    photo.style.transform = `scale(${zoom})`;
    photo.style.cursor = zoom > 1 ? "zoom-out" : "zoom-in";
  };

  viewer.querySelector(".rb-image-viewer-close")
    .addEventListener("click", closeProductImageViewer);
  viewer.querySelector(".rb-image-zoom-in")
    .addEventListener("click", () => { zoom = Math.min(zoom + 0.25, 3); applyZoom(); });
  viewer.querySelector(".rb-image-zoom-out")
    .addEventListener("click", () => { zoom = Math.max(zoom - 0.25, 1); applyZoom(); });
  viewer.querySelector(".rb-image-zoom-reset")
    .addEventListener("click", () => { zoom = 1; applyZoom(); });
  photo.addEventListener("click", () => {
    zoom = zoom > 1 ? 1 : 1.5;
    applyZoom();
  });
  viewer.addEventListener("click", event => {
    if (event.target === viewer) closeProductImageViewer();
  });
  viewer._escapeHandler = event => {
    if (event.key === "Escape") closeProductImageViewer();
  };
  document.addEventListener("keydown", viewer._escapeHandler);
}

function closeProductImageViewer() {
  const viewer = document.getElementById("rbProductImageViewer");
  if (!viewer) return;
  if (viewer._escapeHandler) {
    document.removeEventListener("keydown", viewer._escapeHandler);
  }
  viewer.remove();
  document.body.classList.remove("rb-image-viewer-open");
}

function closeProductModal() {
  closeProductImageViewer();
  const modal = document.getElementById("productModal");

  if (modal) {
    modal.classList.remove("active");
    modal.style.display = "none";
  }

  document.body.style.overflow = "";
}

/* ================= WHATSAPP ================= */

function whatsappProduct(productId) {
  if (websiteExpired) return;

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
      body: JSON.stringify(data)
    }
  );

  let result = {};

  try {
    result = await response.json();
  } catch {
    result = {};
  }

  if (!response.ok) {
    throw new Error(
      result.message || result.error ||
      "Email notification failed."
    );
  }

  return result;
}

/* ================= SAVE ENQUIRY ================= */

async function saveEnquiry(data) {
  if (websiteExpired) {
    throw new Error("Website subscription has expired.");
  }

  if (!currentTenantId || !currentTenant?.uid) {
    throw new Error("Customer website configuration is incomplete.");
  }

  const enquiryPayload = {
    ...data,
    customerId: currentTenantId,
    customerUid: currentTenant.uid,
    status: "new",
    read: false,
    source: "website-inquiry",
    createdAt: serverTimestamp()
  };

  await addDoc(
    collection(db, "enquiries"),
    enquiryPayload
  );
}

/* ================= RFI SUBMISSION ================= */

async function submitProductRFI(event) {
  event.preventDefault();

  if (websiteExpired) return;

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

  const submitButton =
    form.querySelector('button[type="submit"]');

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

    await saveEnquiry(enquiryData);

    try {
      await sendEnquiryEmail(enquiryData);
    } catch (emailError) {
      console.error("Email notification error:", emailError);
    }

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

    if (websiteExpired) return;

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

  // Show static branding immediately
  showInstantWebsiteBranding();

  // Setup website interactions immediately
  document.getElementById("searchInput")
    ?.addEventListener("input", filterProducts);

  document.getElementById("categoryFilter")
    ?.addEventListener("change", filterProducts);

  setupCategoryButtons();
  setupModalEvents();
  setupWebsiteInquiryForm();

  // Verify tenant in background
  try {
    const tenantReady = await resolveWebsiteTenant();

    if (!tenantReady) {
      showExpiredWebsite();
      return;
    }

    // Apply verified customer branding
    applyTenantBranding();

    // Load products only after verification
   scheduleProductLoading();

    console.log(
      "Customer website initialized:",
      currentTenantId
    );

  } catch (error) {
    console.error("Website initialization error:", error);

    const grid = document.getElementById("productGrid");

    if (grid) {
      grid.innerHTML =
        "<p>Website configuration could not be verified.</p>";
    }

    showMessage(
      "Website configuration could not be verified.",
      "error"
    );
  }
}

initializeWebsite();
