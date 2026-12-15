/**
 * Shared runtime for the Pani Grażynka visual aids.
 *
 * A visual aid is loaded by the Zowie Conversation SDK in an iframe. Its data arrives in the
 * `d` (base64url JSON) or `data` (URI-encoded JSON) query parameter and the SDK appends
 * `surface=chat|hello`.
 * The page talks back to the SDK with window.parent.postMessage.
 */

const params = new URLSearchParams(window.location.search)

/** Surface the SDK renders the aid on: "chat" (text widget) or "hello" (voice mode). */
export const SURFACE = params.get('surface') === 'hello' ? 'hello' : 'chat'

function decodeBase64Url(text) {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/')
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

/**
 * Reads the aid's payload: base64url JSON in `d` (what the processes send, so status codes and
 * contact details are not readable in the transcript), or plain URI-encoded JSON in `data`.
 *
 * @returns The decoded payload, or null when it is missing or malformed
 */
export function readData() {
  const encoded = params.get('d')
  const raw = params.get('data')
  try {
    if (encoded) return JSON.parse(decodeBase64Url(encoded))
    return raw ? JSON.parse(raw) : null
  } catch (error) {
    console.error('Visual aid: cannot parse the payload', error)
    return null
  }
}

function postToSdk(message) {
  if (window.parent !== window) window.parent.postMessage(message, '*')
}

/**
 * Sends text to the conversation as if the customer typed it.
 *
 * @param text - Message text
 */
export function sendMessage(text) {
  postToSdk({ type: 'visualAidSendMessage', text })
}

/**
 * Forwards a custom event to the host page (ZowieWidget.on / ZowieEmbedded.on).
 *
 * @param name - Event name
 * @param eventParams - Flat object of string values
 */
export function sendEvent(name, eventParams = {}) {
  const stringParams = Object.fromEntries(
    Object.entries(eventParams).map(([key, value]) => [key, String(value ?? '')])
  )
  postToSdk({ type: 'visualAidSendEvent', name, params: stringParams })
}

/** Closes the aid; only Hello supports it. */
export function hideAid() {
  postToSdk({ type: 'visualAidHide' })
}

function reportHeight() {
  postToSdk({ type: 'visualAidResize', height: Math.ceil(document.documentElement.scrollHeight) })
}

/** Keeps the iframe height in sync with the content; the chat shows the aid only after the first report. */
export function autoResize() {
  reportHeight()
  new ResizeObserver(reportHeight).observe(document.body)
}

/**
 * Escapes text for safe insertion into HTML.
 *
 * @param value - Any value; null and undefined become ""
 * @returns HTML-safe text
 */
export function esc(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  )
}

const PRICE_FORMAT = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN' })

/**
 * Formats an amount in PLN, Polish style ("19,80 zł").
 *
 * @param amount - Amount in PLN
 * @returns Formatted price, or "" when the amount is not a number
 */
export function formatPrice(amount) {
  return typeof amount === 'number' ? PRICE_FORMAT.format(amount) : ''
}

/**
 * Picks the Polish plural form for a count ("1 apteka", "3 apteki", "5 aptek").
 *
 * @param count - The number
 * @param one - Form for 1
 * @param few - Form for 2–4 (but not 12–14)
 * @param many - Form for everything else
 * @returns The matching form
 */
export function plural(count, one, few, many) {
  if (count === 1) return one
  const lastDigit = count % 10
  const lastTwo = count % 100
  return lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14) ? few : many
}

/**
 * Builds a Google Maps search link for an address.
 *
 * @param parts - Name, street, city…
 * @returns Maps URL
 */
export function mapsUrl(...parts) {
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(parts.join(', '))
}

/**
 * Wires every `[data-say]` button: a click sends its text to the chat and locks the group,
 * so the customer cannot answer twice.
 *
 * @param root - Element to search in
 */
export function bindSayButtons(root = document) {
  root.querySelectorAll('[data-say]').forEach((button) => {
    button.addEventListener('click', () => {
      sendMessage(button.dataset.say)
      if (button.dataset.event) sendEvent(button.dataset.event, JSON.parse(button.dataset.eventParams || '{}'))
      const group = button.closest('[data-say-group]') || root
      group.querySelectorAll('[data-say]').forEach((other) => {
        other.disabled = true
      })
      button.classList.add('is-chosen')
    })
  })
}

/**
 * Renders the aid: applies the surface class, renders the payload or an error card, and starts resizing.
 *
 * @param render - Returns the HTML for a valid payload
 */
export function mountAid(render) {
  document.body.classList.add(`surface-${SURFACE}`)
  const app = document.getElementById('app')
  const data = readData()
  try {
    app.innerHTML = data ? render(data) : errorCard()
  } catch (error) {
    console.error('Visual aid: render failed', error)
    app.innerHTML = errorCard()
  }
  bindSayButtons(app)
  if (SURFACE === 'hello') addHelloClose(app)
  autoResize()
}

function errorCard() {
  return `<div class="card"><p class="muted">🔮 Kryształowa kula na chwilę zmętniała — nie mogę pokazać tej karty.</p></div>`
}

function addHelloClose(app) {
  const close = document.createElement('button')
  close.className = 'hello-close'
  close.type = 'button'
  close.setAttribute('aria-label', 'Zamknij kartę')
  close.textContent = '×'
  close.addEventListener('click', hideAid)
  app.prepend(close)
}
