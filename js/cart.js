const cartKey = "agrisupply-cart";
const savedCartKey = "agrisupply-saved-cart";

function readCartStorage(key) {
  try {
    const items = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(items) ? items : [];
  } catch (error) {
    return [];
  }
}

function cartItemKey(item) {
  return encodeURIComponent(item.shop || "") + "|" + encodeURIComponent(item.name || "");
}

function findCartProduct(item) {
  if (!item || !item.name) return null;
  return AgriCatalog.findByName(item.name, item.shop || undefined);
}

function writeCartStorage(key, items) {
  items.forEach(function (item) {
    item.key = cartItemKey(item);
  });
  localStorage.setItem(key, JSON.stringify(items));
}

function findCartItem(items, key) {
  return items.find(function (item) {
    return cartItemKey(item) === key || item.key === key;
  });
}

window.AgriCart = {
  read: function () {
    return readCartStorage(cartKey);
  },

  readSaved: function () {
    return readCartStorage(savedCartKey);
  },

  write: function (cart) {
    writeCartStorage(cartKey, cart);
  },

  key: cartItemKey,

  productFor: findCartProduct,

  count: function () {
    return this.read().reduce(function (count, item) {
      return count + (Number(item.quantity) || 0);
    }, 0);
  },

  subtotal: function () {
    return this.read().reduce(function (total, item) {
      return total + Number(item.price) * Number(item.quantity);
    }, 0);
  },

  add: function (product, quantity) {
    const amount = Number(quantity);
    const currentProduct = findCartProduct(product);
    if (!Number.isInteger(amount) || amount < 1) return { ok: false, reason: "quantity" };
    if (!currentProduct || !AgriCatalog.isAvailable(currentProduct)) {
      return { ok: false, reason: "unavailable" };
    }

    const stock = Number(currentProduct.stock);
    const cart = this.read();
    let item = cart.find(function (entry) {
      return cartItemKey(entry) === cartItemKey(currentProduct);
    });
    const existingQuantity = item && Number.isInteger(Number(item.quantity)) && Number(item.quantity) > 0 ?
      Number(item.quantity) : 0;
    const nextQuantity = amount + existingQuantity;
    if (!Number.isInteger(stock) || nextQuantity > stock) {
      return { ok: false, reason: "stock", available: Math.max(0, stock - (item ? Number(item.quantity) : 0)) };
    }
    if (item) {
      item.quantity = nextQuantity;
      item.price = Number(currentProduct.price);
      item.unit = currentProduct.unit;
      item.stock = stock;
    } else {
      item = {
        key: cartItemKey(currentProduct),
        name: currentProduct.name,
        price: Number(currentProduct.price),
        unit: currentProduct.unit,
        quantity: amount,
        stock: stock,
        shop: currentProduct.shop,
        shopName: currentProduct.shopName,
        image: currentProduct.image,
        code: currentProduct.code
      };
      cart.push(item);
    }
    this.write(cart);
    return { ok: true, item: item };
  },

  setQuantity: function (key, quantity, saved) {
    const items = saved ? this.readSaved() : this.read();
    const item = findCartItem(items, key);
    const amount = Number(quantity);
    const product = item && findCartProduct(item);
    if (!item || !product || !AgriCatalog.isAvailable(product) ||
        !Number.isInteger(amount) || amount < 1 || amount > Number(product.stock)) return false;
    item.quantity = amount;
    item.stock = Number(product.stock);
    writeCartStorage(saved ? savedCartKey : cartKey, items);
    return true;
  },

  acceptPrice: function (key, saved) {
    const items = saved ? this.readSaved() : this.read();
    const item = findCartItem(items, key);
    const product = item && findCartProduct(item);
    if (!item || !product) return false;
    item.price = Number(product.price);
    item.unit = product.unit;
    item.stock = Number(product.stock);
    writeCartStorage(saved ? savedCartKey : cartKey, items);
    return true;
  },

  remove: function (key, saved) {
    const storageKey = saved ? savedCartKey : cartKey;
    const remaining = readCartStorage(storageKey).filter(function (item) {
      return cartItemKey(item) !== key && item.key !== key;
    });
    localStorage.setItem(storageKey, JSON.stringify(remaining));
  },

  saveForLater: function (key) {
    const cart = this.read();
    const item = findCartItem(cart, key);
    if (!item) return false;
    const saved = this.readSaved();
    const existing = saved.find(function (entry) {
      return cartItemKey(entry) === cartItemKey(item);
    });
    if (existing) existing.quantity = Math.max(existing.quantity, item.quantity);
    else saved.push(item);
    writeCartStorage(savedCartKey, saved);
    this.write(cart.filter(function (entry) { return cartItemKey(entry) !== cartItemKey(item); }));
    return true;
  },

  moveToCart: function (key) {
    const saved = this.readSaved();
    const item = findCartItem(saved, key);
    const product = item && findCartProduct(item);
    if (!item || !product || !AgriCatalog.isAvailable(product)) return { ok: false, reason: "unavailable" };
    if (Number(item.price) !== Number(product.price)) return { ok: false, reason: "price" };
    const cart = this.read();
    const existing = cart.find(function (entry) {
      return cartItemKey(entry) === cartItemKey(item);
    });
    const total = Number(item.quantity) + (existing ? Number(existing.quantity) : 0);
    if (total > Number(product.stock)) return { ok: false, reason: "stock" };
    if (existing) existing.quantity = total;
    else cart.push(item);
    this.write(cart);
    writeCartStorage(savedCartKey, saved.filter(function (entry) {
      return cartItemKey(entry) !== cartItemKey(item);
    }));
    return { ok: true };
  },

  clear: function () {
    localStorage.setItem(cartKey, "[]");
  },

  canCheckout: function () {
    const cart = this.read();
    if (cart.length === 0) return { ok: false, reason: "empty" };
    for (let i = 0; i < cart.length; i++) {
      const item = cart[i];
      const product = findCartProduct(item);
      if (!Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1 ||
          !Number.isFinite(Number(item.price)) || Number(item.price) < 0) {
        return { ok: false, reason: "quantity", item: item };
      }
      if (!product || !AgriCatalog.isAvailable(product)) {
        return { ok: false, reason: "unavailable", item: item };
      }
      if (Number(item.quantity) > Number(product.stock)) {
        return { ok: false, reason: "stock", item: item, available: Number(product.stock) };
      }
      if (Number(item.price) !== Number(product.price)) {
        return { ok: false, reason: "price", item: item };
      }
    }
    return { ok: true };
  }
};

function money(number) {
  return "₱" + Number(number).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function refreshCartBadge() {
  const count = AgriCart.count();
  document.querySelectorAll("#cartCount").forEach(function (badge) {
    badge.textContent = count;
    badge.style.display = count > 0 ? "flex" : "none";
  });
}

function showCartEmpty(container, title, detail) {
  const empty = document.createElement("div");
  empty.className = "cart-empty";
  const heading = document.createElement("strong");
  heading.textContent = title;
  const message = document.createElement("p");
  message.textContent = detail;
  empty.appendChild(heading);
  empty.appendChild(message);
  container.appendChild(empty);
}

function renderCartItem(item, saved) {
  const key = AgriCart.key(item);
  const product = AgriCart.productFor(item);
  const stock = product ? Number(product.stock) : 0;
  const available = Boolean(product && AgriCatalog.isAvailable(product));
  const priceChanged = Boolean(product && Number(product.price) !== Number(item.price));
  const row = document.createElement("div");
  row.className = "cart-item";
  if (!available || Number(item.quantity) > stock) row.classList.add("unavailable");

  const icon = document.createElement("div");
  icon.className = "cart-item-icon";
  icon.textContent = item.image || "🌱";
  const info = document.createElement("div");
  info.className = "cart-item-info";
  const name = document.createElement("strong");
  name.textContent = item.name;
  const shop = document.createElement("span");
  shop.className = "cart-shop";
  shop.textContent = item.shopName || "Shop";
  const price = document.createElement("span");
  price.className = "cart-price";
  price.textContent = money(item.price) + " / " + item.unit;
  const lineTotal = document.createElement("span");
  lineTotal.className = "cart-line-total";
  lineTotal.textContent = "Line total: " + money(Number(item.price) * Number(item.quantity));
  info.appendChild(name);
  info.appendChild(shop);
  info.appendChild(price);
  info.appendChild(lineTotal);

  const stockStatus = document.createElement("span");
  stockStatus.className = "cart-item-status" + (!available || Number(item.quantity) > stock ? " unavailable" : "");
  if (!product) stockStatus.textContent = "No longer listed by this shop.";
  else if (AgriCatalog.isExpired(product)) stockStatus.textContent = "Expired; this item cannot be ordered.";
  else if (stock <= 0) stockStatus.textContent = "Currently out of stock.";
  else if (Number(item.quantity) > stock) stockStatus.textContent = "Only " + stock + " available. Reduce the quantity to continue.";
  else stockStatus.textContent = stock + " currently listed in stock.";
  info.appendChild(stockStatus);

  const controls = document.createElement("div");
  controls.className = "cart-item-controls";
  const quantityPicker = document.createElement("div");
  quantityPicker.className = "mini-quantity";
  const minus = document.createElement("button");
  minus.type = "button";
  minus.className = "cart-minus";
  minus.textContent = "−";
  minus.setAttribute("aria-label", "Decrease " + item.name + " quantity");
  minus.disabled = Number(item.quantity) <= 1;
  const quantity = document.createElement("input");
  quantity.type = "number";
  quantity.className = "cart-qty";
  quantity.min = "1";
  quantity.max = String(Math.max(1, stock));
  quantity.value = item.quantity;
  quantity.setAttribute("aria-label", item.name + " quantity");
  quantity.disabled = !available;
  const plus = document.createElement("button");
  plus.type = "button";
  plus.className = "cart-plus";
  plus.textContent = "+";
  plus.setAttribute("aria-label", "Increase " + item.name + " quantity");
  plus.disabled = !available || Number(item.quantity) >= stock;
  quantityPicker.appendChild(minus);
  quantityPicker.appendChild(quantity);
  quantityPicker.appendChild(plus);
  controls.appendChild(quantityPicker);

  const actions = document.createElement("div");
  actions.className = "cart-row-actions";
  const moveButton = document.createElement("button");
  moveButton.type = "button";
  moveButton.className = "cart-item-action";
  moveButton.textContent = saved ? "Move to cart" : "Save for later";
  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.className = "cart-item-action remove";
  removeButton.textContent = "Remove";
  actions.appendChild(moveButton);
  actions.appendChild(removeButton);
  controls.appendChild(actions);

  if (priceChanged) {
    const warning = document.createElement("span");
    warning.className = "cart-price-warning";
    warning.textContent = "Current price is " + money(product.price) + " / " + product.unit + ". Accept the update to continue.";
    info.appendChild(warning);
    const acceptPrice = document.createElement("button");
    acceptPrice.type = "button";
    acceptPrice.className = "cart-item-action accept-price";
    acceptPrice.textContent = "Use updated price";
    controls.appendChild(acceptPrice);
    acceptPrice.addEventListener("click", function () {
      AgriCart.acceptPrice(key, saved);
      renderCart();
    });
  }

  minus.addEventListener("click", function () {
    AgriCart.setQuantity(key, Number(item.quantity) - 1, saved);
    renderCart();
  });
  plus.addEventListener("click", function () {
    if (!AgriCart.setQuantity(key, Number(item.quantity) + 1, saved)) {
      AgriToast.error("Stock limit reached", "Only " + stock + " " + item.unit + " currently remain.");
    }
    renderCart();
  });
  quantity.addEventListener("change", function () {
    if (!AgriCart.setQuantity(key, quantity.value, saved)) {
      AgriToast.error("Quantity unavailable", "Enter a whole number between 1 and the current stock.");
    }
    renderCart();
  });
  moveButton.addEventListener("click", function () {
    if (saved) {
      const result = AgriCart.moveToCart(key);
      if (!result.ok) {
        const message = result.reason === "price" ? "Accept the current price before moving this item to your cart." :
          result.reason === "stock" ? "There is not enough stock to move this quantity to your cart." :
            "This item is no longer available. Remove it or try again later.";
        AgriToast.warning("Item not moved", message);
      }
    } else {
      AgriCart.saveForLater(key);
    }
    renderCart();
    refreshCartBadge();
  });
  removeButton.addEventListener("click", function () {
    AgriCart.remove(key, saved);
    renderCart();
    refreshCartBadge();
  });

  row.appendChild(icon);
  row.appendChild(info);
  row.appendChild(controls);
  return row;
}

function renderCartCollection(container, items, saved) {
  container.replaceChildren();
  if (items.length === 0) {
    showCartEmpty(container, saved ? "Nothing saved for later" : "Your cart is empty",
      saved ? "Save an item from your cart to keep it here." : "Add farm supplies to start an order.");
    return [];
  }

  const groups = [];
  items.forEach(function (item) {
    const groupKey = item.shop || "shop";
    let group = groups.find(function (entry) { return entry.key === groupKey; });
    if (!group) {
      group = { key: groupKey, name: item.shopName || "Shop", items: [], subtotal: 0 };
      groups.push(group);
    }
    group.items.push(item);
    group.subtotal += Number(item.price) * Number(item.quantity);
  });

  groups.forEach(function (group) {
    const section = document.createElement("section");
    section.className = "cart-shop-group";
    const heading = document.createElement("div");
    heading.className = "cart-shop-heading";
    const shopName = document.createElement("strong");
    shopName.textContent = group.name;
    const shopSubtotal = document.createElement("span");
    shopSubtotal.textContent = group.items.length + (group.items.length === 1 ? " item" : " items");
    heading.appendChild(shopName);
    heading.appendChild(shopSubtotal);
    section.appendChild(heading);
    group.items.forEach(function (item) {
      section.appendChild(renderCartItem(item, saved));
    });
    const subtotalRow = document.createElement("div");
    subtotalRow.className = "cart-shop-subtotal";
    const subtotalLabel = document.createElement("span");
    subtotalLabel.textContent = "Shop subtotal";
    const subtotalValue = document.createElement("span");
    subtotalValue.textContent = money(group.subtotal);
    subtotalRow.appendChild(subtotalLabel);
    subtotalRow.appendChild(subtotalValue);
    section.appendChild(subtotalRow);
    container.appendChild(section);
  });
  return groups;
}

function renderCart() {
  const itemsBox = document.getElementById("cartItems");
  const subtotal = document.getElementById("cartSubtotal");
  if (!itemsBox) return;
  const cart = AgriCart.read();
  const groups = renderCartCollection(itemsBox, cart, false);
  renderCartCollection(document.getElementById("savedCartItems"), AgriCart.readSaved(), true);
  document.getElementById("cartShopCount").textContent =
    "(" + groups.length + (groups.length === 1 ? " shop" : " shops") + ")";
  document.getElementById("savedCartCount").textContent = "(" + AgriCart.readSaved().length + ")";
  document.getElementById("clearCart").disabled = cart.length === 0;
  if (subtotal) subtotal.textContent = money(AgriCart.subtotal());
  const checkoutButton = document.getElementById("openCheckout");
  const validation = AgriCart.canCheckout();
  if (checkoutButton) checkoutButton.disabled = !validation.ok;
  const hint = document.getElementById("cartCheckoutHint");
  if (hint) {
    hint.textContent = validation.reason === "price" ? "A listed price changed. Accept the new price before checkout." :
      validation.reason === "stock" ? "Update quantities to match current stock before checkout." :
        validation.reason === "unavailable" ? "Remove or save unavailable items before checkout." :
          validation.reason === "quantity" ? "Correct invalid quantities before checkout." : "";
  }
  refreshCartBadge();
}

window.openAgriCart = function () {
  const dialog = document.getElementById("cartDialog");
  if (!dialog) return;
  renderCart();
  dialog.showModal();
};

function openCheckout() {
  const auth = AgriAuth.getAuth();
  if (!auth.signedIn || AgriAuth.role(auth) !== "customer") {
    AgriToast.warning("Sign in required", "Please log in as a customer to check out.");
    return;
  }
  const cartDialog = document.getElementById("cartDialog");
  const checkoutDialog = document.getElementById("checkoutDialog");
  if (!checkoutDialog) return;
  const validation = AgriCart.canCheckout();
  if (!validation.ok) {
    renderCart();
    AgriToast.warning("Review your cart", "Resolve the stock or price updates shown in your cart before checkout.");
    return;
  }
  if (cartDialog && cartDialog.open) cartDialog.close();
  const fulfillmentAt = document.getElementById("fulfillmentAt");
  const now = new Date();
  const localNow = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString().slice(0, 10);
  fulfillmentAt.min = localNow;
  document.getElementById("checkoutName").value = auth.fullName || "";
  const itemsBox = document.getElementById("checkoutItems");
  itemsBox.innerHTML = "";
  let total = 0;
  AgriCart.read().forEach(function (item) {
    const line = document.createElement("div");
    line.className = "checkout-line";
    const lineTotal = item.price * item.quantity;
    total += lineTotal;
    line.innerHTML = "<span></span><strong></strong>";
    line.querySelector("span").textContent = item.name + " × " + item.quantity;
    line.querySelector("strong").textContent = money(lineTotal);
    itemsBox.appendChild(line);
  });
  document.getElementById("checkoutTotal").textContent = money(total);
  checkoutDialog.showModal();
}

document.addEventListener("DOMContentLoaded", function () {
  const cartDialog = document.getElementById("cartDialog");
  const checkoutDialog = document.getElementById("checkoutDialog");
  const closeCart = document.getElementById("closeCartDialog");
  const closeCheckout = document.getElementById("closeCheckout");
  if (closeCart) closeCart.addEventListener("click", function () { cartDialog.close(); });
  if (closeCheckout) closeCheckout.addEventListener("click", function () { checkoutDialog.close(); });
  const continueShopping = document.getElementById("continueShopping");
  if (continueShopping) continueShopping.addEventListener("click", function () { cartDialog.close(); });
  const openCheckoutButton = document.getElementById("openCheckout");
  if (openCheckoutButton) openCheckoutButton.addEventListener("click", openCheckout);

  [cartDialog, checkoutDialog].forEach(function (dialog) {
    if (!dialog) return;
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) dialog.close();
    });
  });

  const checkoutForm = document.getElementById("checkoutForm");
  const fulfillmentInput = document.getElementById("fulfillmentAt");
  if (fulfillmentInput) {
    function clearFulfillmentValidity() {
      fulfillmentInput.setCustomValidity("");
    }
    fulfillmentInput.addEventListener("input", clearFulfillmentValidity);
    fulfillmentInput.addEventListener("change", clearFulfillmentValidity);
  }
  if (checkoutForm) {
    checkoutForm.addEventListener("submit", function (event) {
      event.preventDefault();
      const auth = AgriAuth.getAuth();
      const cart = AgriCart.read();
      if (!auth.signedIn || AgriAuth.role(auth) !== "customer") {
        AgriToast.warning("Sign in required", "Please log in as a customer to place this order.");
        return;
      }
      const cartValidation = AgriCart.canCheckout();
      if (!cartValidation.ok) {
        renderCart();
        AgriToast.error("Cart needs attention", "Stock or prices changed. Review the cart before placing the order.");
        return;
      }
      const fulfillment = document.getElementById("checkoutType").value;
      const payment = document.getElementById("checkoutPayment").value;
      const note = document.getElementById("checkoutNote").value.trim();
      const requestedDate = fulfillmentInput.value;
      fulfillmentInput.setCustomValidity("");
      const dateParts = requestedDate.split("-").map(Number);
      const selectedDate = dateParts.length === 3 ?
        new Date(dateParts[0], dateParts[1] - 1, dateParts[2]) : new Date(NaN);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const isValidDate = Number.isFinite(selectedDate.getTime()) &&
        selectedDate.getFullYear() === dateParts[0] &&
        selectedDate.getMonth() === dateParts[1] - 1 &&
        selectedDate.getDate() === dateParts[2];
      if (!requestedDate || !isValidDate || selectedDate < today) {
        fulfillmentInput.setCustomValidity("Choose today or a future pickup or delivery date.");
        fulfillmentInput.reportValidity();
        return;
      }
      const unavailableItem = cart.find(function (item) {
        const product = AgriCatalog.findByName(item.name, item.shop || undefined);
        return !product || !AgriCatalog.isAvailable(product) ||
          Number(product.stock) < Number(item.quantity);
      });
      if (unavailableItem) {
        AgriToast.error("Stock changed", unavailableItem.name +
          " no longer has enough stock. Update your cart before placing the order.");
        return;
      }
      const reservedItems = [];
      for (let i = 0; i < cart.length; i++) {
        const item = cart[i];
        if (!AgriCatalog.reduceStock(item.name, item.quantity, item.shop || undefined)) {
          let restored = true;
          reservedItems.forEach(function (reserved) {
            if (!AgriCatalog.increaseStock(reserved.name, reserved.quantity, reserved.shop || undefined)) restored = false;
          });
          AgriToast.error(restored ? "Reservation could not be completed" : "Inventory needs review",
            item.name + " stock changed. " + (restored ?
              "Reserved quantities were returned; review your cart and try again." :
              "The reservation stopped, but some stock could not be restored automatically."));
          return;
        }
        reservedItems.push(item);
      }

      const timestamp = Date.now();
      cart.forEach(function (item, index) {
        AgriOrders.add({
          id: "ORD-" + (timestamp + index),
          createdAt: new Date().toISOString(),
          date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
          items: item.quantity,
          itemsText: item.name + " ×" + item.quantity,
          productName: item.name,
          type: fulfillment,
          fulfillmentAt: requestedDate,
          payment: payment,
          status: "Pending",
          total: item.price * item.quantity,
          note: note || AgriOrders.notes.Pending,
          customer: document.getElementById("checkoutName").value.trim() || auth.fullName || auth.username,
          username: auth.username,
          shop: item.shop,
          shopName: item.shopName,
          address: document.getElementById("checkoutAddress").value.trim(),
          phone: document.getElementById("checkoutPhone").value.trim()
        });
      });
      AgriCart.clear();
      refreshCartBadge();
      checkoutDialog.close();
      sessionStorage.setItem("agrisupply-last-action", "Order placed successfully");
      window.location.href = "../orders/index.html";
    });
  }
  const clearCart = document.getElementById("clearCart");
  if (clearCart) {
    clearCart.addEventListener("click", function () {
      AgriConfirm.ask("Clear your cart?", "All items in the cart will be removed. Saved items will stay saved.", "Clear Cart")
        .then(function (confirmed) {
          if (!confirmed) return;
          AgriCart.clear();
          renderCart();
          refreshCartBadge();
        });
    });
  }
  window.addEventListener("storage", function (event) {
    if (event.key === cartKey || event.key === savedCartKey ||
        event.key === "agrisupply-products" || event.key === "agrisupply-deleted-products") {
      renderCart();
      refreshCartBadge();
    }
  });
  window.addEventListener("agrisupply:products-updated", renderCart);
  refreshCartBadge();
});
