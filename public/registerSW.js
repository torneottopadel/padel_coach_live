// Some 0.6 tabs still request this bootstrap when opening their cached HTML.
if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("/sw.js", { scope: "/", updateViaCache: "none" })
    .then((registration) => registration.update())
    .catch(() => {});
}
