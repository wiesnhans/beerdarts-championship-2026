export function initDropdown(root = document.getElementById("nav") || document) {
  const menus = Array.from(root.querySelectorAll(".dropdown")).map(dropdown => {
    const button = dropdown.querySelector(".dropbtn");
    const content = dropdown.querySelector(".dropdown-content");
    if (!button || !content) {
      throw new Error("Dropdown benötigt einen Button und einen Menübereich.");
    }

    return { dropdown, button, content };
  });

  const closeAll = () => {
    menus.forEach(({ dropdown, button, content }) => {
      dropdown.classList.remove("open");
      button.setAttribute("aria-expanded", "false");
      content.hidden = true;
    });
  };

  menus.forEach(({ dropdown, button, content }) => {
    button.addEventListener("click", () => {
      const shouldOpen = !dropdown.classList.contains("open");
      closeAll();
      if (shouldOpen) {
        dropdown.classList.add("open");
        button.setAttribute("aria-expanded", "true");
        content.hidden = false;
      }
    });

    content.addEventListener("click", event => {
      if (event.target.closest("a")) closeAll();
    });
  });

  document.addEventListener("click", event => {
    if (!root.contains(event.target)) closeAll();
  });

  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    const openMenu = menus.find(({ dropdown }) => dropdown.classList.contains("open"));
    if (!openMenu) return;
    closeAll();
    openMenu.button.focus();
  });
}