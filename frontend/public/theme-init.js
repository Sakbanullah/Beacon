// Apply the stored theme before first paint without an inline script.
try {
  const stored = JSON.parse(localStorage.getItem('beacon.settings') || '{}')
  const theme = ['light', 'dark', 'system'].includes(stored.theme) ? stored.theme : 'dark'
  const dark =
    theme === 'dark' ||
    (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
} catch {
  document.documentElement.classList.add('dark')
}
