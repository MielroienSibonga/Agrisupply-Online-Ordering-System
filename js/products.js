// ---------- 1. Product list (pictures are Apple-style glossy emoji images, linked from the web) ----------
let products = AgriCatalog.getAll();

// ---------- 2. Grab elements from the page ----------
const grid = document.getElementById("productGrid");
const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");
const filterButtons = document.querySelectorAll(".chip");
const showingText = document.getElementById("showingText");
const cartCount = document.getElementById("cartCount");
const cartNotification = document.getElementById("cart-notification");
const favoritesToggle = document.getElementById("favoritesToggle");
const favoritesKey = "agrisupply-favorites";

const auth = AgriAuth.getAuth();

const categoryFromUrl = new URLSearchParams(window.location.search).get("category");
const validCategories = Array.from(filterButtons).map(function (button) {
  return button.dataset.category;
});
let selectedCategory = validCategories.includes(categoryFromUrl) ? categoryFromUrl : "All";
const shopFromUrl = new URLSearchParams(window.location.search).get("shop");
let showingFavorites = false;
let cartTotal = 0;
if (auth.signedIn) cartTotal = AgriCart.count();
let notificationTimer;
let detailProduct = null;

function getFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(favoritesKey) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    return [];
  }
}

function isFavorite(name) {
  return getFavorites().includes(name);
}

function toggleFavorite(name) {
  const favorites = getFavorites();
  const index = favorites.indexOf(name);
  if (index >= 0) favorites.splice(index, 1);
  else favorites.push(name);
  localStorage.setItem(favoritesKey, JSON.stringify(favorites));
  showProducts();
  if (detailProduct && detailProduct.name === name) updateDetailFavoriteButton();
  return index < 0;
}

function updateDetailFavoriteButton() {
  const button = document.getElementById("detailFavorite");
  if (!button || !detailProduct) return;
  const saved = isFavorite(detailProduct.name);
  button.textContent = saved ? "♥ Saved" : "♡ Save product";
  button.setAttribute("aria-pressed", String(saved));
}

if (cartCount) {
  cartCount.textContent = cartTotal;
  if (cartTotal > 0) {
    cartCount.style.display = "flex";
  } else {
    cartCount.style.display = "none";
  }
}

function showNotice(text) {
  if (window.AgriToast) {
    const needsLogin = text.toLowerCase().includes("log in");
    if (needsLogin) {
      AgriToast.warning("Sign in required", text);
    } else if (text.toLowerCase().includes("only customers")) {
      AgriToast.error("Customer account required", text);
    } else {
      AgriToast.success("Added to cart", text);
    }
  }
}

function openProductDetail(product) {
  detailProduct = product;
  const dialog = document.getElementById("productDialog");
  if (!dialog) return;
  document.getElementById("detailVisual").innerHTML = makeImage(product);
  document.getElementById("detailCategory").textContent = product.category;
  document.getElementById("detailName").textContent = product.name;
  document.getElementById("detailShop").textContent = product.shopName || "Shop";
  document.getElementById("detailShop").href =
    "../shops/index.html?shop=" + encodeURIComponent(product.shop);
  document.getElementById("detailPrice").textContent = formatPrice(product.price) + " / " + product.unit;
  document.getElementById("detailDescription").textContent =
    product.description || "The seller has not provided a product description.";
  document.getElementById("detailStock").textContent =
    AgriCatalog.isExpired(product) ? "Expired - unavailable" :
      product.stock > 0 ? "Available: " + product.stock + " " + product.unit : "Currently unavailable";
  document.getElementById("detailUnit").textContent = "Sold per " + product.unit;
  renderProductFacts(product);
  const quantity = document.getElementById("detailQuantity");
  quantity.max = product.stock;
  quantity.value = 1;
  updateDetailQuantityButtons();
  document.getElementById("detailAdd").disabled = !AgriCatalog.isAvailable(product);
  updateDetailFavoriteButton();
  dialog.showModal();
}

function renderProductFacts(product) {
  const facts = document.getElementById("detailFacts");
  facts.replaceChildren();
  [
    { label: "Active ingredients / formulation", value: product.activeIngredients },
    { label: "Dosage and usage", value: product.usageGuide },
    { label: "Expiration date", value: product.expirationDate ?
      new Date(product.expirationDate + "T00:00:00").toLocaleDateString("en-PH") : "" }
  ].forEach(function (fact) {
    const row = document.createElement("div");
    const label = document.createElement("dt");
    const value = document.createElement("dd");
    label.textContent = fact.label;
    value.textContent = fact.value || "Not provided by seller.";
    if (fact.label === "Expiration date" && AgriCatalog.isExpired(product)) {
      value.className = "product-expired";
      value.textContent += " Expired; not available for reservation.";
    }
    row.appendChild(label);
    row.appendChild(value);
    facts.appendChild(row);
  });
}

function getDetailQuantity() {
  if (!detailProduct) return 1;
  const maximum = Math.max(1, Number(detailProduct.stock));
  const entered = Number.parseInt(document.getElementById("detailQuantity").value, 10);
  if (!Number.isFinite(entered)) return 1;
  return Math.max(1, Math.min(maximum, entered));
}

function setDetailQuantity(quantity) {
  if (!detailProduct) return;
  const maximum = Math.max(1, Number(detailProduct.stock));
  const next = Math.max(1, Math.min(maximum, Number(quantity) || 1));
  document.getElementById("detailQuantity").value = String(next);
  updateDetailQuantityButtons();
}

function updateDetailQuantityButtons() {
  if (!detailProduct) return;
  const quantity = getDetailQuantity();
  const maximum = Number(detailProduct.stock);
  document.getElementById("detailMinus").disabled = quantity <= 1;
  document.getElementById("detailPlus").disabled = quantity >= maximum;
}

function addToCart(product, quantity) {
  const current = AgriAuth.getAuth();
  if (!current.signedIn) {
    showNotice("Please log in as a customer before adding an item.");
    return false;
  }
  if (AgriAuth.role(current) !== "customer") {
    showNotice("Only customers can use the shopping cart.");
    return false;
  }
  const currentProduct = AgriCatalog.findByName(product.name, product.shop || undefined);
  if (!currentProduct || !AgriCatalog.isAvailable(currentProduct) ||
      Number(currentProduct.stock) < Number(quantity)) {
    if (window.AgriToast) {
      AgriToast.error("Stock changed", "This item is no longer available in the requested quantity. Please refresh the catalog.");
    }
    products = AgriCatalog.getAll();
    showProducts();
    return false;
  }
  const result = AgriCart.add(currentProduct, quantity);
  if (!result.ok) {
    const message = result.reason === "stock" ?
      "Only " + result.available + " more unit(s) are available." :
      result.reason === "quantity" ? "Choose a whole-number quantity greater than zero." :
        "This item is no longer available.";
    if (window.AgriToast) AgriToast.error("Unable to add item", message);
    return false;
  }
  cartTotal = AgriCart.count();
  if (cartCount) {
    cartCount.textContent = cartTotal;
    cartCount.style.display = "flex";
  }
  document.querySelectorAll("#cartCount").forEach(function (badge) {
    badge.textContent = cartTotal;
    badge.style.display = "flex";
  });
  showNotice(product.name + " was added to your cart.");
  return true;
}

// ---------- 3. Helpers ----------
// Render product icons locally so catalog browsing does not require remote images.
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, function (character) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#39;"
    }[character];
  });
}

function makeImage(p) {
  return '<span class="product-emoji" role="img" aria-label="' + escapeHTML(p.name) + '">' +
    escapeHTML(p.image || "🌱") + '</span>';
}

function formatPrice(number) {
  return "₱" + number.toFixed(2);
}

function getStockStatus(stock, product) {
  if (AgriCatalog.isExpired(product)) return { text: "Expired", css: "out" };
  if (stock === 0) return { text: "Out of Stock", css: "out" };
  if (stock <= AgriCatalog.lowStockThreshold(product)) return { text: "Low Stock", css: "low" };
  return { text: "In Stock", css: "in" };
}

// ---------- 4. Show the products ----------
function showProducts() {
  const searchText = searchInput.value.toLowerCase();

  // Filter by category and search
  const list = [];
  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    const matchCategory = selectedCategory === "All" || p.category === selectedCategory;
    const matchSearch = [
      p.name, p.category, p.shopName, p.description, p.activeIngredients, p.usageGuide
    ].join(" ").toLowerCase().includes(searchText);
    const matchFavorite = !showingFavorites || isFavorite(p.name);
    const matchShop = !shopFromUrl || p.shop === shopFromUrl;
    if (matchCategory && matchSearch && matchFavorite && matchShop) list.push(p);
  }

  // Sort
  const sortValue = sortSelect.value;
  if (sortValue === "low") {
    list.sort(function (first, second) {
      return first.price - second.price;
    });
  }
  if (sortValue === "high") {
    list.sort(function (first, second) {
      return second.price - first.price;
    });
  }
  if (sortValue === "name") {
    list.sort(function (first, second) {
      return first.name.localeCompare(second.name);
    });
  }

  // Build the cards
  grid.innerHTML = "";

  if (list.length === 0) {
    grid.innerHTML = '<p class="no-results">No products found. Try a different search.</p>';
  }

  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    const status = getStockStatus(p.stock, p);
    let button = '<button class="order-btn" type="button">Add to Cart</button>';
    if (!AgriCatalog.isAvailable(p)) {
      button = '<button class="order-btn" disabled>Unavailable</button>';
    }

    const card = document.createElement("article");
    card.className = "card";
    card.tabIndex = 0;
    card.innerHTML =
      '<div class="card-image">' + makeImage(p) + '</div>' +
      '<div class="card-body">' +
        '<span class="category">' + p.category + '</span>' +
        '<h3>' + p.name + '</h3>' +
        '<a class="shop-link" href="../shops/index.html?shop=' + encodeURIComponent(p.shop) + '"></a>' +
        '<p class="price">' + formatPrice(p.price) + ' per ' + p.unit + '</p>' +
        '<div class="stock-row">' +
          '<span class="badge ' + status.css + '">' + status.text + '</span>' +
          '<span>Stock: ' + p.stock + ' ' + escapeHTML(p.unit) + '</span>' +
        '</div>' +
        button +
      '</div>';

    const shopLink = card.querySelector(".shop-link");
    shopLink.textContent = p.shopName || "Shop";
    const favoriteButton = document.createElement("button");
    favoriteButton.type = "button";
    favoriteButton.className = "favorite-button";
    favoriteButton.setAttribute("aria-label", isFavorite(p.name) ? "Remove from saved products" : "Save product");
    favoriteButton.setAttribute("aria-pressed", String(isFavorite(p.name)));
    favoriteButton.textContent = isFavorite(p.name) ? "♥" : "♡";
    favoriteButton.addEventListener("click", function (event) {
      event.stopPropagation();
      const saved = toggleFavorite(p.name);
      if (window.AgriToast) {
        AgriToast.success(saved ? "Product saved" : "Removed from saved", saved ?
          p.name + " was added to your saved products." : p.name + " was removed from your saved products.");
      }
    });
    card.appendChild(favoriteButton);

    card.querySelector(".card-image").style.cursor = "pointer";
    card.querySelector(".card-image").addEventListener("click", function () {
      openProductDetail(p);
    });
    card.querySelector("h3").style.cursor = "pointer";
    card.querySelector("h3").addEventListener("click", function () {
      openProductDetail(p);
    });
    card.addEventListener("keydown", function (event) {
      if (event.target === card && event.key === "Enter") openProductDetail(p);
    });

    // Add to cart click
    const orderBtn = card.querySelector(".order-btn");
    if (AgriCatalog.isAvailable(p)) {
      orderBtn.addEventListener("click", function () {
        addToCart(p, 1);
      });
    }

    grid.appendChild(card);
  }

  showingText.textContent = showingFavorites ?
    "Showing " + list.length + " saved of " + products.length + " products" :
    "Showing " + list.length + " of " + products.length + " products";
}

function refreshProductCatalog() {
  products = AgriCatalog.getAll();
  showProducts();
  if (!detailProduct) return;
  const updated = AgriCatalog.findByName(detailProduct.name, detailProduct.shop || undefined);
  if (!updated) {
    productDialog.close();
    detailProduct = null;
    return;
  }
  detailProduct = updated;
  document.getElementById("detailStock").textContent =
    AgriCatalog.isExpired(updated) ? "Expired - unavailable" :
      updated.stock > 0 ? "Available: " + updated.stock + " " + updated.unit : "Currently unavailable";
  document.getElementById("detailAdd").disabled = !AgriCatalog.isAvailable(updated);
  const quantity = document.getElementById("detailQuantity");
  quantity.max = String(updated.stock);
  if (Number(quantity.value) > Number(updated.stock)) {
    quantity.value = String(Math.max(1, Number(updated.stock)));
  }
  updateDetailQuantityButtons();
}

window.addEventListener("storage", function (event) {
  if (event.key === "agrisupply-products" || event.key === "agrisupply-deleted-products") {
    refreshProductCatalog();
  }
});
window.addEventListener("agrisupply:products-updated", refreshProductCatalog);
window.addEventListener("pageshow", function (event) {
  if (event.persisted) refreshProductCatalog();
});

// ---------- 5. Events ----------
searchInput.addEventListener("input", showProducts);
sortSelect.addEventListener("change", showProducts);

for (let i = 0; i < filterButtons.length; i++) {
  const btn = filterButtons[i];
  btn.addEventListener("click", function () {
    showingFavorites = false;
    favoritesToggle.classList.remove("active");
    favoritesToggle.setAttribute("aria-pressed", "false");
    for (let buttonIndex = 0; buttonIndex < filterButtons.length; buttonIndex++) {
      filterButtons[buttonIndex].classList.remove("active");
    }
    btn.classList.add("active");
    selectedCategory = btn.dataset.category;
    showProducts();
  });
}

favoritesToggle.addEventListener("click", function () {
  showingFavorites = !showingFavorites;
  favoritesToggle.classList.toggle("active", showingFavorites);
  favoritesToggle.setAttribute("aria-pressed", String(showingFavorites));
  showProducts();
});

const productDialog = document.getElementById("productDialog");
const detailQuantity = document.getElementById("detailQuantity");

document.getElementById("closeProductDialog").addEventListener("click", function () {
  productDialog.close();
});

productDialog.addEventListener("click", function (event) {
  if (event.target === productDialog) productDialog.close();
});

document.getElementById("detailMinus").addEventListener("click", function () {
  setDetailQuantity(getDetailQuantity() - 1);
});

document.getElementById("detailPlus").addEventListener("click", function () {
  setDetailQuantity(getDetailQuantity() + 1);
});

detailQuantity.addEventListener("input", function () {
  updateDetailQuantityButtons();
});

detailQuantity.addEventListener("change", function () {
  setDetailQuantity(detailQuantity.value);
});

document.getElementById("detailAdd").addEventListener("click", function () {
  if (!detailProduct) return;
  if (addToCart(detailProduct, getDetailQuantity())) {
    productDialog.close();
  }
});

document.getElementById("detailFavorite").addEventListener("click", function () {
  if (!detailProduct) return;
  const saved = toggleFavorite(detailProduct.name);
  if (window.AgriToast) {
    AgriToast.success(saved ? "Product saved" : "Removed from saved", saved ?
      detailProduct.name + " was added to your saved products." :
      detailProduct.name + " was removed from your saved products.");
  }
});

for (let i = 0; i < filterButtons.length; i++) {
  if (filterButtons[i].dataset.category === selectedCategory) {
    filterButtons[i].classList.add("active");
  } else {
    filterButtons[i].classList.remove("active");
  }
}

// ---------- 6. Start ----------
showProducts();
