const inquiriesKey = "agrisupply-inquiries";

function getInquiryMessages(inquiry) {
  if (Array.isArray(inquiry.messages) && inquiry.messages.length) return inquiry.messages;
  return [{
    id: inquiry.id + "-initial",
    senderRole: "customer",
    senderName: inquiry.name || "Customer",
    text: inquiry.message || "",
    createdAt: inquiry.createdAt || new Date().toISOString()
  }];
}

function readInquiries() {
  try {
    const inquiries = JSON.parse(localStorage.getItem(inquiriesKey) || "[]");
    return Array.isArray(inquiries) ? inquiries : [];
  } catch (error) {
    return [];
  }
}

function writeInquiries(inquiries) {
  localStorage.setItem(inquiriesKey, JSON.stringify(inquiries));
}

window.AgriInquiries = {
  customerKey: function () {
    const auth = window.AgriAuth ? AgriAuth.getAuth() : null;
    if (auth && auth.signedIn) {
      const prefix = AgriAuth.role(auth) === "customer" ? "user:" : "account:";
      return prefix + auth.username.toLowerCase();
    }
    let guestKey = localStorage.getItem("agrisupply-chat-guest");
    if (!guestKey) {
      guestKey = "guest-" + Date.now() + "-" + Math.random().toString(36).slice(2);
      localStorage.setItem("agrisupply-chat-guest", guestKey);
    }
    return "guest:" + guestKey;
  },

  getAll: function () {
    return readInquiries();
  },

  messages: function (id) {
    const inquiry = readInquiries().find(function (item) { return item.id === id; });
    return inquiry ? getInquiryMessages(inquiry) : [];
  },

  forShop: function (shopId) {
    return readInquiries().filter(function (inquiry) {
      return inquiry.shop === shopId;
    }).reverse();
  },

  forCustomer: function (customerKey) {
    return readInquiries().filter(function (inquiry) {
      return inquiry.customerKey === customerKey;
    }).reverse();
  },

  add: function (inquiry) {
    const inquiries = readInquiries();
    const saved = Object.assign({}, inquiry, {
      id: "INQ-" + Date.now(),
      status: "New",
      createdAt: new Date().toISOString()
    });
    saved.messages = [{
      id: saved.id + "-initial",
      senderRole: "customer",
      senderName: saved.name || "Customer",
      text: saved.message || "",
      createdAt: saved.createdAt
    }];
    inquiries.push(saved);
    writeInquiries(inquiries);
    return saved;
  },

  reply: function (id, role, actorId, senderName, text) {
    const body = String(text || "").trim();
    if (!body || body.length > 1000 || (role !== "owner" && role !== "customer")) return false;
    const inquiries = readInquiries();
    const inquiry = inquiries.find(function (item) { return item.id === id; });
    if (!inquiry) return false;
    if (role === "owner" && inquiry.shop !== actorId) return false;
    if (role === "customer" && inquiry.customerKey !== actorId) return false;

    inquiry.messages = getInquiryMessages(inquiry);
    inquiry.messages.push({
      id: "MSG-" + Date.now() + "-" + Math.random().toString(36).slice(2),
      senderRole: role,
      senderName: senderName || (role === "owner" ? inquiry.shopName : inquiry.name) || "AgriSupply",
      text: body,
      createdAt: new Date().toISOString()
    });
    inquiry.status = role === "owner" ? "Responded" : "New";
    writeInquiries(inquiries);
    return true;
  },

  markHandled: function (id, shopId) {
    const inquiries = readInquiries();
    const inquiry = inquiries.find(function (item) {
      return item.id === id && item.shop === shopId;
    });
    if (!inquiry) return false;
    inquiry.status = "Handled";
    inquiry.handledAt = new Date().toISOString();
    writeInquiries(inquiries);
    return true;
  }
};
