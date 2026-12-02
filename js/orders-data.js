const ordersKey = "agrisupply-orders";
const seededKey = "agrisupply-orders-seeded";
const seedVersion = "orders-cleared-v2";

const statusNotes = {
  "Pending": "Waiting for store approval.",
  "Approved": "Your order has been approved and is being prepared.",
  "Ready for Pickup": "Your order is ready. Bring your order number when collecting.",
  "Delivered": "Delivered. Thank you for shopping with AgriSupply."
};

const sampleOrders = [];

function readOrders() {
  try {
    const orders = JSON.parse(localStorage.getItem(ordersKey) || "[]");
    if (Array.isArray(orders)) return orders;
    return [];
  } catch (error) {
    return [];
  }
}

function writeOrders(orders) {
  localStorage.setItem(ordersKey, JSON.stringify(orders));
}

function getOrderConversation(order) {
  if (Array.isArray(order.conversation) && order.conversation.length) return order.conversation;
  const history = Array.isArray(order.statusHistory) && order.statusHistory.length ?
    order.statusHistory : [{ status: order.status, at: order.createdAt }];
  return history.filter(function (entry) {
    return entry && entry.status;
  }).map(function (entry, index) {
    return {
      id: order.id + "-status-" + index,
      senderRole: "system",
      senderName: index === 0 ? "Order placed" : "Delivery update",
      text: entry.status === "Ready for Pickup" && order.type === "Local delivery" ?
        "Your order is ready for local delivery. The shop will coordinate drop-off." :
        statusNotes[entry.status] || "The shop updated your order status.",
      createdAt: entry.at || order.createdAt
    };
  });
}

function belongsToShop(order, username) {
  return order.shop === username ||
    (username === "miel" && order.shop === "greenharvest") ||
    (username === "laurence" && order.shop === "barriofarm");
}

function ensureSamples() {
  if (localStorage.getItem(seededKey) === seedVersion) return;
  writeOrders(sampleOrders);
  localStorage.setItem(seededKey, seedVersion);
}

window.AgriOrders = {
  notes: statusNotes,

  statusLabel: function (order) {
    if (order.status === "Ready for Pickup" && order.type === "Local delivery") {
      return "Ready for Delivery";
    }
    return order.status;
  },

  statusNote: function (order) {
    if (order.status === "Ready for Pickup" && order.type === "Local delivery") {
      return "Your order is ready for local delivery. The shop will coordinate drop-off.";
    }
    return statusNotes[order.status] || "";
  },

  formatFulfillmentAt: function (value) {
    if (!value) return "";
    const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (dateOnlyMatch) {
      const year = Number(dateOnlyMatch[1]);
      const month = Number(dateOnlyMatch[2]);
      const day = Number(dateOnlyMatch[3]);
      const date = new Date(year, month - 1, day);
      if (date.getFullYear() !== year || date.getMonth() !== month - 1 ||
          date.getDate() !== day) return "";
      return date.toLocaleDateString("en-PH", { dateStyle: "medium" });
    }
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "";
    return date.toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" });
  },

  itemLabel: function (order) {
    if (order.itemsText) return order.itemsText;
    if (typeof order.items === "string") return order.items;
    if (order.productName) return order.productName + " ×" + (order.items || 1);
    return "";
  },

  getAll: function () {
    ensureSamples();
    return readOrders();
  },

  add: function (order) {
    const orders = this.getAll();
    const now = new Date().toISOString();
    order.createdAt = order.createdAt || now;
    if (!Array.isArray(order.statusHistory)) order.statusHistory = [];
    if (order.status && order.statusHistory.length === 0) {
      order.statusHistory.push({ status: order.status, at: order.createdAt });
    }
    if (!Array.isArray(order.conversation) || order.conversation.length === 0) {
      order.conversation = [{
        id: order.id + "-placed",
        senderRole: "system",
        senderName: "Order update",
        text: "Order placed. " + (this.statusNote(order) || "The shop will review your request."),
        createdAt: order.createdAt
      }];
    }
    orders.push(order);
    writeOrders(orders);
    return order;
  },

  conversation: function (id) {
    const order = this.getAll().find(function (item) { return item.id === id; });
    return order ? getOrderConversation(order) : [];
  },

  addMessage: function (id, username, role, senderName, text) {
    const body = String(text || "").trim();
    if (!body || body.length > 1000 || (role !== "owner" && role !== "customer")) return false;
    const orders = this.getAll();
    const order = orders.find(function (item) { return item.id === id; });
    if (!order) return false;
    if (role === "owner" && !belongsToShop(order, username)) return false;
    if (role === "customer" &&
        (order.username || "").toLowerCase() !== String(username || "").toLowerCase()) return false;

    order.conversation = getOrderConversation(order);
    order.conversation.push({
      id: "MSG-" + Date.now() + "-" + Math.random().toString(36).slice(2),
      senderRole: role,
      senderName: senderName || username,
      text: body,
      createdAt: new Date().toISOString()
    });
    writeOrders(orders);
    return true;
  },

  forUser: function (username) {
    const wanted = (username || "").toLowerCase();
    const orders = this.getAll();
    const userOrders = [];
    for (let i = 0; i < orders.length; i++) {
      if ((orders[i].username || "").toLowerCase() === wanted) {
        userOrders.push(orders[i]);
      }
    }
    return userOrders;
  },

  remove: function (id) {
    const orders = this.getAll();
    const remainingOrders = [];
    let removed = null;
    for (let i = 0; i < orders.length; i++) {
      if (orders[i].id === id) removed = orders[i];
      else remainingOrders.push(orders[i]);
    }
    writeOrders(remainingOrders);
    return removed;
  },

  updateStatus: function (id, status) {
    const orders = this.getAll();
    let order = null;
    for (let i = 0; i < orders.length; i++) {
      if (orders[i].id === id) {
        order = orders[i];
        break;
      }
    }
    if (!order) return null;
    if (!Array.isArray(order.statusHistory)) order.statusHistory = [];
    if (!Array.isArray(order.conversation) || order.conversation.length === 0) {
      order.conversation = getOrderConversation(order);
    }
    const statusChanged = order.status !== status;
    if (statusChanged) {
      order.statusHistory.push({ status: status, at: new Date().toISOString() });
    }
    order.status = status;
    order.note = this.statusNote(order) || order.note;
    if (statusChanged) {
      if (!Array.isArray(order.conversation)) order.conversation = [];
      order.conversation.push({
        id: "MSG-" + Date.now() + "-" + Math.random().toString(36).slice(2),
        senderRole: "system",
        senderName: "Delivery update",
        text: this.statusNote(order) || "The shop updated your order status.",
        createdAt: new Date().toISOString()
      });
    }
    writeOrders(orders);
    return order;
  }
};
