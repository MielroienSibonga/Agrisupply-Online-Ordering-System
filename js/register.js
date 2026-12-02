const registrationForm = document.getElementById("registrationForm");
const password = document.getElementById("password");
const confirmPassword = document.getElementById("confirmPassword");
const formMessage = document.getElementById("formMessage");
const messageTitle = document.getElementById("messageTitle");
const messageDialog = document.getElementById("messageDialog");
const closeMessage = document.getElementById("closeMessage");
let accountCreated = false;

confirmPassword.addEventListener("input", function () {
  confirmPassword.setCustomValidity("");
});

registrationForm.addEventListener("submit", function (event) {
  event.preventDefault();
  accountCreated = false;

  if (password.value !== confirmPassword.value) {
    confirmPassword.setCustomValidity("Passwords do not match.");
    confirmPassword.reportValidity();
    if (window.AgriToast) AgriToast.error("Passwords do not match", "Enter the same password in both password fields.");
    return;
  }

  const username = document.getElementById("username").value.trim();
  const result = AgriAuth.saveUser({
    fullName: document.getElementById("fullName").value.trim(),
    email: document.getElementById("email").value.trim(),
    phone: document.getElementById("phone").value.trim(),
    accountType: document.getElementById("accountType").value,
    address: document.getElementById("address").value.trim(),
    city: document.getElementById("city").value.trim(),
    username: username,
    password: password.value
  });

  if (!result.ok) {
    if (result.reason === "reserved") {
      messageTitle.textContent = "Admin account already exists";
      formMessage.textContent = "The admin account is already set up. Register as a customer or a shop owner, or sign in as admin.";
    } else {
      messageTitle.textContent = "Account already used";
      formMessage.textContent = "That username or email is already registered. Choose another one, or go back and log in.";
    }
    if (window.AgriToast) {
      AgriToast.error(messageTitle.textContent, formMessage.textContent);
    }
    messageDialog.showModal();
    return;
  }

  accountCreated = true;
  messageTitle.textContent = "Account created";
  formMessage.textContent = "Your account is saved on this browser. Continue to sign in.";
  if (window.AgriToast) {
    AgriToast.success("Account created", "Your account is saved. Continue to sign in.");
  }
  messageDialog.showModal();
});

closeMessage.addEventListener("click", function () {
  messageDialog.close();
  if (accountCreated) {
    window.location.href = "../login/index.html?registered=1";
  }
});
