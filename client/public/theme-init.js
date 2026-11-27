try {
  var savedScheme = localStorage.getItem('airwise-color-scheme');
  if (savedScheme === 'light' || savedScheme === 'dark') {
    var metaEl = document.querySelector('meta[name="color-scheme"]');
    if (metaEl) metaEl.setAttribute('content', savedScheme);
  }
} catch (err) {
  // Ignore storage access errors in restricted browsing modes
}

