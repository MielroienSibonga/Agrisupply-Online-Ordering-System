const usersKey = "agrisupply-users";
const signedInKey = "agrisupply-signed-in";
const usernameKey = "agrisupply-username";
const accountTypeKey = "agrisupply-account-type";
const nameKey = "agrisupply-name";

const adminAccount = {
  fullName: "System Admin",
  email: "admin@gmail.com",
  phone: "",
  accountType: "admin",
  address: "",
  city: "",
  username: "admin@gmail.com",
  password: "admin123"
};

const practiceAccounts = [
  {
    fullName: "Carmena",
    email: "carmena@gmail.com",
    phone: "01234567891",
    accountType: "customer",
    address: "Abangay",
    city: "Janiuay",
    username: "carmena",
    password: "farm123"
  },
  {
    fullName: "Dhaniela",
    email: "dhaniela@gmail.com",
    phone: "01234567891",
    accountType: "customer",
    address: "Ronken",
    city: "Lambunao",
    username: "dhaniela",
    password: "farm123"
  },
  {
    fullName: "Miel",
    email: "miel@gmail.com",
    phone: "01234567891",
    accountType: "owner",
    address: "Madarag",
    city: "Lambunao",
    username: "miel",
    password: "shop123",
    shopName: "Miel's Farm Supply"
  },
  {
    fullName: "Laurence",
    email: "laurence@gmail.com",
    phone: "01234567891",
    accountType: "owner",
    address: "Tuyungan",
    city: "Calinog",
    username: "laurence",
    password: "shop123",
    shopName: "Laurence's Farm Supply"
  }
];

function readUsers() {
  try {
    const users = JSON.parse(localStorage.getItem(usersKey) || "[]");
    if (Array.isArray(users)) return users;
    return [];
  } catch (error) {
    return [];
  }
}

function reservedLogins() {
  const values = [adminAccount.username, adminAccount.email];
  for (let i = 0; i < practiceAccounts.length; i++) {
    const account = practiceAccounts[i];
    values.push(account.username, account.email);
  }
  return values;
}

function isReservedLogin(value) {
  const wanted = (value || "").trim().toLowerCase();
  const logins = reservedLogins();
  for (let i = 0; i < logins.length; i++) {
    if (logins[i].toLowerCase() === wanted) return true;
  }
  return false;
}

function ensureAccounts() {
  const builtIn = [adminAccount];
  for (let i = 0; i < practiceAccounts.length; i++) {
    builtIn.push(practiceAccounts[i]);
  }

  const builtInLogins = {};
  for (let i = 0; i < builtIn.length; i++) {
    const account = builtIn[i];
    builtInLogins[account.username.toLowerCase()] = true;
    builtInLogins[account.email.toLowerCase()] = true;
  }

  const savedUsers = readUsers();
  const savedBuiltInProfiles = {};
  const users = [];
  for (let i = 0; i < savedUsers.length; i++) {
    const user = savedUsers[i];
    const username = (user.username || "").toLowerCase();
    const email = (user.email || "").toLowerCase();
    if (!builtInLogins[username] && !builtInLogins[email]) {
      users.push(user);
    } else if (username && builtInLogins[username]) {
      savedBuiltInProfiles[username] = user;
    }
  }

  const next = builtIn.map(function (account) {
    const savedProfile = savedBuiltInProfiles[account.username.toLowerCase()];
    if (!savedProfile) return account;
    const merged = Object.assign({}, account);
    ["fullName", "email", "phone", "address", "city"].forEach(function (field) {
      if (typeof savedProfile[field] === "string") merged[field] = savedProfile[field];
    });
    return merged;
  }).concat(users);
  localStorage.setItem(usersKey, JSON.stringify(next));
  return next;
}

function readSession(store) {
  if (store.getItem(signedInKey) !== "true") return null;
  return {
    signedIn: true,
    username: store.getItem(usernameKey) || "",
    accountType: store.getItem(accountTypeKey) || "customer",
    fullName: store.getItem(nameKey) || ""
  };
}

function clearAuth() {
  sessionStorage.removeItem(signedInKey);
  sessionStorage.removeItem(usernameKey);
  sessionStorage.removeItem(accountTypeKey);
  sessionStorage.removeItem(nameKey);
  localStorage.removeItem(signedInKey);
  localStorage.removeItem(usernameKey);
  localStorage.removeItem(accountTypeKey);
  localStorage.removeItem(nameKey);
}

window.AgriAuth = {
  getUsers: function () {
    return ensureAccounts();
  },

  role: function (auth) {
    let type = "";
    if (auth) type = auth.accountType;
    if (type === "admin") return "admin";
    if (type === "owner" || type === "shop") return "owner";
    if (type === "customer" || type === "farmer") return "customer";
    return "";
  },

  roleLabel: function (type) {
    const role = this.role({ accountType: type });
    if (role === "admin") return "Admin";
    if (role === "owner") return "Shop Owner";
    if (role === "customer") return "Customer";
    return "Account";
  },

  findUser: function (login) {
    const wanted = login.trim().toLowerCase();
    const users = ensureAccounts();
    for (let i = 0; i < users.length; i++) {
      const user = users[i];
      if (user.username.toLowerCase() === wanted ||
          (user.email || "").toLowerCase() === wanted) {
        return user;
      }
    }
    return null;
  },

  saveUser: function (user) {
    if (user.accountType === "admin" || isReservedLogin(user.username) || isReservedLogin(user.email)) {
      return { ok: false, reason: "reserved" };
    }
    const users = ensureAccounts();
    const wantedName = user.username.toLowerCase();
    const wantedEmail = (user.email || "").toLowerCase();
    let taken = false;
    for (let i = 0; i < users.length; i++) {
      const saved = users[i];
      const savedName = saved.username.toLowerCase();
      const savedEmail = (saved.email || "").toLowerCase();
      if (savedName === wantedName || savedEmail === wantedName ||
          (wantedEmail && (savedEmail === wantedEmail || savedName === wantedEmail))) {
        taken = true;
        break;
      }
    }
    if (taken) return { ok: false, reason: "duplicate" };
    users.push(user);
    localStorage.setItem(usersKey, JSON.stringify(users));
    return { ok: true };
  },

  updateProfile: function (username, profile) {
    const auth = this.getAuth();
    const wantedUsername = (username || "").trim().toLowerCase();
    if (!auth.signedIn || auth.username.toLowerCase() !== wantedUsername ||
        (this.role(auth) !== "customer" && this.role(auth) !== "owner")) {
      return { ok: false, reason: "unauthorized" };
    }

    const updatedProfile = {
      fullName: (profile.fullName || "").trim(),
      email: (profile.email || "").trim(),
      phone: (profile.phone || "").trim(),
      address: (profile.address || "").trim(),
      city: (profile.city || "").trim()
    };
    if (Object.keys(updatedProfile).some(function (field) {
      return !updatedProfile[field];
    })) {
      return { ok: false, reason: "required" };
    }

    const users = ensureAccounts();
    let updatedUser = null;
    for (let i = 0; i < users.length; i++) {
      if ((users[i].username || "").toLowerCase() === wantedUsername) {
        updatedUser = users[i];
        break;
      }
    }
    if (!updatedUser) return { ok: false, reason: "not-found" };

    const wantedEmail = updatedProfile.email.toLowerCase();
    const duplicateEmail = users.some(function (user) {
      if ((user.username || "").toLowerCase() === wantedUsername) return false;
      return (user.email || "").toLowerCase() === wantedEmail ||
        (user.username || "").toLowerCase() === wantedEmail;
    });
    if (duplicateEmail) return { ok: false, reason: "duplicate-email" };

    Object.assign(updatedUser, updatedProfile);
    localStorage.setItem(usersKey, JSON.stringify(users));
    this.setAuth(updatedUser, localStorage.getItem(signedInKey) === "true");
    return { ok: true, user: updatedUser };
  },

  setAuth: function (user, remember) {
    clearAuth();
    let store = sessionStorage;
    if (remember) store = localStorage;
    store.setItem(signedInKey, "true");
    store.setItem(usernameKey, user.username);
    store.setItem(accountTypeKey, user.accountType);
    store.setItem(nameKey, user.fullName || user.username);
  },

  getAuth: function () {
    const auth = readSession(sessionStorage) || readSession(localStorage);
    if (auth) {
      const users = ensureAccounts();
      let found = false;
      for (let i = 0; i < users.length; i++) {
        if ((users[i].username || "").toLowerCase() === auth.username.toLowerCase()) {
          found = true;
          break;
        }
      }
      if (!found) {
        clearAuth();
        return {
          signedIn: false,
          username: "",
          accountType: "",
          fullName: ""
        };
      }
    }
    if (auth) return auth;
    return {
      signedIn: false,
      username: "",
      accountType: "",
      fullName: ""
    };
  },

  requireSignedIn: function () {
    if (this.getAuth().signedIn) return true;
    document.documentElement.style.visibility = "hidden";
    window.location.replace("../login/index.html");
    return false;
  },

  requireCustomer: function () {
    const auth = this.getAuth();
    if (auth.signedIn && this.role(auth) === "customer") return true;
    document.documentElement.style.visibility = "hidden";
    const role = this.role(auth);
    let next = "../login/index.html";
    if (role === "admin") next = "../admin/index.html";
    if (role === "owner") next = "../store/index.html";
    window.location.replace(next);
    return false;
  },

  requireOwner: function () {
    const auth = this.getAuth();
    if (auth.signedIn && this.role(auth) === "owner") return true;
    document.documentElement.style.visibility = "hidden";
    const role = this.role(auth);
    let next = "../login/index.html";
    if (role === "admin") next = "../admin/index.html";
    else if (auth.signedIn) next = "../home/index.html";
    window.location.replace(next);
    return false;
  },

  requireAdmin: function () {
    const auth = this.getAuth();
    if (auth.signedIn && this.role(auth) === "admin") return true;
    document.documentElement.style.visibility = "hidden";
    const role = this.role(auth);
    let next = "../login/index.html";
    if (role === "owner") next = "../store/index.html";
    else if (auth.signedIn) next = "../home/index.html";
    window.location.replace(next);
    return false;
  },

  requireStore: function () {
    const auth = this.getAuth();
    const role = this.role(auth);
    if (auth.signedIn && (role === "admin" || role === "owner")) return true;
    document.documentElement.style.visibility = "hidden";
    let next = "../login/index.html";
    if (auth.signedIn) next = "../home/index.html";
    window.location.replace(next);
    return false;
  },

  clearAuth: clearAuth
};
