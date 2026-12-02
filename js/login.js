const password = document.getElementById("password");
const registerTab = document.getElementById("registerTab");
const accountPrompt = document.getElementById("accountPrompt");
const loginForm = document.getElementById("loginForm");
const registrationPrompt = document.getElementById("registrationPrompt");
const loginMessage = document.getElementById("loginMessage");

document.getElementById("togglePassword").addEventListener("click", function () {
  if (password.type === "password") {
    password.type = "text";
  } else {
    password.type = "password";
  }
});

document.querySelector(".account-types").addEventListener("click", function (event) {
  const selected = event.target.closest(".type-btn");
  if (!selected) return;

  const buttons = document.querySelectorAll(".type-btn");
  for (let i = 0; i < buttons.length; i++) {
    const button = buttons[i];
    button.classList.toggle("active", button === selected);
  }
});

function showLoginMessage(text, success) {
  loginMessage.textContent = text;
  loginMessage.classList.toggle("form-success", success);
  loginMessage.hidden = false;
}

if (new URLSearchParams(window.location.search).get("registered") === "1") {
  showLoginMessage("Account created. Sign in with your new username and password.", true);
  if (window.AgriToast) {
    AgriToast.success("Account created", "Your account is ready. Sign in with your username and password.");
  }
}

function openRegistrationPage(event) {
  event.preventDefault();
  registrationPrompt.showModal();
}

registerTab.addEventListener("click", function (event) {
  openRegistrationPage(event);
});
accountPrompt.addEventListener("click", function (event) {
  if (event.target.closest("#accountAction")) {
    openRegistrationPage(event);
  }
});

document.getElementById("cancelRegistration").addEventListener("click", function () {
  registrationPrompt.close();
});

document.getElementById("confirmRegistration").addEventListener("click", function () {
  window.location.href = "../register/index.html";
});

loginForm.addEventListener("input", function () {
  if (!loginMessage.classList.contains("form-success")) {
    loginMessage.hidden = true;
  }
});

loginForm.addEventListener("submit", function (event) {
  event.preventDefault();
  const username = document.getElementById("username").value.trim();
  const accountType = document.querySelector(".type-btn.active").dataset.type;
  const user = AgriAuth.findUser(username);
  const selectedRole = AgriAuth.role({ accountType: accountType });
  let userRole = "";
  if (user) userRole = AgriAuth.role(user);

  if (!user || user.password !== password.value) {
    const message = "The username or password is incorrect. Register first if you do not have an account.";
    showLoginMessage(message, false);
    if (window.AgriToast) AgriToast.error("Unable to sign in", message);
    return;
  }

  if (userRole !== selectedRole) {
    const message = "This account is a " + AgriAuth.roleLabel(user.accountType) + " account. Choose that account type to sign in.";
    showLoginMessage(message, false);
    if (window.AgriToast) AgriToast.warning("Wrong account type", message);
    return;
  }

  AgriAuth.setAuth(user, document.getElementById("remember").checked);
  if (userRole === "admin") {
    window.location.href = "../admin/index.html";
  } else if (userRole === "owner") {
    window.location.href = "../store/index.html";
  } else {
    window.location.href = "../home/index.html";
  }
});
