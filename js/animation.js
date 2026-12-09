(() => {
  const root = document.documentElement;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );

  const segmenter =
    typeof Intl.Segmenter === "function"
      ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
      : null;

  function getTextNodes(element) {
    const nodes = [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);

    while (walker.nextNode()) {
      const node = walker.currentNode;

      if (!node.textContent.trim()) continue;
      if (node.parentElement?.closest(".sr-only")) continue;

      nodes.push(node);
    }

    return nodes;
  }

  function addAccessibleCopy(container) {
    if (container.querySelector(":scope > .sr-only")) return;

    const copy = document.createElement("span");
    copy.className = "sr-only";
    copy.textContent = container.textContent.replace(/\s+/g, " ").trim();

    container.prepend(copy);
  }

  function splitText(element, mode, startIndex = 0) {
    let index = startIndex;

    getTextNodes(element).forEach((textNode) => {
      const fragment = document.createDocumentFragment();
      const parts = textNode.textContent.match(/\s+|[^\s]+/gu) || [];

      parts.forEach((part) => {
        if (/^\s+$/u.test(part)) {
          fragment.append(document.createTextNode(" "));
          return;
        }

        const word = document.createElement("span");
        word.className = "letter-word";
        word.setAttribute("aria-hidden", "true");

        if (mode === "words") {
          word.textContent = part;
          word.style.setProperty("--word-index", index++);
        } else {
          const characters = segmenter
            ? [...segmenter.segment(part)].map(({ segment }) => segment)
            : Array.from(part);

          characters.forEach((character) => {
            const char = document.createElement("span");

            char.className = "letter-char";
            char.textContent = character;
            char.style.setProperty("--char-index", index++);

            word.append(char);
          });
        }

        fragment.append(word);
      });

      textNode.replaceWith(fragment);
    });

    return index;
  }

  document.querySelectorAll('[data-animation="title"]').forEach((title) => {
    const lines = title.querySelectorAll(".title-line-inner");
    const targets = lines.length ? [...lines] : [title];

    addAccessibleCopy(title);

    let total = 0;

    targets.forEach((target) => {
      total = splitText(target, "chars", total);
    });

    const step = Math.min(35, Math.max(12, 700 / Math.max(total, 1)));

    title.style.setProperty("--char-step", `${step.toFixed(1)}ms`);
  });

  document
    .querySelectorAll('[data-animation="description"]')
    .forEach((description) => {
      const target =
        description.querySelector(".letter-animation") || description;

      addAccessibleCopy(description);

      const total = splitText(target, "words");
      const step = Math.min(40, Math.max(10, 600 / Math.max(total, 1)));

      description.style.setProperty("--word-step", `${step.toFixed(1)}ms`);
    });

  const staggerGroups = new Map();

  document
    .querySelectorAll(
      '[data-animation="card"], [data-animation="hero-actions"], [data-animation="link"]',
    )
    .forEach((element) => {
      const parent = element.parentElement;

      if (!staggerGroups.has(parent)) staggerGroups.set(parent, []);

      staggerGroups.get(parent).push(element);
    });

  staggerGroups.forEach((elements) => {
    elements.forEach((element, index) => {
      element.style.setProperty(
        "--animation-delay",
        `${Math.min(index * 90, 450)}ms`,
      );
    });
  });

  const animatedElements = [
    ...document.querySelectorAll(
      '[data-animation]:not([data-animation="image"])',
    ),
  ];

  function markRevealed(element) {
    if (element.dataset.animation !== "card") return;

    const onEnd = (event) => {
      if (event.target !== element || event.propertyName !== "transform") {
        return;
      }

      element.classList.add("is-revealed");
      element.removeEventListener("transitionend", onEnd);
    };

    element.addEventListener("transitionend", onEnd);
  }

  function reveal(element) {
    element.classList.add("is-visible");
    markRevealed(element);
  }

  function revealAll() {
    animatedElements.forEach((element) => {
      element.classList.add("is-visible", "is-revealed");
    });
  }

  function startObserver() {
    root.classList.add("animations-ready");

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;

          reveal(entry.target);
          observer.unobserve(entry.target);
        });
      },
      {
        threshold: 0.12,
        rootMargin: "0px 0px -8% 0px",
      },
    );

    animatedElements.forEach((element) => observer.observe(element));
  }

  if (prefersReducedMotion.matches || !("IntersectionObserver" in window)) {
    revealAll();
    return;
  }

  const preloader = document.querySelector("#preloader");

  if (!preloader || document.readyState === "complete") {
    startObserver();
  } else {
    window.addEventListener("load", () => setTimeout(startObserver, 150), {
      once: true,
    });
  }

  prefersReducedMotion.addEventListener?.("change", (event) => {
    if (event.matches) revealAll();
  });
})();
