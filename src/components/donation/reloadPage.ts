/** Its own module so tests can observe it. Only ever called from a button press:
 * nothing reloads the page automatically, so there is no reload loop. */
export function reloadPage() {
  window.location.reload()
}
