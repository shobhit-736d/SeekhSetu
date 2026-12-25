(function () {
  try {
    var saved = localStorage.getItem('seekhsetu_theme');
    if (saved === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    } else {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    }
  } catch (_e) {
    document.documentElement.classList.add('light');
  }
})();
