if ("serviceWorker" in navigator && /^https?:$/.test(window.location.protocol)) {
  navigator.serviceWorker.register("./sw.js").catch(function (error) {
    console.error("Service worker registration failed:", error);
  });
}
