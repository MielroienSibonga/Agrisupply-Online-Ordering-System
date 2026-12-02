function ensureAgriToast() {
  let container = document.getElementById("agri-toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "agri-toast-container";
    container.className = "agri-toast-container";
    container.setAttribute("aria-live", "polite");
    container.setAttribute("aria-atomic", "true");
    if ("popover" in container) {
      container.setAttribute("popover", "manual");
    }
    document.body.appendChild(container);
  }
  container.style.position = "fixed";
  const isMobile = window.innerWidth <= 800;
  container.style.inset = (isMobile ? "66px 12px auto auto" : "76px 20px auto auto");
  container.style.left = "auto";
  container.style.right = isMobile ? "12px" : "20px";
  container.style.top = isMobile ? "66px" : "76px";
  container.style.bottom = "auto";
  container.style.margin = "0";
  container.style.width = isMobile ? "calc(100vw - 24px)" : "min(390px, calc(100vw - 40px))";
  container.style.zIndex = "2147483647";
  if (typeof container.showPopover === "function") {
    try {
      if (!container.matches(":popover-open")) container.showPopover();
    } catch (error) {
      // The container remains fixed if Popover API is unavailable.
    }
  }
  return container;
}

window.AgriToast = {
  show: function (title, message, type) {
    document.querySelectorAll("dialog[open]").forEach(function (dialog) {
      if (dialog.id !== "agri-confirm-dialog") dialog.close();
    });
    const container = ensureAgriToast();
    const kind = type || "info";
    const toast = document.createElement("div");
    toast.className = "agri-toast agri-toast-" + kind;
    toast.setAttribute("role", kind === "error" ? "alert" : "status");

    const icon = document.createElement("span");
    icon.className = "agri-toast-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = kind === "success" ? "✓" : kind === "error" ? "!" : kind === "warning" ? "!" : "i";

    const copy = document.createElement("div");
    copy.className = "agri-toast-copy";
    const heading = document.createElement("strong");
    heading.textContent = title;
    const text = document.createElement("p");
    text.textContent = message;
    copy.appendChild(heading);
    copy.appendChild(text);

    const close = document.createElement("button");
    close.type = "button";
    close.className = "agri-toast-close";
    close.setAttribute("aria-label", "Dismiss message");
    close.textContent = "×";

    toast.appendChild(icon);
    toast.appendChild(copy);
    toast.appendChild(close);
    container.appendChild(toast);

    requestAnimationFrame(function () {
      toast.classList.add("visible");
    });

    let timer = window.setTimeout(function () {
      toast.classList.remove("visible");
      window.setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 220);
    }, kind === "error" ? 10000 : kind === "warning" ? 9000 : 8000);

    close.addEventListener("click", function () {
      window.clearTimeout(timer);
      toast.classList.remove("visible");
      window.setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 220);
    });
  },
  success: function (title, message) {
    this.show(title, message, "success");
  },
  error: function (title, message) {
    this.show(title, message, "error");
  },
  warning: function (title, message) {
    this.show(title, message, "warning");
  },
  info: function (title, message) {
    this.show(title, message, "info");
  }
};

ensureAgriToast();

window.addEventListener("resize", function () {
  ensureAgriToast();
});

window.AgriConfirm = {
  ask: function (title, message, confirmText) {
    let dialog = document.getElementById("agri-confirm-dialog");
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.id = "agri-confirm-dialog";
      dialog.className = "agri-confirm-dialog";
      dialog.setAttribute("aria-labelledby", "agri-confirm-title");
      dialog.innerHTML =
        '<div class="agri-confirm-card">' +
          '<div class="agri-confirm-icon" aria-hidden="true">?</div>' +
          '<h2 id="agri-confirm-title"></h2>' +
          '<p id="agri-confirm-message"></p>' +
          '<div class="agri-confirm-actions">' +
            '<button type="button" class="agri-confirm-cancel">Cancel</button>' +
            '<button type="button" class="agri-confirm-ok"></button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(dialog);

      dialog.addEventListener("click", function (event) {
        if (event.target === dialog) {
          dialog.close();
          if (!dialog._settled) {
            dialog._settled = true;
            dialog._resolve(false);
          }
        }
      });
      dialog.querySelector(".agri-confirm-cancel").addEventListener("click", function () {
        dialog.close();
        if (!dialog._settled) {
          dialog._settled = true;
          dialog._resolve(false);
        }
      });
      dialog.querySelector(".agri-confirm-ok").addEventListener("click", function () {
        dialog.close();
        if (!dialog._settled) {
          dialog._settled = true;
          dialog._resolve(true);
        }
      });
      dialog.addEventListener("close", function () {
        if (!dialog._settled) {
          dialog._settled = true;
          dialog._resolve(false);
        }
      });
    }

    document.getElementById("agri-confirm-title").textContent = title;
    document.getElementById("agri-confirm-message").textContent = message;
    dialog.querySelector(".agri-confirm-ok").textContent = confirmText || "Confirm";

    return new Promise(function (resolve) {
      dialog._settled = false;
      dialog._resolve = resolve;
      dialog.showModal();
    });
  }
};

function buildLayout() {
  const page = document.body.dataset.page || "";
  const headerHost = document.getElementById("site-header");
  const footerHost = document.getElementById("site-footer");
  if (!headerHost || !footerHost) return;

  const auth = AgriAuth.getAuth();
  const role = AgriAuth.role(auth);

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function navLink(id, href, label, extraClass) {
    let classes = "";
    if (id === page) classes = "active";
    if (extraClass) classes += " " + extraClass;

    let classAttribute = "";
    if (classes) classAttribute = ' class="' + classes.trim() + '"';
    return '<a href="' + href + '"' + classAttribute + ">" + label + "</a>";
  }

  const linksByRole = {
    guest: [
      navLink("home", "../home/index.html", "Home"),
      navLink("products", "../products/index.html", "Products"),
      navLink("shops", "../shops/index.html", "Shops"),
      navLink("contact", "../contact/index.html", "Contact"),
      navLink("about", "../home/index.html#about", "About")
    ],
    customer: [
      navLink("home", "../home/index.html", "Home"),
      navLink("products", "../products/index.html", "Products"),
      navLink("shops", "../shops/index.html", "Shops"),
      navLink("orders", "../orders/index.html", "My Orders"),
      navLink("profile", "../profile/index.html", "My Profile"),
      navLink("contact", "../contact/index.html", "Contact"),
      navLink("about", "../home/index.html#about", "About")
    ],
    owner: [
      navLink("home", "../home/index.html", "Home"),
      navLink("store", "../store/index.html", "My Shop"),
      navLink("profile", "../profile/index.html", "My Profile"),
      navLink("about", "../home/index.html#about", "About")
    ],
    admin: [
      navLink("home", "../home/index.html", "Home"),
      navLink("products", "../products/index.html", "Products"),
      navLink("shops", "../shops/index.html", "Shops"),
      navLink("admin", "../admin/index.html", "Admin"),
      navLink("about", "../home/index.html#about", "About")
    ]
  };
  const navigationRole = auth.signedIn ? role : "guest";
  const links = (linksByRole[navigationRole] || linksByRole.guest).join("");

  let account = "";
  if (auth.signedIn) {
    account = '<span class="site-user">' + escapeHtml(auth.fullName || auth.username) + "</span>" +
      '<button type="button" class="site-btn site-logout" id="site-logout">Log Out</button>';
  } else {
    account = '<a class="site-btn site-login" href="../login/index.html">Log In</a>' +
      '<a class="site-btn site-register" href="../register/index.html">Register</a>';
  }

  let cart = "";
  if (role === "customer") {
    cart = '<a class="site-cart" href="../orders/index.html" aria-label="My orders">🛒<span id="cartCount" class="site-cart-count">0</span></a>';
  }

  let footerOrdersLink = "";
  if (role === "customer") footerOrdersLink = '<a href="../orders/index.html">My Orders</a>';

  let footerOwnerLink = "";
  if (role === "owner") footerOwnerLink = '<a href="../store/index.html">My Shop</a>';

  let footerAdminLink = "";
  if (role === "admin") footerAdminLink = '<a href="../admin/index.html">Admin</a>';

  headerHost.innerHTML =
    '<header class="site-header">' +
      '<a class="site-brand" href="../home/index.html"><img src="../images/logo-cropped.jpg" alt="AgriSupply logo"></a>' +
      '<nav class="site-nav" id="site-nav">' + links + "</nav>" +
      '<div class="site-actions">' + cart + account + "</div>" +
      '<button type="button" class="site-menu-btn" id="site-menu-btn" aria-label="Menu">' +
        '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#1b6b1b" stroke-width="2" stroke-linecap="round">' +
          '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>' +
        "</svg>" +
      "</button>" +
    "</header>";

  footerHost.innerHTML =
    '<footer class="site-footer">' +
      '<div class="site-footer-inner">' +
        '<div class="site-footer-brand">' +
          '<img src="../images/logo-cropped.jpg" alt="AgriSupply logo">' +
          "<p>Connecting local farms with dependable agricultural supplies, one harvest at a time.</p>" +
        "</div>" +
        "<div><h2>Shop</h2>" +
          '<a href="../home/index.html">Home</a>' +
          '<a href="../products/index.html">Products</a>' +
          '<a href="../shops/index.html">Local Shops</a>' +
          footerOrdersLink +
        "</div>" +
        "<div><h2>Company</h2>" +
          '<a href="../home/index.html#about">About</a>' +
          '<a href="../contact/index.html">Contact</a>' +
          footerOwnerLink +
          footerAdminLink +
        "</div>" +
      "</div>" +
      '<div class="site-copy">© 2026 AgriSupply. Supporting farms across the Philippines.</div>' +
    "</footer>";

  const warning = document.createElement("div");
  warning.className = "site-warning";
  warning.id = "access-warning";
  warning.hidden = true;
  warning.innerHTML =
    '<div class="site-warning-card" role="alertdialog" aria-modal="true" aria-labelledby="access-warning-title">' +
      "<h2 id=\"access-warning-title\">Sign in required</h2>" +
      "<p>Please log in or register before viewing your orders.</p>" +
      '<div class="site-warning-actions">' +
        '<a class="site-btn site-login" href="../login/index.html">Log In</a>' +
        '<a class="site-btn site-register" href="../register/index.html">Register</a>' +
      "</div>" +
    "</div>";
  document.body.appendChild(warning);

  const cartCount = document.getElementById("cartCount");
  if (cartCount && auth.signedIn && role === "customer" && window.AgriOrders) {
    const count = window.AgriCart ? AgriCart.count() : AgriOrders.forUser(auth.username).length;
    cartCount.textContent = count;
    if (count > 0) {
      cartCount.style.display = "flex";
    } else {
      cartCount.style.display = "none";
    }
  }

  document.getElementById("site-menu-btn").addEventListener("click", function () {
    document.getElementById("site-nav").classList.toggle("open");
  });

  const logout = document.getElementById("site-logout");
  if (logout) {
    logout.addEventListener("click", function () {
      AgriAuth.clearAuth();
      window.location.href = "../home/index.html";
    });
  }

  document.addEventListener("click", function (event) {
    const link = event.target.closest("a");
    if (!link) return;
    if (link.closest("#site-nav")) {
      document.getElementById("site-nav").classList.remove("open");
    }
    if (link.matches(".protected-link") && !AgriAuth.getAuth().signedIn) {
      event.preventDefault();
      warning.hidden = false;
    }
    if (link.matches(".site-cart") && window.openAgriCart && document.getElementById("cartDialog")) {
      event.preventDefault();
      const auth = AgriAuth.getAuth();
      if (!auth.signedIn || AgriAuth.role(auth) !== "customer") {
        AgriToast.warning("Sign in required", "Please log in as a customer to view your cart.");
        warning.hidden = false;
        return;
      }
      window.openAgriCart();
    }
  });

  warning.addEventListener("click", function (event) {
    if (event.target === warning) warning.hidden = true;
  });
}

buildLayout();
