/** The upload library is about a quarter of the home page's JavaScript and is
 * only needed to submit, so it is its own chunk, loaded on demand. */
export const loadUploader = () => import('@vercel/blob/client')
