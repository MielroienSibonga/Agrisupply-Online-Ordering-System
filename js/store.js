if (!AgriAuth.requireOwner()) {
  // Admins go to the admin desk. Everyone else goes home or to log in.
} else {
startStorePage();
}

function startStorePage() {
  const flow = ["Pending", "Approved", "Ready for Pickup", "Delivered"];
  const auth = AgriAuth.getAuth();
  let orders = getShopOrders();
  const rowsBox = document.getElementById("orderRows");
  const searchInput = document.getElementById("searchInput");
  const listTitle = document.getElementById("listTitle");
  const stats = document.querySelectorAll(".stat");
  const updateDialog = document.getElementById("updateDialog");
  const updateNotice = document.getElementById("updateNotice");
  const orderChatDialog = document.getElementById("orderChatDialog");
  const orderChatMessages = document.getElementById("orderChatMessages");
  let selected = "Pending";
  let pendingUpdate = null;
  let activeOrderChatId = "";

  function formatMoney(amount) {
    return "₱" + Number(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function refreshShopDashboard() {
    const delivered = [];
    let revenue = 0;
    for (let i = 0; i < orders.length; i++) {
      if (orders[i].status === "Delivered") {
        delivered.push(orders[i]);
        revenue += Number(orders[i].total);
      }
    }
    document.getElementById("shopRevenue").textContent = formatMoney(revenue);
    document.getElementById("shopSalesLabel").textContent =
      delivered.length + (delivered.length === 1 ? " completed sale" : " completed sales");

    const products = shopProducts();
    const stockAlerts = products.filter(function (product) {
      return AgriCatalog.isExpired(product) ||
        Number(product.stock) <= AgriCatalog.lowStockThreshold(product);
    }).length;
    document.getElementById("shopProductCount").textContent = products.length;
    document.getElementById("shopLowStockCount").textContent = stockAlerts;
    const alertList = document.getElementById("inventoryAlertList");
    const alertProducts = products.filter(function (product) {
      return AgriCatalog.isExpired(product) ||
        Number(product.stock) <= AgriCatalog.lowStockThreshold(product);
    });
    alertList.replaceChildren();
    document.getElementById("inventoryAlertSummary").textContent =
      alertProducts.length ? alertProducts.length + " item(s) need attention" : "No stock warnings.";
    alertProducts.forEach(function (product) {
      const item = document.createElement("li");
      item.textContent = product.name + " — " + (AgriCatalog.isExpired(product) ?
        "expired; remove from sale" :
        product.stock + " remaining (alert at " + AgriCatalog.lowStockThreshold(product) + ")");
      alertList.appendChild(item);
    });

    const chart = document.getElementById("shopChart");
    const recent = orders.slice().reverse().slice(0, 7).reverse();
    chart.innerHTML = "";
    if (recent.length === 0) {
      chart.innerHTML = '<p class="chart-empty">No order activity yet</p>';
      refreshSalesLedger();
      return;
    }
    const highest = Math.max.apply(null, recent.map(function (order) { return Number(order.total) || 1; }));
    for (let i = 0; i < recent.length; i++) {
      const order = recent[i];
      const bar = document.createElement("div");
      bar.className = "chart-bar";
      bar.title = order.id + ": " + formatMoney(order.total);
      const fill = document.createElement("span");
      fill.style.height = Math.max(12, (Number(order.total) / highest) * 76) + "%";
      const label = document.createElement("small");
      label.textContent = order.date || String(i + 1);
      bar.appendChild(fill);
      bar.appendChild(label);
      chart.appendChild(bar);
    }
    refreshSalesLedger();
  }

  function orderTime(order) {
    const timestamp = Date.parse(order.createdAt || order.date || "");
    return Number.isFinite(timestamp) ? timestamp : null;
  }

  function formatDate(timestamp) {
    return new Date(timestamp).toLocaleDateString("en-PH", { dateStyle: "medium" });
  }

  function refreshSalesLedger() {
    const now = Date.now();
    const period = document.getElementById("ledgerPeriod").value;
    const days = period === "daily" ? 1 : period === "weekly" ? 7 : 90;
    const start = period === "daily" ?
      new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime() :
      now - days * 24 * 60 * 60 * 1000;
    const completed = orders.filter(function (order) {
      const timestamp = orderTime(order);
      return order.status === "Delivered" && timestamp !== null && timestamp >= start && timestamp <= now;
    }).sort(function (first, second) {
      return orderTime(second) - orderTime(first);
    });
    const total = completed.reduce(function (sum, order) {
      return sum + (Number(order.total) || 0);
    }, 0);
    document.getElementById("ledgerRevenue").textContent = formatMoney(total);
    document.getElementById("ledgerOrderCount").textContent = completed.length;

    const seasonalStart = now - 90 * 24 * 60 * 60 * 1000;
    const seasonalSales = orders.filter(function (order) {
      const timestamp = orderTime(order);
      return order.status === "Delivered" && timestamp !== null && timestamp >= seasonalStart && timestamp <= now;
    });
    const seasonalTotal = seasonalSales.reduce(function (sum, order) {
      return sum + (Number(order.total) || 0);
    }, 0);
    document.getElementById("ledgerForecast").textContent = seasonalSales.length ?
      formatMoney(seasonalTotal / 90 * 30) : "Not enough data";
    document.getElementById("ledgerForecastNote").textContent = seasonalSales.length ?
      "Simple estimate based on delivered sales over the past 90 days; it is not market or planting-season data." :
      "A forecast will appear after completed sales are recorded in this browser.";

    const rows = document.getElementById("salesLedgerRows");
    rows.replaceChildren();
    const recent = completed.slice(0, 10);
    if (recent.length === 0) {
      const empty = document.createElement("p");
      empty.className = "ledger-empty";
      empty.textContent = "No delivered sales in this period.";
      rows.appendChild(empty);
      return;
    }
    recent.forEach(function (order) {
      const row = document.createElement("div");
      row.className = "ledger-row";
      row.setAttribute("role", "row");
      [formatDate(orderTime(order)), order.id, AgriOrders.itemLabel(order), formatMoney(order.total)]
        .forEach(function (value) {
          const cell = document.createElement("span");
          cell.textContent = value;
          cell.setAttribute("role", "cell");
          row.appendChild(cell);
        });
      rows.appendChild(row);
    });
  }

  function renderShopInquiries() {
    const list = document.getElementById("shopInquiryList");
    const inquiries = AgriInquiries.forShop(auth.username);
    list.replaceChildren();
    if (inquiries.length === 0) {
      const empty = document.createElement("p");
      empty.className = "ledger-empty";
      empty.textContent = "No inquiries for your shop yet.";
      list.appendChild(empty);
      return;
    }
    inquiries.forEach(function (inquiry) {
      const card = document.createElement("article");
      card.className = "shop-inquiry";
      const top = document.createElement("div");
      top.className = "inquiry-card-top";
      const heading = document.createElement("strong");
      heading.textContent = inquiry.subject + " · " + inquiry.name;
      const status = document.createElement("span");
      status.className = "inquiry-status" + (inquiry.status === "Handled" ? " handled" : "");
      status.textContent = inquiry.status;
      top.appendChild(heading);
      top.appendChild(status);
      const contact = document.createElement("p");
      contact.className = "inquiry-contact";
      contact.textContent = [inquiry.email, inquiry.phone].filter(Boolean).join(" · ");
      const thread = document.createElement("div");
      thread.className = "conversation-thread";
      const footer = document.createElement("div");
      footer.className = "inquiry-card-footer";
      const date = document.createElement("time");
      date.dateTime = inquiry.createdAt;
      date.textContent = new Date(inquiry.createdAt).toLocaleString("en-PH", {
        dateStyle: "medium",
        timeStyle: "short"
      });
      footer.appendChild(date);
      if (inquiry.status !== "Handled") {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "inquiry-handle";
        button.dataset.inquiryId = inquiry.id;
        button.textContent = "Mark handled";
        footer.appendChild(button);
      }
      card.appendChild(top);
      card.appendChild(contact);
      card.appendChild(thread);
      card.appendChild(footer);
      list.appendChild(card);
      AgriChatUI.render(
        thread,
        function () { return AgriInquiries.messages(inquiry.id); },
        function (text) {
          return AgriInquiries.reply(inquiry.id, "owner", auth.username,
            auth.fullName || auth.username, text);
        },
        "owner"
      );
    });
  }

  function renderOrderConversation(orderId) {
    const order = orders.find(function (item) { return item.id === orderId; });
    if (!order) return;
    document.getElementById("orderChatTitle").textContent = "Order " + order.id;
    document.getElementById("orderChatSummary").textContent =
      (order.customer || "Customer") + " · " + AgriOrders.statusLabel(order) +
      " · " + AgriOrders.itemLabel(order);
    AgriChatUI.render(
      orderChatMessages,
      function () { return AgriOrders.conversation(order.id); },
      function (text) {
        return AgriOrders.addMessage(order.id, auth.username, "owner",
          auth.fullName || auth.username, text);
      },
      "owner"
    );
  }

  function openOrderConversation(order) {
    activeOrderChatId = order.id;
    renderOrderConversation(order.id);
    orderChatDialog.showModal();
  }

  function shopProducts() {
    const products = AgriCatalog.getAll();
    const own = [];
    for (let i = 0; i < products.length; i++) {
      if (products[i].shop === auth.username) own.push(products[i]);
    }
    return own;
  }

  function openProductEditor(product) {
    const isEdit = Boolean(product);
    document.getElementById("productEditorTitle").textContent = isEdit ? "Edit Product" : "Add Product";
    document.getElementById("editorOriginalName").value = isEdit ? product.name : "";
    document.getElementById("editorName").value = isEdit ? product.name : "";
    document.getElementById("editorCategory").value = isEdit ? product.category : "Seeds";
    document.getElementById("editorPrice").value = isEdit ? product.price : "";
    document.getElementById("editorUnit").value = isEdit ? product.unit : "";
    document.getElementById("editorStock").value = isEdit ? product.stock : "";
    document.getElementById("editorThreshold").value = isEdit ?
      AgriCatalog.lowStockThreshold(product) : 10;
    document.getElementById("editorExpiration").value = isEdit ? (product.expirationDate || "") : "";
    document.getElementById("editorDescription").value = isEdit ? (product.description || "") : "";
    document.getElementById("editorIngredients").value = isEdit ? (product.activeIngredients || "") : "";
    document.getElementById("editorUsage").value = isEdit ? (product.usageGuide || "") : "";
    document.getElementById("editorIcon").value = isEdit ? (product.image || "🌱") : "🌱";
    document.getElementById("productEditorDialog").showModal();
  }

  function renderStoreProducts() {
    const list = document.getElementById("storeProductList");
    const own = shopProducts();
    list.innerHTML = "";
    if (own.length === 0) {
      list.innerHTML = '<p class="no-orders">No products posted yet.</p>';
      return;
    }
    for (let i = 0; i < own.length; i++) {
      const product = own[i];
      const row = document.createElement("div");
      row.className = "store-product-row";
      row.innerHTML =
        '<span class="manager-icon"></span>' +
        '<div class="manager-info"><strong></strong><span></span></div>' +
        '<div class="manager-stock"><strong></strong><span></span></div>' +
        '<button type="button" class="pro-cancel manager-edit">Edit</button>' +
        '<button type="button" class="manager-delete" aria-label="Delete product">×</button>';
      row.querySelector(".manager-icon").textContent = product.image || "🌱";
      row.querySelector(".manager-info strong").textContent = product.name;
      row.querySelector(".manager-info span").textContent = product.category + " · " + formatMoney(product.price) + " / " + product.unit;
      row.querySelector(".manager-stock strong").textContent = product.stock;
      row.querySelector(".manager-stock span").textContent = AgriCatalog.isExpired(product) ?
        "Expired" : product.stock <= AgriCatalog.lowStockThreshold(product) ? "Low stock" : "In stock";
      row.querySelector(".manager-edit").addEventListener("click", function () {
        openProductEditor(product);
      });
      row.querySelector(".manager-delete").addEventListener("click", function () {
        AgriConfirm.ask("Delete this product?", product.name + " will be removed from the catalog.", "Delete Product").then(function (confirmed) {
          if (!confirmed) return;
          AgriCatalog.deleteProduct(product.name);
          if (window.AgriToast) AgriToast.success("Product removed", product.name + " has been removed from your shop.");
          renderStoreProducts();
        });
      });
      list.appendChild(row);
    }
  }

  function badgeClass(status) {
    if (status === "Ready for Pickup") return "ready";
    return status.toLowerCase();
  }

  function nextStatus(status) {
    const index = flow.indexOf(status);
    if (index < 0) return "";
    return flow[index + 1] || "";
  }

  function actionLabel(next) {
    if (next === "Approved") return "Approve";
    if (next === "Ready for Pickup") return "Mark ready";
    if (next === "Delivered") return "Complete";
    return "Update";
  }

  function reloadOrders() {
    orders = getShopOrders();
  }

  function getShopOrders() {
    const allOrders = AgriOrders.getAll();
    const shopOrders = [];
    for (let i = 0; i < allOrders.length; i++) {
      const orderShop = allOrders[i].shop;
      const isCurrentShop = orderShop === auth.username;
      const isLegacyMielShop = auth.username === "miel" && orderShop === "greenharvest";
      const isLegacyLaurenceShop = auth.username === "laurence" && orderShop === "barriofarm";
      if (isCurrentShop || isLegacyMielShop || isLegacyLaurenceShop) {
        shopOrders.push(allOrders[i]);
      }
    }
    return shopOrders;
  }

  function refreshStats() {
    for (let i = 0; i < stats.length; i++) {
      const card = stats[i];
      let count = 0;
      for (let j = 0; j < orders.length; j++) {
        if (card.dataset.status === "All" || orders[j].status === card.dataset.status) count++;
      }
      card.querySelector("strong").textContent = count;
    }
  }

  function openUpdate(order, label, next) {
    pendingUpdate = { id: order.id, next: next, customer: order.customer || "Customer" };
    document.getElementById("updateTitle").textContent = actionLabel(next) + " this order?";
    document.getElementById("updateLead").textContent = "Review the order, then confirm. The customer’s tracking page updates only after you confirm.";
    document.getElementById("updateFrom").textContent = AgriOrders.statusLabel(order);
    document.getElementById("updateTo").textContent =
      AgriOrders.statusLabel({ status: next, type: order.type });
    document.getElementById("updateOrderId").textContent = order.id;
    document.getElementById("updateCustomer").textContent = order.customer || "Customer";
    document.getElementById("updateItems").textContent = label;
    document.getElementById("updateShop").textContent = order.shopName || auth.fullName || "Your shop";
    document.getElementById("updateType").textContent = order.type || "Store pickup";
    document.getElementById("updateScheduled").textContent =
      AgriOrders.formatFulfillmentAt(order.fulfillmentAt) || "Not specified";
    document.getElementById("updateTotal").textContent = formatMoney(order.total);
    document.getElementById("updateCustomerNote").textContent =
      AgriOrders.statusNote({ status: next, type: order.type });
    document.getElementById("confirmUpdate").textContent = "Confirm " + actionLabel(next).toLowerCase();
    updateDialog.showModal();
  }

  function showOrders() {
    const text = searchInput.value.toLowerCase();
    const list = [];
    for (let i = 0; i < orders.length; i++) {
      const order = orders[i];
      const label = AgriOrders.itemLabel(order);
      const matchesStatus = selected === "All" || order.status === selected;
      const matchesSearch = (order.id + (order.customer || "") + label).toLowerCase().includes(text);
      if (matchesStatus && matchesSearch) list.push(order);
    }

    rowsBox.innerHTML = "";
    if (list.length === 0) {
      const empty = document.createElement("div");
      empty.className = "store-empty-state";
      const icon = document.createElement("span");
      icon.className = "store-empty-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = text ? "⌕" : "📋";
      const title = document.createElement("strong");
      title.textContent = text ? "No matching orders" :
        selected === "All" ? "No orders yet" : "No " + selected.toLowerCase() + " orders";
      const description = document.createElement("p");
      description.textContent = text ?
        "Try another order number, customer name, or product." :
        "New customer orders will appear here when they are placed.";
      empty.appendChild(icon);
      empty.appendChild(title);
      empty.appendChild(description);
      rowsBox.appendChild(empty);
      return;
    }

    for (let i = 0; i < list.length; i++) {
      const order = list[i];
      const next = nextStatus(order.status);
      const label = AgriOrders.itemLabel(order);
      let action = '<span class="done-label">Finished</span>';
      if (next) {
        action = '<button class="btn fill update" type="button">' + actionLabel(next) + '</button>';
      }
      const row = document.createElement("div");
      row.className = "row";
      row.innerHTML =
        '<span class="row-id">' + order.id + '</span>' +
        '<span class="row-customer">' + (order.customer || "Customer") + '</span>' +
        '<div class="items-box"><p class="row-items"></p><p class="total-m">Total: ' + formatMoney(order.total) + '</p></div>' +
        '<span class="row-total">' + formatMoney(order.total) + '</span>' +
        '<span class="row-status"><span class="badge ' + badgeClass(order.status) + '">' +
          AgriOrders.statusLabel(order) + '</span></span>' +
        '<div class="row-actions">' +
          '<button class="btn line order-chat-open" type="button">Chat</button>' +
          action +
        '</div>';
      row.querySelector(".row-items").textContent = label;
      const scheduled = document.createElement("small");
      scheduled.className = "row-schedule";
      scheduled.textContent = order.fulfillmentAt ?
        "Requested: " + AgriOrders.formatFulfillmentAt(order.fulfillmentAt) :
        "No date requested";
      row.querySelector(".items-box").appendChild(scheduled);
      const button = row.querySelector(".update");
      row.querySelector(".order-chat-open").addEventListener("click", function () {
        openOrderConversation(order);
      });
      if (button) {
        button.addEventListener("click", function () {
          openUpdate(order, label, next);
        });
      }
      rowsBox.appendChild(row);
    }
  }

  for (let i = 0; i < stats.length; i++) {
    const card = stats[i];
    card.addEventListener("click", function () {
      for (let j = 0; j < stats.length; j++) {
        stats[j].classList.remove("active");
      }
      card.classList.add("active");
      selected = card.dataset.status;
      let title = selected;
      if (selected === "Delivered") title = "Completed";
      listTitle.textContent = selected === "All" ? "All Orders" : title + " Orders";
      showOrders();
    });
  }

  searchInput.addEventListener("input", showOrders);
  document.getElementById("ledgerPeriod").addEventListener("change", refreshSalesLedger);
  document.getElementById("shopInquiryList").addEventListener("click", function (event) {
    const button = event.target.closest(".inquiry-handle");
    if (!button) return;
    AgriInquiries.markHandled(button.dataset.inquiryId, auth.username);
    renderShopInquiries();
  });
  document.getElementById("shopInquiryList").addEventListener("agrichat:sent", renderShopInquiries);
  orderChatMessages.addEventListener("agrichat:sent", function () {
    reloadOrders();
    refreshStats();
    refreshShopDashboard();
    showOrders();
    renderOrderConversation(activeOrderChatId);
  });
  document.getElementById("closeOrderChat").addEventListener("click", function () {
    orderChatDialog.close();
  });
  orderChatDialog.addEventListener("click", function (event) {
    if (event.target === orderChatDialog) orderChatDialog.close();
  });

  const productManagerDialog = document.getElementById("productManagerDialog");
  const productEditorDialog = document.getElementById("productEditorDialog");
  document.getElementById("manageProductsBtn").addEventListener("click", function () {
    renderStoreProducts();
    productManagerDialog.showModal();
  });
  document.getElementById("inventoryManageLink").addEventListener("click", function () {
    renderStoreProducts();
    productManagerDialog.showModal();
  });
  document.getElementById("closeProductManager").addEventListener("click", function () {
    productManagerDialog.close();
  });
  document.getElementById("addProductBtn").addEventListener("click", function () {
    openProductEditor(null);
  });
  document.getElementById("cancelProductEditor").addEventListener("click", function () {
    productEditorDialog.close();
  });
  productManagerDialog.addEventListener("click", function (event) {
    if (event.target === productManagerDialog) productManagerDialog.close();
  });
  productEditorDialog.addEventListener("click", function (event) {
    if (event.target === productEditorDialog) productEditorDialog.close();
  });
  document.getElementById("productEditorForm").addEventListener("submit", function (event) {
    event.preventDefault();
    const originalName = document.getElementById("editorOriginalName").value;
    const name = document.getElementById("editorName").value.trim();
    if (!name) return;
    const existing = originalName ? AgriCatalog.findByName(originalName, auth.username) : null;
    const product = {
      name: name,
      category: document.getElementById("editorCategory").value,
      price: Number(document.getElementById("editorPrice").value),
      unit: document.getElementById("editorUnit").value.trim(),
      stock: Number(document.getElementById("editorStock").value),
      lowStockThreshold: Number(document.getElementById("editorThreshold").value),
      expirationDate: document.getElementById("editorExpiration").value,
      description: document.getElementById("editorDescription").value.trim(),
      activeIngredients: document.getElementById("editorIngredients").value.trim(),
      usageGuide: document.getElementById("editorUsage").value.trim(),
      image: document.getElementById("editorIcon").value,
      code: "1f331",
      shop: auth.username,
      shopName: (existing && existing.shopName) || auth.fullName || "Your Shop"
    };
    if (originalName && originalName !== name) {
      AgriCatalog.deleteProduct(originalName);
    }
    AgriCatalog.saveProduct(product);
    if (window.AgriToast) {
      AgriToast.success(originalName ? "Product updated" : "Product added", name + " has been saved to your shop.");
    }
    productEditorDialog.close();
    renderStoreProducts();
    refreshShopDashboard();
    renderShopInquiries();
  });

  document.getElementById("cancelUpdate").addEventListener("click", function () {
    pendingUpdate = null;
    updateDialog.close();
  });

  document.getElementById("confirmUpdate").addEventListener("click", function () {
    if (!pendingUpdate) return;
    AgriOrders.updateStatus(pendingUpdate.id, pendingUpdate.next);
    let listName = pendingUpdate.next;
    if (pendingUpdate.next === "Delivered") listName = "Completed";
    const newStatusLabel = AgriOrders.statusLabel({
      status: pendingUpdate.next,
      type: orders.find(function (order) { return order.id === pendingUpdate.id; })?.type
    });
    updateNotice.textContent = pendingUpdate.id + " for " + pendingUpdate.customer +
      " is now " + newStatusLabel + ". Open the " + listName + " list to see it.";
    updateNotice.hidden = false;
    if (window.AgriToast) {
      AgriToast.success("Order updated", pendingUpdate.id + " is now " + newStatusLabel + ".");
    }
    pendingUpdate = null;
    updateDialog.close();
    reloadOrders();
    refreshStats();
    refreshShopDashboard();
    showOrders();
  });

  updateDialog.addEventListener("click", function (event) {
    if (event.target === updateDialog) {
      pendingUpdate = null;
      updateDialog.close();
    }
  });

  window.addEventListener("storage", function (event) {
    if (event.key === "agrisupply-orders") {
      reloadOrders();
      refreshStats();
      refreshShopDashboard();
      showOrders();
      if (activeOrderChatId && orderChatDialog.open) {
        reloadOrders();
        renderOrderConversation(activeOrderChatId);
      }
      renderShopInquiries();
    }
    if (event.key === "agrisupply-inquiries") renderShopInquiries();
    if (event.key === "agrisupply-products" || event.key === "agrisupply-deleted-products") {
      refreshShopDashboard();
      renderStoreProducts();
    }
  });
  window.addEventListener("agrisupply:products-updated", function () {
    refreshShopDashboard();
    renderStoreProducts();
  });

  const ownerProfile = AgriAuth.findUser(auth.username);
  document.getElementById("shopPageTitle").textContent =
    (ownerProfile && ownerProfile.shopName) || (auth.fullName ? auth.fullName + "'s Shop" : "Your Shop");
  document.getElementById("viewPublicShopLink").href =
    "../shops/index.html?shop=" + encodeURIComponent(auth.username);
  refreshStats();
  refreshShopDashboard();
  showOrders();
  renderShopInquiries();
}
