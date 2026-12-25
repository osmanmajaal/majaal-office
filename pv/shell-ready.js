/* ===== الشل وصل، فالتطبيق يعرف · THE APP IS TOLD THE SHELL IS THERE =====
   index.html now loads v5-core.js and v5-ui.js as ordinary deferred scripts, in that order, instead of waiting for
   the app bundle to finish and then injecting them one after the other (measured 25 Dec at 390x844: both files were
   already in hand at 1.3s but were not even requested until 8.70s and 10.82s, and the shell did not mount until
   ~15s). This file is the last of the three deferred scripts, so it runs after v5-ui has executed — the only thing
   that was missing is the event the app listens for. It dispatches it, and does nothing else.
   If the shell did not arrive, it does nothing: the inline fallback in index.html still fires 2.5s after the app
   bundle loads and injects the two files the old way. */
(function () {
  try {
    if (typeof window.V5UI !== 'undefined') document.dispatchEvent(new CustomEvent('majaal:late'));
  } catch (e) {}
})();
