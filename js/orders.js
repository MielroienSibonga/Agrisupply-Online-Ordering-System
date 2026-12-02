if (!AgriAuth.requireCustomer()) {
  // Stay on this script only long enough for the login redirect.
} else {
startOrdersPage();
}

function startOrdersPage() {
const steps = ["Pending", "Approved", "Ready for Pickup", "Delivered"];
const auth = AgriAuth.getAuth();

const lastAction = sessionStorage.getItem("agrisupply-last-action");
if (lastAction && window.AgriToast) {
  AgriToast.success("Order placed", "Your order has been submitted and is awaiting shop approval.");
  sessionStorage.removeItem("agrisupply-last-action");
}

function loadOrders() {
  return AgriOrders.forUser(auth.username).slice().reverse();
}

let orders = loadOrders();

// ---------- 2. Elements ----------
const orderList = document.getElementById("orderList");
const chips = document.querySelectorAll(".chip");
const cartCount = document.getElementById("cartCount");
let selected = "All";

function updateCartCount() {
  if (!cartCount) return;
  const count = AgriCart ? AgriCart.count() : orders.length;
  cartCount.textContent = count;
  if (count > 0) {
    cartCount.style.display = "flex";
  } else {
    cartCount.style.display = "none";
  }
}

// ---------- 3. Helpers ----------
function formatPrice(n) {
  return "₱" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function badgeClass(status) {
  if (status === "Ready for Pickup") return "ready";
  return status.toLowerCase();   // pending, approved, delivered
}

function formatTrackingTime(timestamp) {
  return new Date(timestamp).toLocaleString("en-PH", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function trackingEntry(order, status) {
  const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];
  for (let i = history.length - 1; i >= 0; i--) {
    const entry = history[i];
    if (!entry || entry.status !== status) continue;
    const timestamp = Date.parse(entry.at);
    if (Number.isFinite(timestamp)) {
      return new Date(timestamp);
    }
  }
  return null;
}

function renderTracker(order) {
  const orderSteps = steps.map(function (status) {
    return {
      status: status,
      label: status === "Ready for Pickup" && order.type === "Local delivery" ?
        "Ready for Delivery" : status
    };
  });
  const reached = steps.indexOf(order.status);
  return orderSteps.map(function (step, index) {
    const entry = trackingEntry(order, step.status);
    const isCurrent = index === reached;
    let stepClass = "step";
    if (index <= reached) stepClass += " done";
    if (isCurrent) stepClass += " current";

    let timeLabel = index > reached ? "Waiting" :
      (isCurrent ? "Current status" : "Completed");
    let timeMarkup = '<span class="step-time">' + timeLabel + '</span>';
    if (entry) {
      timeMarkup = '<time class="step-time" datetime="' + entry.toISOString() + '">' +
        formatTrackingTime(entry) + '</time>';
    }

    return '<div class="' + stepClass + '" role="listitem"' +
      (isCurrent ? ' aria-current="step"' : "") + '>' +
      '<span class="dot"></span><span class="step-copy">' +
      '<span class="step-label">' + step.label + '</span>' + timeMarkup +
      '</span></div>';
  }).join("");
}

function updateOrderOverview() {
  const counts = {
    all: orders.length,
    pending: 0,
    progress: 0,
    completed: 0
  };
  orders.forEach(function (order) {
    if (order.status === "Pending") counts.pending++;
    else if (order.status === "Approved" || order.status === "Ready for Pickup") counts.progress++;
    else if (order.status === "Delivered") counts.completed++;
  });
  document.getElementById("orderCountAll").textContent = counts.all;
  document.getElementById("orderCountPending").textContent = counts.pending;
  document.getElementById("orderCountProgress").textContent = counts.progress;
  document.getElementById("orderCountCompleted").textContent = counts.completed;
}

// ---------- 4. Show orders ----------
function showOrders() {
  updateOrderOverview();
  const list = [];
  for (let i = 0; i < orders.length; i++) {
    if (selected === "All" || orders[i].status === selected) {
      list.push(orders[i]);
    }
  }
  orderList.innerHTML = "";

  if (list.length === 0) {
    orderList.innerHTML = '<div class="no-orders"><span class="no-orders-icon" aria-hidden="true">📦</span>' +
      '<h2>' + (orders.length ? "No orders in this status" : "No orders yet") + '</h2>' +
      '<p>' + (orders.length ? "Try another status filter to find your purchase." :
        "Your orders will appear here after checkout.") + '</p>' +
      '<a class="browse-btn" href="../products/index.html">Browse Products <span>→</span></a></div>';
    return;
  }

  for (let orderIndex = 0; orderIndex < list.length; orderIndex++) {
    const o = list[orderIndex];

    const card = document.createElement("article");
    card.className = "order";
    const product = o.productName ? AgriCatalog.findByName(o.productName, o.shop || undefined) : null;

    let cancelButton = "";
    if (o.productName && o.status === "Pending") {
      cancelButton = '<button class="cancel-order" type="button" data-order-id="' + o.id + '">Cancel Order</button>';
    }

    card.innerHTML =
      '<div class="card-top">' +
        '<div class="order-identity"><span class="order-label">Order number</span>' +
        '<h2 class="order-id"></h2><span class="order-date"></span></div>' +
        '<div class="card-right"><span class="badge ' + badgeClass(o.status) + '"></span>' +
        '<div class="order-total"><span>Order total</span><strong class="total"></strong></div></div>' +
      '</div>' +
      '<div class="order-item"><span class="order-product-icon" aria-hidden="true"></span>' +
        '<div class="order-product-copy"><span class="order-item-label">Order item</span>' +
        '<h3 class="product-name"></h3><p class="order-shop"></p></div>' +
        '<span class="order-quantity"></span></div>' +
      '<div class="order-fulfillment">' +
        '<div><span>Fulfillment</span><strong class="fulfillment-type"></strong></div>' +
        '<div><span>Requested date</span><strong class="fulfillment-time"></strong></div>' +
      '</div>' +
      '<div class="track" role="list" aria-label="Order progress">' +
        renderTracker(o) +
      '</div>' +
      '<p class="tracking-message"><strong>Latest update</strong><span class="tracking-message-text"></span></p>' +
      '<div class="card-bottom"><p class="order-note"></p><div class="order-actions">' + cancelButton +
      '<button type="button" class="details detail-button" data-order-id="' + o.id + '">View details <span aria-hidden="true">→</span></button></div></div>';

    card.querySelector(".order-id").textContent = o.id || "Order";
    card.querySelector(".order-date").textContent = "Placed " + (o.date || "Date unavailable");
    card.querySelector(".badge").textContent = AgriOrders.statusLabel(o);
    card.querySelector(".badge").setAttribute("aria-label", "Order status: " + AgriOrders.statusLabel(o));
    card.querySelector(".total").textContent = formatPrice(Number(o.total) || 0);
    card.querySelector(".order-product-icon").textContent = product && product.image ? product.image : "🌱";
    card.querySelector(".product-name").textContent = o.productName || AgriOrders.itemLabel(o) || "Order items";
    card.querySelector(".order-shop").textContent = o.shopName || "Shop";
    card.querySelector(".order-quantity").textContent = o.productName ?
      "Qty " + (Number(o.items) || 1) : AgriOrders.itemLabel(o);
    card.querySelector(".fulfillment-type").textContent = o.type || "Store pickup";
    card.querySelector(".fulfillment-time").textContent = o.fulfillmentAt ?
      AgriOrders.formatFulfillmentAt(o.fulfillmentAt) :
      "To be confirmed";
    card.querySelector(".order-note").textContent = o.note || "No additional instructions.";
    card.querySelector(".tracking-message-text").textContent =
      AgriOrders.statusNote(o) || "Your order status is being updated by the shop.";

    const conversation = document.createElement("details");
    conversation.className = "order-conversation";
    const conversationTitle = document.createElement("summary");
    conversationTitle.textContent = "Chat with " + (o.shopName || "the shop") + " about this order";
    const conversationThread = document.createElement("div");
    conversationThread.className = "conversation-thread";
    const conversationNote = document.createElement("p");
    conversationNote.className = "chat-storage-note";
    conversationNote.textContent = "Stored only in this browser profile; it does not sync across devices.";
    conversation.appendChild(conversationTitle);
    conversation.appendChild(conversationThread);
    conversation.appendChild(conversationNote);
    card.appendChild(conversation);
    AgriChatUI.render(
      conversationThread,
      function () { return AgriOrders.conversation(o.id); },
      function (text) {
        return AgriOrders.addMessage(o.id, auth.username, "customer",
          auth.fullName || auth.username, text);
      },
      "customer"
    );

    orderList.appendChild(card);
  }
}

// ---------- 5. Events ----------
for (let i = 0; i < chips.length; i++) {
  const chip = chips[i];
  chip.addEventListener("click", function () {
    for (let buttonIndex = 0; buttonIndex < chips.length; buttonIndex++) {
      chips[buttonIndex].classList.remove("active");
    }
    chip.classList.add("active");
    selected = chip.dataset.status;
    showOrders();
  });
}

orderList.addEventListener("click", function (event) {
  const cancelButton = event.target.closest(".cancel-order");
  if (cancelButton) {
    AgriConfirm.ask("Cancel this order?", "This pending reservation will be cancelled and its stock returned to the shop.", "Cancel Order").then(function (confirmed) {
      if (!confirmed) return;
      const orderId = cancelButton.dataset.orderId;
      const removed = AgriOrders.remove(orderId);
      if (!removed) {
        AgriToast.error("Order not found", orderId + " may already have been removed.");
        orders = loadOrders();
        showOrders();
        return;
      }
      const restored = removed.productName &&
        AgriCatalog.increaseStock(removed.productName, Number(removed.items) || 1, removed.shop || undefined);
      orders = loadOrders();
      updateCartCount();
      showOrders();
      if (restored) AgriToast.success("Order cancelled", orderId + " has been cancelled and stock was returned.");
      else AgriToast.error("Inventory needs review", orderId +
        " was cancelled, but its stock could not be restored automatically.");
    });
    orderList.addEventListener("agrichat:sent", function () {
      orders = loadOrders();
    });
    return;
  }
  const detailButton = event.target.closest(".detail-button");
  if (!detailButton) return;
  const orderId = detailButton.dataset.orderId;
  const order = orders.find(function (item) { return item.id === orderId; });
  if (!order) return;
  document.getElementById("orderDetailId").textContent = order.id;
  document.getElementById("orderDetailFields").innerHTML =
    "<div><dt>Status</dt><dd>" + AgriOrders.statusLabel(order) + "</dd></div>" +
    "<div><dt>Placed</dt><dd>" + order.date + "</dd></div>" +
    "<div><dt>Items</dt><dd>" + AgriOrders.itemLabel(order) + "</dd></div>" +
    "<div><dt>Fulfillment</dt><dd>" + (order.type || "Store pickup") + "</dd></div>" +
    "<div><dt>Requested date</dt><dd>" + (order.fulfillmentAt ?
      AgriOrders.formatFulfillmentAt(order.fulfillmentAt) :
      "Not specified") + "</dd></div>" +
    "<div><dt>Payment</dt><dd>" + (order.payment || "Cash") + "</dd></div>" +
    "<div><dt>Shop</dt><dd>" + (order.shopName || "Shop") + "</dd></div>" +
    "<div><dt>Total</dt><dd>" + formatPrice(order.total) + "</dd></div>" +
    "<div><dt>Note</dt><dd>" + (order.note || "No note") + "</dd></div>";
  document.getElementById("orderDetailDialog").showModal();
});

const orderDetailDialog = document.getElementById("orderDetailDialog");
document.getElementById("closeOrderDetail").addEventListener("click", function () {
  orderDetailDialog.close();
});
document.getElementById("doneOrderDetail").addEventListener("click", function () {
  orderDetailDialog.close();
});
orderDetailDialog.addEventListener("click", function (event) {
  if (event.target === orderDetailDialog) orderDetailDialog.close();
});

const logoutButton = document.getElementById("logoutBtn");
if (logoutButton) {
  logoutButton.addEventListener("click", function () {
    AgriAuth.clearAuth();
    window.location.href = "../home/index.html";
  });
}

window.addEventListener("storage", function (event) {
  if (event.key === "agrisupply-orders") {
    orders = loadOrders();
    updateCartCount();
    showOrders();
  }
});

updateCartCount();

// ---------- 6. Start ----------
showOrders();
}
