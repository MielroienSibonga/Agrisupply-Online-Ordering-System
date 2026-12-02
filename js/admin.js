if (!AgriAuth.requireAdmin()) {
  // Shop owners use My Shop. Customers go home.
} else {
startAdminDesk();
}

function startAdminDesk() {
  const orders = AgriOrders.getAll();
  const products = AgriCatalog.getAll();
  const users = AgriAuth.getUsers();
  const shops = [];
  const customers = [];
  for (let i = 0; i < users.length; i++) {
    const user = users[i];
    if (AgriAuth.role(user) === "owner") shops.push(user);
    if (AgriAuth.role(user) === "customer") customers.push(user);
  }
  const detailDialog = document.getElementById("detailDialog");
  const exportDialog = document.getElementById("exportDialog");

  function money(amount) {
    return "₱" + Number(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  let pendingCount = 0;
  for (let i = 0; i < orders.length; i++) {
    if (orders[i].status === "Pending") pendingCount++;
  }

  let lowStockCount = 0;
  for (let i = 0; i < products.length; i++) {
    if (AgriCatalog.isExpired(products[i]) ||
        products[i].stock <= AgriCatalog.lowStockThreshold(products[i])) lowStockCount++;
  }

  document.getElementById("overview").innerHTML =
    card(pendingCount, "Orders waiting on shops") +
    card(shops.length, "Shops") +
    card(customers.length, "Customers") +
    card(lowStockCount, "Inventory alerts");

  let shopList = "";
  for (let i = 0; i < shops.length; i++) {
    const shop = shops[i];
    let postedCount = 0;
    let waitingCount = 0;

    for (let j = 0; j < products.length; j++) {
      if (products[j].shop === shop.username) postedCount++;
    }
    for (let j = 0; j < orders.length; j++) {
      const orderShop = orders[j].shop;
      const belongsToShop = orderShop === shop.username ||
        (shop.username === "miel" && orderShop === "greenharvest") ||
        (shop.username === "laurence" && orderShop === "barriofarm");
      if (belongsToShop && orders[j].status === "Pending") waitingCount++;
    }

    shopList += line(
      shop.shopName || shop.fullName,
      shop.username + " · " + postedCount + " products posted · " + waitingCount + " pending"
    );
  }
  document.getElementById("shopList").innerHTML = shopList || empty("No shops yet.");

  let customerList = "";
  for (let i = 0; i < customers.length; i++) {
    const customer = customers[i];
    let orderCount = 0;
    for (let j = 0; j < orders.length; j++) {
      if (orders[j].username === customer.username) orderCount++;
    }
    let orderLabel = " orders";
    if (orderCount === 1) orderLabel = " order";
    customerList += line(customer.fullName, customer.email + " · " + orderCount + orderLabel);
  }
  document.getElementById("customerList").innerHTML = customerList || empty("No customers yet.");

  let stockList = "";
  for (let i = 0; i < products.length; i++) {
    const product = products[i];
    if (AgriCatalog.isExpired(product) ||
        product.stock <= AgriCatalog.lowStockThreshold(product)) {
      let label = AgriCatalog.isExpired(product) ? "Expired" :
        product.stock + " left · alert at " + AgriCatalog.lowStockThreshold(product);
      if (!AgriCatalog.isExpired(product) && product.stock === 0) label = "Out of stock";
      stockList += line(product.name, (product.shopName || "Shop") + " · " + label);
    }
  }
  document.getElementById("stockList").innerHTML = stockList || empty("No inventory alerts.");

  const orderList = document.getElementById("orderList");
  if (orders.length === 0) {
    orderList.innerHTML = empty("No orders yet.");
  } else {
    for (let i = 0; i < orders.length; i++) {
      const order = orders[i];
      const row = document.createElement("div");
      row.className = "desk-line";
      row.innerHTML =
        "<div><strong>" + escapeHtml(order.id) + "</strong><p>" +
        escapeHtml(order.customer || "Customer") + " · " + escapeHtml(order.shopName || "Shop") + " · " +
        escapeHtml(AgriOrders.itemLabel(order)) + " · " + escapeHtml(AgriOrders.statusLabel(order)) +
        "</p></div><button type=\"button\" class=\"btn line\">Review</button>";
      row.querySelector("button").addEventListener("click", function () {
        document.getElementById("detailTitle").textContent = order.id;
        document.getElementById("detailFields").innerHTML = [
          field("Customer", order.customer || "Customer"),
          field("Shop", order.shopName || "Shop"),
          field("Product", AgriOrders.itemLabel(order)),
          field("Total", money(order.total)),
          field("Status", AgriOrders.statusLabel(order)),
          field("Fulfillment", order.type || "Store pickup"),
          field("Requested date", order.fulfillmentAt ?
            AgriOrders.formatFulfillmentAt(order.fulfillmentAt) :
            "Not specified"),
          field("Customer note", order.note || "No note yet.")
        ].join("");
        detailDialog.showModal();
      });
      orderList.appendChild(row);
    }
  }

  document.getElementById("closeDetail").addEventListener("click", function () {
    detailDialog.close();
  });
  detailDialog.addEventListener("click", function (event) {
    if (event.target === detailDialog) detailDialog.close();
  });

  document.getElementById("exportBtn").addEventListener("click", function () {
    exportDialog.showModal();
  });
  document.getElementById("cancelExport").addEventListener("click", function () {
    exportDialog.close();
  });
  exportDialog.addEventListener("click", function (event) {
    if (event.target === exportDialog) exportDialog.close();
  });
  document.getElementById("confirmExport").addEventListener("click", function () {
    let csv = "Order ID,Customer,Shop,Items,Total,Status\n";
    for (let i = 0; i < orders.length; i++) {
      const order = orders[i];
      csv += order.id + ',"' + (order.customer || "") + '","' + (order.shopName || "") + '","' +
        AgriOrders.itemLabel(order) + '",' + order.total + "," + order.status + "\n";
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    link.download = "agrisupply-operations.csv";
    link.click();
    exportDialog.close();
  });

  window.addEventListener("storage", function (event) {
    if (event.key === "agrisupply-orders" ||
        event.key === "agrisupply-products" ||
        event.key === "agrisupply-deleted-products") window.location.reload();
  });

  function card(value, label) {
    return '<div class="stat"><strong>' + value + '</strong><span>' + label + '</span></div>';
  }

  function line(title, detail) {
    return '<div class="desk-line"><div><strong>' + escapeHtml(title) + '</strong><p>' + escapeHtml(detail) + '</p></div></div>';
  }

  function field(label, value) {
    return "<div><dt>" + escapeHtml(label) + "</dt><dd>" + escapeHtml(value) + "</dd></div>";
  }

  function empty(text) {
    return '<p class="no-orders">' + text + "</p>";
  }
}
