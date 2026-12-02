const menu = document.getElementById("menu");
const warning = document.getElementById("access-warning");
const loginLink = document.getElementById("login-link");
const registerLink = document.getElementById("register-link");
const accountName = document.getElementById("account-name");
const logoutButton = document.getElementById("logout-btn");

function updateAuthButtons() {
  const auth = AgriAuth.getAuth();
  loginLink.hidden = auth.signedIn;
  registerLink.hidden = auth.signedIn;
  accountName.hidden = !auth.signedIn;
  logoutButton.hidden = !auth.signedIn;

  if (auth.signedIn) {
    accountName.textContent = auth.fullName || auth.username || "Account";
  }
}

updateAuthButtons();

logoutButton.addEventListener("click", function () {
  AgriAuth.clearAuth();
  window.location.href = "../home/index.html";
});

document.getElementById("menu-btn").addEventListener("click", function () {
  menu.classList.toggle("open");
});

document.addEventListener("click", function (event) {
  const link = event.target.closest("a");
  if (!link) return;

  if (menu.contains(link)) menu.classList.remove("open");

  if (link.matches(".protected-link") && !AgriAuth.getAuth().signedIn) {
    event.preventDefault();
    warning.hidden = false;
    document.getElementById("close-access-warning").focus();
  }
});

warning.addEventListener("click", function (event) {
  if (event.target === warning || event.target.closest("#close-access-warning")) {
    warning.hidden = true;
  }
});
