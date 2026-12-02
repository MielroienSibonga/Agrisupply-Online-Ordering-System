(function () {
  if (!AgriAuth.requireSignedIn()) return;

  const auth = AgriAuth.getAuth();
  const role = AgriAuth.role(auth);
  if (role !== "customer" && role !== "owner") {
    document.documentElement.style.visibility = "hidden";
    window.location.replace(role === "admin" ? "../admin/index.html" : "../login/index.html");
    return;
  }

  const user = AgriAuth.findUser(auth.username);
  const profileForm = document.getElementById("profileForm");
  const profileMessage = document.getElementById("profileMessage");

  if (!user) {
    profileMessage.textContent = "We couldn't load this account. Sign in again and retry.";
    profileMessage.classList.add("error");
    profileMessage.hidden = false;
    profileForm.querySelectorAll("input, textarea, button").forEach(function (field) {
      field.disabled = true;
    });
    return;
  }

  function initials(name) {
    return (name || user.username)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(function (part) { return part.charAt(0); })
      .join("")
      .toUpperCase();
  }

  function setProfileValues(profile) {
    document.getElementById("profileFullName").value = profile.fullName || "";
    document.getElementById("profileEmail").value = profile.email || "";
    document.getElementById("profilePhone").value = profile.phone || "";
    document.getElementById("profileAddress").value = profile.address || "";
    document.getElementById("profileCity").value = profile.city || "";
    document.getElementById("profileDisplayName").textContent = profile.fullName || profile.username;
    document.getElementById("profileAvatar").textContent = initials(profile.fullName);
    document.getElementById("profileRole").textContent = AgriAuth.roleLabel(profile.accountType);
    document.getElementById("profileUsername").textContent = profile.username;
    document.getElementById("profileAccountType").textContent = AgriAuth.roleLabel(profile.accountType);
  }

  const returnLink = document.getElementById("profileReturnLink");
  if (role === "owner") {
    returnLink.href = "../store/index.html";
    returnLink.innerHTML = 'Back to My Shop <span aria-hidden="true">→</span>';
  } else {
    returnLink.href = "../orders/index.html";
    returnLink.innerHTML = 'View My Orders <span aria-hidden="true">→</span>';
  }

  setProfileValues(user);

  profileForm.addEventListener("submit", function (event) {
    event.preventDefault();
    profileMessage.hidden = true;
    profileMessage.classList.remove("error");

    const result = AgriAuth.updateProfile(auth.username, {
      fullName: document.getElementById("profileFullName").value,
      email: document.getElementById("profileEmail").value,
      phone: document.getElementById("profilePhone").value,
      address: document.getElementById("profileAddress").value,
      city: document.getElementById("profileCity").value
    });

    if (!result.ok) {
      const message = result.reason === "duplicate-email"
        ? "That email address is already associated with another account."
        : "We couldn't save your profile. Check the required fields and try again.";
      profileMessage.textContent = message;
      profileMessage.classList.add("error");
      profileMessage.hidden = false;
      if (window.AgriToast) AgriToast.error("Profile not saved", message);
      return;
    }

    setProfileValues(result.user);
    document.querySelectorAll(".site-user").forEach(function (element) {
      element.textContent = result.user.fullName || result.user.username;
    });
    profileMessage.textContent = "Your profile has been saved in this browser.";
    profileMessage.hidden = false;
    if (window.AgriToast) {
      AgriToast.success("Profile saved", "Your updated details are ready to use.");
    }
  });
})();
