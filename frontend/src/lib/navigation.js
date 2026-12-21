/** Only same-origin absolute paths are accepted as a post-login destination. */
export function safeRedirectPath(from) {
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/'
}
