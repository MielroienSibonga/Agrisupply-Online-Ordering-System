const shopSelect = document.getElementById("inquiryShop");
const contactForm = document.getElementById("contactForm");
const shops = AgriShops.getAll();
const customerKey = AgriInquiries.customerKey();
const customerConversationSection = document.getElementById("customerConversations");
const customerConversationList = document.getElementById("customerConversationList");

shops.forEach(function (shop) {
  const option = document.createElement("option");
  option.value = shop.id;
  option.textContent = shop.name + (shop.location ? " · " + shop.location : "");
  shopSelect.appendChild(option);
});

const requestedShop = new URLSearchParams(window.location.search).get("shop");
if (shops.some(function (shop) { return shop.id === requestedShop; })) {
  shopSelect.value = requestedShop;
}

if (shops.length === 0) {
  const option = document.createElement("option");
  option.value = "";
  option.textContent = "No shops are listed yet";
  option.disabled = true;
  shopSelect.appendChild(option);
  contactForm.querySelector('button[type="submit"]').disabled = true;
}

function renderCustomerConversations() {
  const conversations = AgriInquiries.forCustomer(customerKey);
  customerConversationSection.hidden = conversations.length === 0;
  customerConversationList.replaceChildren();
  conversations.forEach(function (inquiry) {
    const shop = shops.find(function (item) { return item.id === inquiry.shop; });
    const card = document.createElement("article");
    card.className = "customer-conversation";
    const heading = document.createElement("h3");
    heading.textContent = (inquiry.subject || "Shop inquiry") + " · " +
      (shop ? shop.name : inquiry.shopName || "Local shop");
    const status = document.createElement("p");
    status.textContent = "Conversation with " + (shop ? shop.name : inquiry.shopName || "the shop") +
      (inquiry.status ? " · " + inquiry.status : "");
    const thread = document.createElement("div");
    thread.className = "conversation-thread";
    card.appendChild(heading);
    card.appendChild(status);
    card.appendChild(thread);
    customerConversationList.appendChild(card);
    AgriChatUI.render(
      thread,
      function () { return AgriInquiries.messages(inquiry.id); },
      function (text) {
        return AgriInquiries.reply(inquiry.id, "customer", customerKey, inquiry.name, text);
      },
      "customer"
    );
  });
}

contactForm.addEventListener("submit", function (event) {
  event.preventDefault();
  const email = document.getElementById("inquiryEmail").value.trim();
  const phone = document.getElementById("inquiryPhone").value.trim();
  if (!email && !phone) {
    AgriToast.error("Contact details needed", "Enter an email address or phone number so the shop can follow up.");
    return;
  }

  const inquiry = AgriInquiries.add({
    shop: shopSelect.value,
    shopName: (shops.find(function (shop) { return shop.id === shopSelect.value; }) || {}).name || "",
    customerKey: customerKey,
    name: document.getElementById("inquiryName").value.trim(),
    email: email,
    phone: phone,
    subject: document.getElementById("inquirySubject").value,
    message: document.getElementById("inquiryMessage").value.trim()
  });
  contactForm.reset();
  if (shops.length === 1) shopSelect.value = shops[0].id;
  renderCustomerConversations();
  AgriToast.success("Message sent", "Your conversation with " + inquiry.shopName +
    " is saved in this browser for the selected shop owner.");
});

customerConversationList.addEventListener("agrichat:sent", renderCustomerConversations);
window.addEventListener("storage", function (event) {
  if (event.key === "agrisupply-inquiries") renderCustomerConversations();
});
renderCustomerConversations();
