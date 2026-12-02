const shopHighlights = {
  miel: {
    description: "A neighborhood farm supply shop offering practical essentials for planting, crop care, and everyday growing.",
    hours: "Monday–Saturday · 8:00 AM–5:00 PM"
  },
  laurence: {
    description: "A local supplier of farm tools and crop-care products for growers in the surrounding communities.",
    hours: "Monday–Saturday · 8:00 AM–5:00 PM"
  }
};

window.AgriShops = {
  getAll: function () {
    const users = AgriAuth.getUsers();
    const products = AgriCatalog.getAll();
    return users.filter(function (user) {
      return AgriAuth.role(user) === "owner";
    }).map(function (owner) {
      const shopProducts = products.filter(function (product) {
        return product.shop === owner.username;
      });
      const highlight = shopHighlights[owner.username] || {};
      return {
        id: owner.username,
        name: owner.shopName || owner.fullName || "Local Farm Shop",
        owner: owner.fullName || owner.username,
        location: [owner.address, owner.city].filter(Boolean).join(", "),
        description: highlight.description ||
          "A local agricultural shop serving growers with useful farm supplies.",
        hours: highlight.hours || "Contact the shop for current opening hours",
        products: shopProducts
      };
    });
  },

  find: function (id) {
    const shops = this.getAll();
    for (let i = 0; i < shops.length; i++) {
      if (shops[i].id === id) return shops[i];
    }
    return null;
  }
};
