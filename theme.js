/* theme.js: adds the background switch to the navbar and remembers the choice in this browser.
   Load it at the end of the page, after the other scripts.
   Add the attribute data-default="light" to its script tag if the page should start white when nothing was chosen yet. */
(function () {
  var KEY = "acgTheme", fallback = (document.currentScript && document.currentScript.getAttribute("data-default")) || "dark", theme = fallback;
  try { theme = localStorage.getItem(KEY) || fallback; } catch (e) {}
  function apply(t) {
    document.body.classList.toggle("light", t === "light");
    var b = document.getElementById("themeBtn");
    if (b) b.setAttribute("aria-checked", t === "light");
  }
  function init() {
    var b = document.getElementById("themeBtn");
    if (!b) {                                              // the switch sits next to the navbar links
      var bar = document.querySelector(".topbar .container-xl");
      if (!bar) return;
      b = document.createElement("button");
      b.id = "themeBtn"; b.type = "button"; b.className = "theme-sw"; b.setAttribute("role", "switch"); b.title = "Change background";
      b.innerHTML = '<i class="bi bi-moon-stars-fill"></i><i class="bi bi-sun-fill"></i><span class="knob"></span>';
      bar.appendChild(b);
    }
    b.onclick = function () {
      theme = theme === "light" ? "dark" : "light"; apply(theme);
      try { localStorage.setItem(KEY, theme); } catch (e) {}
    };
    apply(theme);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();