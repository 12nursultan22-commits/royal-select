// Заставка — один раз за посещение, при перезагрузке страницы не повторяется
try {
  if (sessionStorage.getItem("rsSplash")) document.documentElement.classList.add("no-splash");
  sessionStorage.setItem("rsSplash", "1");
} catch (e) {}
