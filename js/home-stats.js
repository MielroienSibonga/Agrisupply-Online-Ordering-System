const homeProducts = AgriCatalog.getAll();
const homeCategories = new Set(homeProducts.map(function (product) {
  return product.category;
}).filter(Boolean));

document.getElementById("homeProductCount").textContent = homeProducts.length;
document.getElementById("homeShopCount").textContent = AgriShops.getAll().length;
document.getElementById("homeCategoryCount").textContent = homeCategories.size;
