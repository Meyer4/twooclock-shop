(function () {
  try {
    var saved = localStorage.getItem("twoclock.theme");
    var dark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (dark) {
      document.documentElement.classList.add("dark");
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", "#121110");
    }
  } catch (error) {
    return;
  }
})();
