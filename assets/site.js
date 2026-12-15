/**
 * Demo page logic: loads the Zowie Widget or Embedded chat with Pani Grażynka branding and
 * reacts to the custom events her processes send (ui.sendEvent / visualAidSendEvent).
 */

const INSTANCE_ID = '331b123390214805a6d51112cbe3f85f'
const SCRIPT_HOST = 'https://eu1.chat.getzowie.com/web'

/** `?version=staging` opens the STAGING draft of the AI agent; anything else opens LIVE. */
const VERSION_TYPE = new URLSearchParams(location.search).get('version') === 'staging' ? 'STAGING' : 'PRODUCTION'

const asset = (path) => new URL(`assets/${path}`, document.baseURI).href

/** Branding shared by the Widget and the Embedded chat. */
export const BRANDING = {
  title: 'Pani Grażynka · Apteka DOZ',
  primaryColor: '#4a2d7a',
  fontColor: 'white',
  userMessageBackgroundColor: '#e85a0c',
  avatarImageUrls: { aiAgent: asset('grazynka.svg') },
  voiceBlobColor: '#f5c46b',
  versionType: VERSION_TYPE,
}

const EVENT_HANDLERS = {
  orderPlaced: (p) => {
    upsertOrder(p.orderId, { status: 'Nowe', total: p.total, pharmacy: p.pharmacy })
    toast(`✨ Zamówienie ${p.orderId} złożone — ${p.total} zł do zapłaty w aptece`)
  },
  orderCancelled: (p) => {
    upsertOrder(p.orderId, { status: 'Anulowane' })
    toast(p.refunded === 'true' ?`💸 ${p.orderId} anulowane, zwrot w drodze` : `🧾 ${p.orderId} anulowane, nic nie pobrano`)
  },
  orderStatusShown: (p) => upsertOrder(p.orderId, { status: p.statusLabel, total: p.total, pharmacy: p.pharmacy }),
  productViewed: (p) => toast(`🔮 Wyrocznia sprawdziła: ${p.name}`),
}

/**
 * Registers handlers for the custom events of the processes on a Zowie SDK object.
 *
 * @param sdk - window.ZowieWidget or window.ZowieEmbedded
 */
export function listenToProcessEvents(sdk) {
  Object.entries(EVENT_HANDLERS).forEach(([name, handler]) => {
    sdk.on(name, (params) => {
      console.info('Zowie event', name, params)
      try {
        handler(params || {})
      } catch (error) {
        console.error(`Handling the "${name}" event failed`, error)
      }
    })
  })
}

/**
 * Loads a Zowie SDK entry script, then calls `onReady`.
 *
 * @param entry - "chat-widget/zowie-widget-entry.js" or "chat-embedded/zowie-embedded-entry.js"
 * @param onReady - Called once the script is loaded
 */
export function loadZowie(entry, onReady) {
  const script = document.createElement('script')
  script.type = 'module'
  script.src = `${SCRIPT_HOST}/${entry}`
  script.onload = onReady
  script.onerror = () => {
    console.error('Zowie script failed to load', script.src)
    toast('Nie udało się wczytać czatu — sprawdź połączenie.')
  }
  document.body.appendChild(script)
}

export { INSTANCE_ID }

const orders = new Map()

function upsertOrder(orderId, changes) {
  if (!orderId) return
  orders.set(orderId, { ...(orders.get(orderId) || {}), ...changes })
  renderOrders()
}

function renderOrders() {
  const list = document.getElementById('live-orders')
  if (!list) return
  list.replaceChildren(
    ...[...orders.entries()].map(([id, o]) => {
      const li = document.createElement('li')
      const strong = document.createElement('strong')
      strong.textContent = id
      const details = document.createElement('span')
      details.textContent = [o.status, o.total ? `${o.total} zł` : '', o.pharmacy].filter(Boolean).join(' · ')
      li.append(strong, details)
      return li
    })
  )
  document.getElementById('live-orders-empty')?.toggleAttribute('hidden', orders.size > 0)
}

/**
 * Shows a short notification announced to screen readers.
 *
 * @param text - Notification text
 */
export function toast(text) {
  const region = document.getElementById('toasts')
  if (!region) return
  const item = document.createElement('div')
  item.className = 'toast'
  item.textContent = text
  region.append(item)
  setTimeout(() => item.remove(), 6000)
}
