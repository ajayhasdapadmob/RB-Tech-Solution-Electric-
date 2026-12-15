
const PROJECT_ID = "rb-tech-solution";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/datastore";

/* =========================================
   COMPANY CONFIGURATION
========================================= */

const COMPANIES = {
  intelloelectric: {
    name: "INTELLO ELECTRIC",
    logo: "https://intelloelectric.com/images/products/intello-logo.png",
    email: "ajayhasda623@gmail.com",
    phones: ["9663116089", "9353689775"]
  },

  roshanipowerservices: {
    name: "ROSHANI POWER SERVICES",
    logo: "https://raw.githubusercontent.com/ajayhasdapadmob/RB-Tech-Solution-Electric-/main/images/roshani-power-services-logo.png",
    email: "roshanipowerservice@gmail.com",
    phones: ["9606140897"]
  },

  customer1: {
    name: "RB TECH SOLUTION",
    logo: "/rb-tech-logo.svg",
    email: "ajayhasda623@gmail.com",
    phones: ["9663116089", "9353689775"]
  }
};

/* =========================================
   DOMAIN MAPPING
========================================= */

const DOMAIN_MAP = {
  "intelloelectric.com": {
    customerId: "intelloelectric",
    websiteDocId: "intelloelectric.com"
  },

  "roshanipowerservices.com": {
    customerId: "roshanipowerservices",
    websiteDocId: "roshanipowerservice"
  },

  "rb-tech-solution-electric.pages.dev": {
    customerId: "roshanipowerservices",
    websiteDocId: "roshanipowerservice"
  },

  "ajayhasdapadmob.github.io": {
    customerId: "customer1",
    websiteDocId: "ajayhasdapadmob.github.io"
  }
};

/* =========================================
   ADMIN AND ASSET ROUTES
========================================= */

function isAdminPath(path) {
  const routes = [
    "/customer-admin",
    "/customer-admin.html",
    "/customer-dashboard",
    "/customer-dashboard.html",
    "/master-admin",
    "/master-admin.html",
    "/admin",
    "/admin.html",
    "/login",
    "/login.html",
    "/renewal",
    "/renewal.html",
    "/subscription",
    "/subscription.html"
  ];

  return routes.some(route =>
    path === route || path.startsWith(route + "/")
  );
}

function isAssetOrApi(path) {
  if (path.startsWith("/api/")) return true;

  return /\.(css|js|png|jpg|jpeg|webp|gif|svg|ico|woff|woff2|ttf|eot|map|pdf|mp4|webm)$/i.test(path);
}

/* =========================================
   BASE64 URL ENCODING
========================================= */

function base64UrlEncode(value) {
  const bytes = typeof value === "string"
    ? new TextEncoder().encode(value)
    : value;

  let binary = "";

  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

/* =========================================
   PRIVATE KEY
========================================= */

function pemToBytes(pem) {
  const base64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");

  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes;
}

/* =========================================
   FIREBASE ACCESS TOKEN
========================================= */

async function getAccessToken(env) {
  if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    throw new Error("Firebase service account secret missing.");
  }

  const account = JSON.parse(
    env.FIREBASE_SERVICE_ACCOUNT_JSON
  );

  const now = Math.floor(Date.now() / 1000);

  const header = {
    alg: "RS256",
    typ: "JWT"
  };

  const claim = {
    iss: account.client_email,
    scope: SCOPE,
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600
  };

  const unsigned =
    base64UrlEncode(JSON.stringify(header)) +
    "." +
    base64UrlEncode(JSON.stringify(claim));

  const privateKey = await crypto.subtle.importKey(
    "pkcs8",
    pemToBytes(account.private_key),
    {
      name: "RSASSA-PKCS1-v1_5",
      hash: "SHA-256"
    },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(unsigned)
  );

  const jwt =
    unsigned + "." +
    base64UrlEncode(new Uint8Array(signature));

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt
    })
  });

  const result = await response.json();

  if (!response.ok || !result.access_token) {
    throw new Error("Firebase token authentication failed.");
  }

  return result.access_token;
}

/* =========================================
   FIRESTORE DOCUMENT
========================================= */

async function getDocument(documentPath, token) {
  const url =
    "https://firestore.googleapis.com/v1/projects/" +
    PROJECT_ID +
    "/databases/(default)/documents/" +
    documentPath;

  const response = await fetch(url, {
    headers: {
      Authorization: "Bearer " + token
    }
  });

  if (response.status === 404) return null;

  if (!response.ok) {
    throw new Error("Firestore request failed: " + response.status);
  }

  return response.json();
}

/* =========================================
   FIRESTORE FIELD HELPERS
========================================= */

function getFields(document) {
  return document?.fields || {};
}

function getString(fields, name) {
  const field = fields[name];

  if (!field) return "";

  return String(
    field.stringValue ??
    field.integerValue ??
    field.doubleValue ??
    ""
  );
}

function getBoolean(fields, name) {
  return fields[name]?.booleanValue === true;
}

function getTimestamp(fields, name) {
  const field = fields[name];

  if (!field) return null;

  if (field.timestampValue) {
    const value = new Date(field.timestampValue).getTime();

    return Number.isFinite(value) ? value : null;
  }

  if (field.integerValue) {
    const value = Number(field.integerValue);

    return Number.isFinite(value) ? value : null;
  }

  return null;
}

/* =========================================
   HTML ESCAPING
========================================= */

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

/* =========================================
   SUBSCRIPTION EXPIRED PAGE
========================================= */


function blockedPage(customerId) {
  const companyName = "ROSHANI POWER SERVICES";
  const logo = "https://raw.githubusercontent.com/ajayhasdapadmob/RB-Tech-Solution-Electric-/main/images/roshani-power-services-logo.png";

  // Master Admin contact details
  const phones = [
    { number: "9663116089", display: "+91 96631 16089" },
    { number: "9353689775", display: "+91 93536 89775" }
  ];

  const email = "ajayhasda623@gmail.com";

  const phoneCards = phones.map((phone) => {
    const digits = phone.number;
    const whatsapp = "91" + digits;
    const message = encodeURIComponent(
      "Hello, my website subscription has expired. Please help me renew."
    );

    return `
      <div class="contact-item">
        <div class="contact-number">${phone.display}</div>
        <div class="button-row">
          <a class="btn call-btn" href="tel:+${whatsapp}">
            ☎ Call Now
          </a>
          <a class="btn whatsapp-btn"
             href="https://wa.me/${whatsapp}?text=${message}"
             target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
        </div>
      </div>
    `;
  }).join("");

  const safeEmail = email;
  const mailLink =
    "mailto:" + safeEmail +
    "?subject=" + encodeURIComponent("Subscription Renewal Request");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="noindex,nofollow">
  <title>Subscription Expired | ${companyName}</title>

  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      min-height: 100vh;
      padding: 25px 15px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: Arial, Helvetica, sans-serif;
      color: #172033;
      background:
        radial-gradient(circle at top left, #dbeafe, transparent 40%),
        linear-gradient(135deg, #f1f5f9, #e8eef8);
    }

    .card {
      width: 100%;
      max-width: 540px;
      overflow: hidden;
      background: #ffffff;
      border-radius: 22px;
      box-shadow: 0 18px 55px rgba(15, 23, 42, 0.13);
      text-align: center;
      border: 1px solid #e5eaf2;
    }

    .top {
      padding: 30px 24px 24px;
      background: linear-gradient(135deg, #ffffff, #f8fafc);
    }

    .logo {
      display: block;
      width: 190px;
      max-width: 80%;
      max-height: 95px;
      object-fit: contain;
      margin: 0 auto 20px;
    }

    .warning {
      width: 66px;
      height: 66px;
      margin: 0 auto 15px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
      background: #fff1f2;
      color: #dc2626;
      font-size: 34px;
    }

    h1 {
      color: #b91c1c;
      font-size: 27px;
      margin-bottom: 12px;
    }

    .intro {
      max-width: 420px;
      margin: auto;
      color: #64748b;
      font-size: 15px;
      line-height: 1.7;
    }

    .status {
      margin: 0 24px;
      padding: 17px;
      border-radius: 13px;
      background: #fff7ed;
      border: 1px solid #fed7aa;
    }

    .status h2 {
      font-size: 17px;
      color: #c2410c;
      margin-bottom: 7px;
    }

    .status p {
      font-size: 14px;
      line-height: 1.6;
      color: #7c2d12;
    }

    .contact {
      padding: 25px 24px 22px;
    }

    .contact h2 {
      font-size: 20px;
      margin-bottom: 7px;
      color: #0f172a;
    }

    .contact-description {
      color: #64748b;
      font-size: 14px;
      line-height: 1.5;
      margin-bottom: 18px;
    }

    .contact-item {
      padding: 15px;
      margin-bottom: 13px;
      border: 1px solid #e2e8f0;
      border-radius: 13px;
      background: #f8fafc;
    }

    .contact-number {
      font-size: 18px;
      font-weight: 700;
      color: #1e293b;
      margin-bottom: 12px;
    }

    .button-row {
      display: flex;
      gap: 10px;
    }

    .btn {
      flex: 1;
      padding: 12px 8px;
      border-radius: 9px;
      text-decoration: none;
      color: #fff;
      font-size: 14px;
      font-weight: 700;
      transition: opacity .2s;
    }

    .btn:hover {
      opacity: .88;
    }

    .call-btn {
      background: #2563eb;
    }

    .whatsapp-btn {
      background: #16a34a;
    }

    .email-box {
      margin-top: 18px;
      padding: 16px;
      border-radius: 13px;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
    }

    .email-box p {
      font-size: 13px;
      color: #475569;
      margin-bottom: 8px;
    }

    .email-address {
      display: block;
      color: #1d4ed8;
      font-weight: 700;
      font-size: 15px;
      overflow-wrap: anywhere;
      text-decoration: none;
      margin-bottom: 12px;
    }

    .email-btn {
      display: inline-block;
      background: #1d4ed8;
      padding: 11px 20px;
      color: white;
      text-decoration: none;
      border-radius: 9px;
      font-size: 14px;
      font-weight: 700;
    }

    footer {
      padding: 17px 12px;
      background: #0f172a;
      color: #cbd5e1;
      font-size: 12px;
      line-height: 1.7;
    }

    footer strong {
      color: #ffffff;
    }

    @media (max-width: 380px) {
      .button-row {
        flex-direction: column;
      }

      h1 {
        font-size: 23px;
      }

      .contact {
        padding-left: 16px;
        padding-right: 16px;
      }
    }
  </style>
</head>

<body>
  <main class="card">
    <section class="top">
      <img class="logo"
           src="${logo}"
           alt="${companyName}"
           onerror="this.style.display='none'">

      <div class="warning">⚠️</div>

      <h1>Subscription Expired</h1>

      <p class="intro">
        Your website subscription has expired.
        Please contact our administrator to renew your subscription
        and continue using the service.
      </p>
    </section>

    <section class="status">
      <h2>Website Temporarily Unavailable</h2>
      <p>
        This website's subscription has expired.
        Please contact the administrator to renew the subscription.
      </p>
    </section>

    <section class="contact">
      <h2>Contact Administrator</h2>
      <p class="contact-description">
        For subscription renewal and assistance, contact our Master Admin.
      </p>

      ${phoneCards}

      <div class="email-box">
        <p>Email for Subscription Renewal</p>
        <a class="email-address" href="${mailLink}">
          ${safeEmail}
        </a>
        <a class="email-btn" href="${mailLink}">
          ✉ Email for Renewal
        </a>
      </div>
    </section>

    <footer>
      <strong>${companyName}</strong><br>
      Subscription Support: ${safeEmail}<br>
      © 2026 ${companyName}. All Rights Reserved.
    </footer>
  </main>
</body>
</html>`;

  return new Response(html, {
    status: 403,
    headers: {
      "Content-Type": "text/html; charset=UTF-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "Pragma": "no-cache"
    }
  });
}


/* =========================================
   VERIFICATION ERROR PAGE
========================================= */

function verificationErrorPage() {
  return new Response(
    `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Website Temporarily Unavailable</title>
</head>
<body style="font-family:Arial;text-align:center;padding:50px;background:#f4f6f5">
<h1>Website Temporarily Unavailable</h1>
<p>We cannot verify the website subscription right now. Please try again shortly.</p>
</body>
</html>`,
    {
      status: 503,
      headers: {
        "Content-Type": "text/html; charset=UTF-8",
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        "Retry-After": "60"
      }
    }
  );
}

/* =========================================
   MAIN MIDDLEWARE
========================================= */

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const path = url.pathname;

  // Admin and login routes remain accessible.
  if (isAdminPath(path) || isAssetOrApi(path)) {
    return context.next();
  }

  const hostname = url.hostname
    .toLowerCase()
    .replace(/^www\./, "");

  const mapping = DOMAIN_MAP[hostname];

  if (!mapping) {
    return context.next();
  }

  // GitHub shared hosting: only handle this customer path.
  if (
    hostname === "ajayhasdapadmob.github.io" &&
    !path.startsWith("/RB-Tech-Solution-Electric-/")
  ) {
    return context.next();
  }

  try {
    const token = await getAccessToken(context.env);

    // Verify public website registration.
    const websiteDocument = await getDocument(
      "publicWebsites/" + encodeURIComponent(mapping.websiteDocId),
      token
    );

    if (!websiteDocument) {
      return verificationErrorPage();
    }

    const websiteFields = getFields(websiteDocument);

    const mappedCustomerId = getString(
      websiteFields,
      "customerId"
    );

    const mappedDomain = getString(
      websiteFields,
      "domain"
    ).toLowerCase().replace(/^www\./, "");

    const websiteActive = getBoolean(
      websiteFields,
      "active"
    );

    const domainVerified = getBoolean(
      websiteFields,
      "domainVerified"
    );

    if (
      mappedCustomerId !== mapping.customerId ||
      (mappedDomain && mappedDomain !== hostname) ||
      !websiteActive ||
      !domainVerified
    ) {
      return blockedPage(mapping.customerId);
    }

    // Verify customer subscription.
    const customerDocument = await getDocument(
      "customers/" + encodeURIComponent(mapping.customerId),
      token
    );

    if (!customerDocument) {
      return blockedPage(mapping.customerId);
    }

    const customerFields = getFields(customerDocument);

    const status = getString(
      customerFields,
      "status"
    ).toLowerCase().trim();

    const expiry = getTimestamp(
      customerFields,
      "subscriptionExpiry"
    );

    if (
      status !== "active" ||
      expiry === null ||
      expiry <= Date.now()
    ) {
      return blockedPage(mapping.customerId);
    }

    // Active subscription: normal website.
    return context.next();

  } catch (error) {
    console.error(
      "Subscription middleware error:",
      error?.message || error
    );

    return verificationErrorPage();
  }
}
