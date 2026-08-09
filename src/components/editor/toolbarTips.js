/** Platform-aware tooltip: "Name (shortcut)" */
export function isApplePlatform() {
  if (typeof navigator === 'undefined') return false
  return /Mac|iPhone|iPod|iPad/.test(navigator.platform) || navigator.userAgent.includes('Mac')
}

export function tip(name, macShortcut, otherShortcut) {
  const shortcut = isApplePlatform() ? macShortcut : otherShortcut
  return shortcut ? `${name} (${shortcut})` : name
}
