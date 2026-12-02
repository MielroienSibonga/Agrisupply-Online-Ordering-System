const catalogKey = "agrisupply-products";
const deletedProductsKey = "agrisupply-deleted-products";

function notifyProductsUpdated() {
  window.dispatchEvent(new Event("agrisupply:products-updated"));
}

const postedProducts = [
  { name: "Hybrid Corn Seeds", category: "Seeds", price: 85, unit: "pack", stock: 120, image: "🌽", code: "1f33d", shop: "miel", shopName: "Miel's Farm Supply" },
  { name: "Pechay Seeds", category: "Seeds", price: 22, unit: "pack", stock: 200, image: "🥬", code: "1f96c", shop: "miel", shopName: "Miel's Farm Supply" },
  { name: "NPK 14-14-14", category: "Fertilizers", price: 62, unit: "kg", stock: 55, image: "🧫", code: "1f9eb", shop: "miel", shopName: "Miel's Farm Supply" },
  { name: "Urea Fertilizer", category: "Fertilizers", price: 15, unit: "kg", stock: 5, image: "🧪", code: "1f9ea", shop: "miel", shopName: "Miel's Farm Supply" },
  { name: "Ammonium Sulfate", category: "Fertilizers", price: 45.5, unit: "kg", stock: 8, image: "🧪", code: "1f9ea", shop: "laurence", shopName: "Laurence's Farm Supply" },
  { name: "Malathion 50EC", category: "Pesticides", price: 120, unit: "bottle", stock: 0, image: "🐛", code: "1f41b", shop: "laurence", shopName: "Laurence's Farm Supply" },
  { name: "Hand Trowel Set", category: "Farm Tools", price: 795, unit: "set", stock: 34, image: "🔧", code: "1f527", shop: "laurence", shopName: "Laurence's Farm Supply" },
  { name: "Garden Sprayer", category: "Farm Tools", price: 450, unit: "unit", stock: 12, image: "🚿", code: "1f6bf", shop: "laurence", shopName: "Laurence's Farm Supply" }
];

function readCatalog() {
  try {
    const products = JSON.parse(localStorage.getItem(catalogKey) || "[]");
    if (Array.isArray(products)) return products;
    return [];
  } catch (error) {
    return [];
  }
}

window.AgriCatalog = {
  getAll: function () {
    const saved = readCatalog();
    let deleted = [];
    try {
      deleted = JSON.parse(localStorage.getItem(deletedProductsKey) || "[]");
    } catch (error) {
      deleted = [];
    }
    const deletedNames = {};
    for (let i = 0; i < deleted.length; i++) deletedNames[deleted[i]] = true;
    const byName = {};
    for (let i = 0; i < saved.length; i++) {
      byName[saved[i].name] = saved[i];
    }

    const products = [];
    for (let i = 0; i < postedProducts.length; i++) {
      const product = postedProducts[i];
      let result = product;
      if (byName[product.name]) {
        result = Object.assign({}, product, byName[product.name], {
          shop: product.shop,
          shopName: product.shopName
        });
      }
      if (!deletedNames[result.name]) products.push(result);
    }

    for (let i = 0; i < saved.length; i++) {
      const product = saved[i];
      if (!postedProducts.some(function (seed) { return seed.name === product.name; }) &&
          !deletedNames[product.name]) {
        products.push(product);
      }
    }

    const serialized = JSON.stringify(products);
    if (localStorage.getItem(catalogKey) !== serialized) {
      localStorage.setItem(catalogKey, serialized);
    }
    return products;
  },

  findByName: function (name, shop) {
    const products = this.getAll();
    for (let i = 0; i < products.length; i++) {
      if (products[i].name === name && (!shop || products[i].shop === shop)) return products[i];
    }
    return null;
  },

  lowStockThreshold: function (product) {
    const threshold = Number(product.lowStockThreshold);
    return Number.isFinite(threshold) && threshold >= 0 ? threshold : 10;
  },

  isExpired: function (product) {
    if (!product.expirationDate) return false;
    const expiration = new Date(product.expirationDate + "T00:00:00");
    if (Number.isNaN(expiration.getTime())) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return expiration < today;
  },

  isAvailable: function (product) {
    return Number(product.stock) > 0 && !this.isExpired(product);
  },

  saveProduct: function (product) {
    const products = this.getAll();
    let found = false;
    for (let i = 0; i < products.length; i++) {
      if (products[i].name === product.name) {
        products[i] = Object.assign({}, products[i], product);
        found = true;
        break;
      }
    }
    if (!found) products.push(product);
    localStorage.setItem(catalogKey, JSON.stringify(products));
    try {
      const deleted = JSON.parse(localStorage.getItem(deletedProductsKey) || "[]");
      localStorage.setItem(deletedProductsKey, JSON.stringify(deleted.filter(function (name) {
        return name !== product.name;
      })));
    } catch (error) {
      localStorage.removeItem(deletedProductsKey);
    }
    notifyProductsUpdated();
    return product;
  },

  deleteProduct: function (name) {
    const products = this.getAll().filter(function (product) {
      return product.name !== name;
    });
    localStorage.setItem(catalogKey, JSON.stringify(products));
    let deleted = [];
    try {
      deleted = JSON.parse(localStorage.getItem(deletedProductsKey) || "[]");
    } catch (error) {
      deleted = [];
    }
    if (!deleted.includes(name)) deleted.push(name);
    localStorage.setItem(deletedProductsKey, JSON.stringify(deleted));
    notifyProductsUpdated();
  },

  reduceStock: function (name, quantity, shop) {
    const product = this.findByName(name, shop);
    const amount = Number(quantity);
    if (!product || !Number.isInteger(amount) || amount <= 0 ||
        !this.isAvailable(product) || Number(product.stock) < amount) return false;
    product.stock = Number(product.stock) - amount;
    this.saveProduct(product);
    return true;
  },

  increaseStock: function (name, quantity, shop) {
    const product = this.findByName(name, shop);
    const amount = Number(quantity);
    if (!product || !Number.isInteger(amount) || amount <= 0) return false;
    product.stock = Number(product.stock) + amount;
    this.saveProduct(product);
    return true;
  }
};
