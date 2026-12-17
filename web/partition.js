// Runs in a frame on the main site nested inside the cross-site frame, inside the main site's page
// (A inside B inside A). Chrome partitions such a frame's storage by its top-level site and by its
// cross-site ancestor, so it can't see what the top page stored. Browsers launched with
// ThirdPartyStoragePartitioning disabled (Playwright does) give it the top page's storage. It reports
// what it reads; the top page compares.
(() => {
  const read = (f) => { try { return f(); } catch (e) { return `threw ${e.name}`; } };
  const result = {
    type: 'partition',
    local: read(() => localStorage.getItem('fp-partition')),
    session: read(() => sessionStorage.getItem('fp-partition')),
  };
  try { new BroadcastChannel('fp-partition').postMessage('nested'); } catch { /* no BroadcastChannel */ }
  // The top page is this frame's own origin; nothing else may receive the result.
  top.postMessage(result, location.origin);
})();
