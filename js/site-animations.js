(function () {
  if (document.body.dataset.page === "home" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !("IntersectionObserver" in window)) {
    return;
  }

  const revealElements = document.querySelectorAll([
    "main > *",
    ".page > section",
    ".site-footer-inner > *"
  ].join(","));

  if (!revealElements.length) return;

  revealElements.forEach(function (element) {
    const siblingIndex = Array.prototype.indexOf.call(element.parentElement.children, element);
    element.classList.add("site-reveal");
    element.style.setProperty("--site-reveal-delay", Math.min(siblingIndex, 4) * 70 + "ms");
  });
  document.documentElement.classList.add("site-reveal-ready");

  function reveal(element) {
    element.classList.add("is-visible");
    observer.unobserve(element);
  }

  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) reveal(entry.target);
    });
  }, {
    threshold: 0.08,
    rootMargin: "0px 0px -20px 0px"
  });

  revealElements.forEach(function (element) {
    observer.observe(element);
  });

  function revealPassedElements() {
    const revealBoundary = window.innerHeight + 140;
    revealElements.forEach(function (element) {
      if (!element.classList.contains("is-visible") &&
          element.getBoundingClientRect().top < revealBoundary) {
        reveal(element);
      }
    });
  }

  let scrollCheckQueued = false;
  window.addEventListener("scroll", function () {
    if (scrollCheckQueued) return;
    scrollCheckQueued = true;
    window.requestAnimationFrame(function () {
      scrollCheckQueued = false;
      revealPassedElements();
    });
  }, { passive: true });

  revealPassedElements();
})();
