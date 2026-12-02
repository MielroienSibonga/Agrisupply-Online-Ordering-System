(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !("IntersectionObserver" in window)) {
    return;
  }

  const revealElements = document.querySelectorAll([
    ".stats .stat",
    ".category-section .section-heading",
    ".category-card",
    ".benefits-section .section-heading",
    ".benefit-card",
    ".steps-section .section-heading",
    ".step-card",
    ".seller-banner > *",
    ".about-section > *"
  ].join(","));

  if (!revealElements.length) return;

  revealElements.forEach(function (element) {
    const siblingIndex = Array.prototype.indexOf.call(element.parentElement.children, element);
    element.classList.add("home-reveal");
    element.style.setProperty("--home-reveal-delay", Math.min(siblingIndex, 4) * 90 + "ms");
  });
  document.documentElement.classList.add("home-reveal-ready");

  function reveal(element) {
    element.classList.add("is-visible");
    observer.unobserve(element);
  }

  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      reveal(entry.target);
    });
  }, {
    threshold: 0.12,
    rootMargin: "0px 0px -24px 0px"
  });

  revealElements.forEach(function (element) {
    observer.observe(element);
  });

  function revealPassedElements() {
    const revealBoundary = window.innerHeight + 160;
    revealElements.forEach(function (element) {
      if (element.classList.contains("is-visible")) return;
      if (element.getBoundingClientRect().top < revealBoundary) reveal(element);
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
