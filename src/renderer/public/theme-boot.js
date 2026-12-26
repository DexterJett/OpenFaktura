;(function () {
  try {
    var stored = localStorage.getItem('openfaktura.theme')
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    var dark = stored === 'dark' || (stored !== 'light' && prefersDark)
    if (dark) {
      document.documentElement.classList.add('dark')
    }
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
  } catch (error) {
    // Theme bootstrap must never block rendering.
  }
})()
