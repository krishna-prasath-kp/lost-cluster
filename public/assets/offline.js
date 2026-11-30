// Lets the 404 page appear even when the network is gone.
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {
    // Offline support is a bonus; ignore browsers that refuse it.
  });
}
