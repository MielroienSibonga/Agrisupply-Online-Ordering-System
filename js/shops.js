const shopDirectory = document.getElementById("shopDirectory");
const shopQuery = new URLSearchParams(window.location.search).get("shop");
let shops = AgriShops.getAll();

function makeShopAvatar() {
  const avatar = document.createElement("span");
  avatar.className = "shop-avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = "🏪";
  return avatar;
}

function renderShopList() {
  document.getElementById("shopsTitle").textContent = "Meet local farm shops";
  document.getElementById("shopsSubtitle").textContent =
    "Browse neighborhood suppliers and discover the products they have listed.";
  shopDirectory.className = "shop-directory";
  shopDirectory.replaceChildren();
  document.getElementById("shopToolbar").hidden = false;
  document.getElementById("shopSearchEmpty").hidden = true;

  if (shops.length === 0) {
    shopDirectory.innerHTML = '<p class="shop-empty">No local shops are listed yet.</p>';
    document.getElementById("shopCount").textContent = "0 local shops";
    return;
  }

  shops.forEach(function (shop) {
    const card = document.createElement("article");
    card.className = "shop-card";
    card.dataset.search = [
      shop.name,
      shop.owner,
      shop.location,
      shop.products.map(function (product) { return product.name; }).join(" ")
    ].join(" ").toLowerCase();
    const top = document.createElement("div");
    top.className = "shop-card-top";
    top.appendChild(makeShopAvatar());

    const identity = document.createElement("div");
    const name = document.createElement("h2");
    name.textContent = shop.name;
    const owner = document.createElement("p");
    owner.className = "shop-owner";
    owner.textContent = "Owned by " + shop.owner;
    identity.appendChild(name);
    identity.appendChild(owner);
    top.appendChild(identity);

    const description = document.createElement("p");
    description.className = "shop-description";
    description.textContent = shop.description;
    const meta = document.createElement("div");
    meta.className = "shop-card-meta";
    const location = document.createElement("span");
    location.textContent = shop.location || "Local seller";
    const count = document.createElement("span");
    count.textContent = shop.products.length + (shop.products.length === 1 ? " product" : " products");
    meta.appendChild(location);
    meta.appendChild(count);

    const link = document.createElement("a");
    link.className = "shop-card-link";
    link.href = "./index.html?shop=" + encodeURIComponent(shop.id);
    link.textContent = "View shop";

    card.appendChild(top);
    card.appendChild(description);
    card.appendChild(meta);
    card.appendChild(link);
    shopDirectory.appendChild(card);
  });

  filterShopCards(document.getElementById("shopSearch").value);
}

function renderShopProfile(shop) {
  document.getElementById("shopsTitle").textContent = "Shop local, grow better";
  document.getElementById("shopsSubtitle").textContent =
    "Explore products and shop details from " + shop.name + ".";
  document.getElementById("shopsBack").hidden = false;
  document.getElementById("shopToolbar").hidden = true;
  document.getElementById("shopSearchEmpty").hidden = true;
  shopDirectory.className = "shop-directory shop-profile-view";
  shopDirectory.replaceChildren();

  const profile = document.createElement("article");
  profile.className = "shop-profile";
  const banner = document.createElement("section");
  banner.className = "shop-profile-banner";
  const header = document.createElement("div");
  header.className = "shop-profile-head";
  const identity = document.createElement("div");
  identity.className = "shop-profile-identity";
  identity.appendChild(makeShopAvatar());
  const titleBox = document.createElement("div");
  const title = document.createElement("h2");
  title.textContent = shop.name;
  const owner = document.createElement("p");
  owner.className = "shop-owner";
  owner.textContent = "Owned by " + shop.owner;
  const location = document.createElement("p");
  location.className = "shop-location";
  location.textContent = shop.location || "Serving local growers";
  titleBox.appendChild(title);
  titleBox.appendChild(owner);
  titleBox.appendChild(location);
  identity.appendChild(titleBox);
  header.appendChild(identity);

  const hours = document.createElement("span");
  hours.className = "shop-hours";
  hours.textContent = shop.hours;

  const browse = document.createElement("a");
  browse.className = "shop-products-link";
  browse.href = "../products/index.html?shop=" + encodeURIComponent(shop.id);
  browse.textContent = "Browse all products";
  const contactActions = document.createElement("div");
  contactActions.className = "shop-profile-actions";
  const askShop = document.createElement("a");
  askShop.className = "shop-contact-link";
  askShop.href = "../contact/index.html?shop=" + encodeURIComponent(shop.id);
  askShop.textContent = "Ask this shop";

  const availableCount = shop.products.filter(function (product) {
    return Number(product.stock) > 0;
  }).length;
  const categoryCount = new Set(shop.products.map(function (product) {
    return product.category;
  }).filter(Boolean)).size;
  const stats = document.createElement("dl");
  stats.className = "shop-profile-stats";
  [
    { label: "Products", value: shop.products.length },
    { label: "In stock", value: availableCount },
    { label: "Categories", value: categoryCount }
  ].forEach(function (stat) {
    const entry = document.createElement("div");
    const value = document.createElement("dd");
    value.textContent = stat.value;
    const label = document.createElement("dt");
    label.textContent = stat.label;
    entry.appendChild(value);
    entry.appendChild(label);
    stats.appendChild(entry);
  });

  banner.appendChild(header);
  banner.appendChild(hours);
  banner.appendChild(stats);
  contactActions.appendChild(browse);
  contactActions.appendChild(askShop);
  banner.appendChild(contactActions);

  const description = document.createElement("p");
  description.className = "shop-profile-copy";
  description.textContent = shop.description;
  const productSection = document.createElement("section");
  productSection.className = "shop-catalog";
  productSection.setAttribute("aria-label", "Shop products");
  const productIntro = document.createElement("div");
  productIntro.className = "shop-catalog-heading";
  const productHeading = document.createElement("h3");
  productHeading.className = "shop-product-heading";
  productHeading.textContent = "Shop products";
  const productCount = document.createElement("p");
  productCount.textContent = shop.products.length + (shop.products.length === 1 ?
    " item listed" : " items listed");
  productIntro.appendChild(productHeading);
  productIntro.appendChild(productCount);
  const productList = document.createElement("div");
  productList.className = "shop-product-list";

  if (shop.products.length === 0) {
    const empty = document.createElement("p");
    empty.className = "shop-empty";
    empty.textContent = "This shop has not listed any products yet.";
    productList.appendChild(empty);
  } else {
    shop.products.forEach(function (product) {
      const item = document.createElement("article");
      item.className = "shop-product";
      const icon = document.createElement("span");
      icon.className = "shop-product-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = product.image || "🌱";
      const info = document.createElement("div");
      info.className = "shop-product-info";
      if (product.category) {
        const category = document.createElement("span");
        category.className = "shop-product-category";
        category.textContent = product.category;
        info.appendChild(category);
      }
      const name = document.createElement("strong");
      name.textContent = product.name;
      const price = document.createElement("span");
      price.className = "shop-product-price";
      price.textContent = "₱" + Number(product.price).toFixed(2) + " / " + product.unit;
      const stock = document.createElement("span");
      const available = AgriCatalog.isAvailable(product);
      stock.className = available ? "shop-stock-available" : "shop-stock-unavailable";
      stock.textContent = AgriCatalog.isExpired(product) ? "Expired - unavailable" : available ?
        Number(product.stock) + " in stock" : "Currently unavailable";
      info.appendChild(name);
      info.appendChild(price);
      info.appendChild(stock);
      item.appendChild(icon);
      item.appendChild(info);
      productList.appendChild(item);
    });
  }

  productSection.appendChild(productIntro);
  productSection.appendChild(productList);
  profile.appendChild(banner);
  profile.appendChild(description);
  profile.appendChild(productSection);
  shopDirectory.appendChild(profile);
}

function filterShopCards(query) {
  const wanted = query.trim().toLowerCase();
  const cards = shopDirectory.querySelectorAll(".shop-card");
  let visible = 0;
  cards.forEach(function (card) {
    const matches = card.dataset.search.includes(wanted);
    card.hidden = !matches;
    if (matches) visible++;
  });
  document.getElementById("shopCount").textContent =
    visible + (visible === 1 ? " local shop" : " local shops");
  document.getElementById("shopSearchEmpty").hidden = visible > 0;
}

document.getElementById("shopSearch").addEventListener("input", function (event) {
  filterShopCards(event.target.value);
});

function refreshShopDirectory() {
  shops = AgriShops.getAll();
  const selectedShop = shops.find(function (shop) { return shop.id === shopQuery; });
  if (selectedShop) renderShopProfile(selectedShop);
  else renderShopList();
}

window.addEventListener("storage", function (event) {
  if (event.key === "agrisupply-products" || event.key === "agrisupply-deleted-products") {
    refreshShopDirectory();
  }
});
window.addEventListener("agrisupply:products-updated", refreshShopDirectory);
window.addEventListener("pageshow", function (event) {
  if (event.persisted) refreshShopDirectory();
});

refreshShopDirectory();
