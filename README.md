# vpow10.github.io: Pani Grażynka visual aids and widget demo

A static site, served by GitHub Pages at <https://vpow10.github.io/>, for the Zowie AI agent
`dream-team-pro` ("Pani Grażynka", a pickup-order assistant for doz.pl pharmacies). It has two parts:

1. **Visual aids** (`aids/*.html`): small cards that Zowie processes show inside the chat through
   `ui.showVisualAid(url)`. Each card reads its data from the `?data=` query parameter and talks back to the
   chat with `postMessage` (resizing, sending messages when a card button is clicked).
2. **Demo pages**: `index.html` (the floating chat widget) and `embedded.html` (the chat embedded in the
   page). Both are branded for Pani Grażynka and listen to events that the processes send.

No build step, no dependencies: plain HTML, CSS and ES modules.

## Architecture

```mermaid
flowchart LR
  customer([Customer]) --> page[index.html / embedded.html<br/>Zowie Widget or Embedded SDK]
  page <--> zowie[Zowie AI agent<br/>dream-team-pro]
  zowie -- FUNCTION blocks --> api[(doz.pl orders API<br/>ngrok)]
  zowie -- CODE block: GET data --> api
  zowie -- "ui.showVisualAid(aids/*.html?data=…)" --> aid[Visual aid iframe<br/>order / pharmacies / product / cart]
  aid -- "postMessage: visualAidResize,<br/>visualAidSendMessage" --> zowie
  zowie -- "ui.sendEvent(orderPlaced, …)" --> page
```

The source is in [`docs/architecture.mmd`](docs/architecture.mmd).

## Prerequisites

- A modern browser.
- Python 3 (or any static file server) to preview locally.
- Push access to `vpow10/vpow10.github.io`, with GitHub Pages set to deploy from the `main` branch, root folder.

There are no environment variables or secrets. The Zowie chat instance id in `assets/site.js` is a public
widget id, not a credential.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | Widget demo: hero, quick-question tiles, a voice-call button, and a live "your orders" panel fed by process events |
| `embedded.html` | The same agent embedded in the page, with suggestion chips |
| `aids/order.html` | Order card: `status`, `confirmCancel`, `placed` and `cancelled` modes |
| `aids/pharmacies.html` | Pharmacy list with opening hours: `browse` or `choose` mode |
| `aids/product.html` | Product, price, prescription badge and stock per pharmacy |
| `aids/cart.html` | Order summary before confirmation |
| `assets/aid.js`, `assets/aid.css` | Shared helpers and theme for the cards |
| `assets/site.js`, `assets/site.css` | Branding, SDK loading and event handling for the demo pages |
| `.nojekyll` | Tells Pages to serve the files as they are |

## Visual-aid payloads

The processes send the payload as base64url-encoded UTF-8 JSON in `?d=`. The visual-aid URL ends up in the
conversation transcript, so raw status codes (`VOID`, `PENDING`) and contact details shouldn't be readable in
it. Base64 is not encryption. For hand testing, plain URI-encoded JSON in `?data=` also works. The SDK adds
`surface=chat|hello`.

| Card | Payload |
| --- | --- |
| `order.html` | `{ mode, id, status, items: [{ n, q, p }], total, payMethod, payStatus, pharmacy: { name, street, city, phone }, deadline }` |
| `pharmacies.html` | `{ mode: "browse" \| "choose", city, pharmacies: [{ id, name, street, postal, city, phone, accepts, hours: { mo … su } }] }` |
| `product.html` | `{ name, pkg, price, rx, form, substance, city, canOrder, stock: [{ name, street, city, qty }] }` |
| `cart.html` | `{ items: [{ n, q, p, rx }], total, rx, pharmacy: { name, street, city }, customer: { name, email, phone } }` |

Never put the pickup code, the e-prescription code or a PESEL in a payload: URLs end up in logs.

Card buttons send plain chat messages that the process blocks already understand:

| Card | Button | Message sent |
| --- | --- | --- |
| order (`confirmCancel`) | Tak / Nie | "Tak, anuluj" / "Nie, zostawiam" |
| order (`status`) | Anuluj | "Chcę anulować zamówienie {id}" |
| pharmacies (`choose`) | Odbiorę tutaj | "Wybieram {name}" |
| product | Zamów z odbiorem | "Chcę zamówić {name}" |
| cart | Tak / Nie | "Tak, zamawiam" / "Nie, rezygnuję" |

## Events from the processes

The demo pages subscribe with `ZowieWidget.on` / `ZowieEmbedded.on`. All parameters are strings.

| Event | Params | Sent by |
| --- | --- | --- |
| `orderPlaced` | `orderId, total, pharmacy` | Złożenie zamówienia z odbiorem |
| `orderCancelled` | `orderId, refunded` (`"true"` / `"false"`) | Anulowanie zamówienia |
| `orderStatusShown` | `orderId, statusLabel, total, pharmacy` | Status zamówienia |
| `productViewed` | `name, productId` | Dostępność leku |

## Running locally

```bash
python -m http.server 8000
```

Then open:

- <http://localhost:8000/> for the widget demo. Add `?version=staging` to talk to the STAGING draft
  instead of the published agent.
- <http://localhost:8000/embedded.html> for the embedded demo.
- A card with sample data, for example
  `http://localhost:8000/aids/product.html?data=%7B%22name%22%3A%22Apap%22%2C%22price%22%3A11.99%2C%22stock%22%3A%5B%5D%7D`.

## Deploying

Commit and push to `main`. GitHub Pages publishes within about a minute. The processes load the cards from
`https://vpow10.github.io/aids/`, so a card change goes live as soon as Pages deploys, with no Zowie change.

## Troubleshooting

- **The card says "Kryształowa kula na chwilę zmętniała…"**: the `d` / `data` parameter is missing or is
  not valid JSON. Check the CODE block log in the Zowie interaction (`visual aid: …` lines).
- **No card in the chat at all**: the CODE block logs the failed API call (`visual aid: GET … -> 404`).
  The blocks always finish with success, so the conversation goes on without the card.
- **The card is cut off or has a scrollbar**: the page must post `visualAidResize`. `autoResize()` in
  `assets/aid.js` does this; make sure the card calls `mountAid`.
- **The widget doesn't appear on the demo page**: the site must be served over HTTP(S), not opened as
  `file://`. Check that the chat channel has "Deploy widget" (or "Embedded") turned on in Zowie.
- **Demo shows old answers**: you're talking to LIVE. Use `?version=staging` to test unpublished changes.
- **Changes don't show up after a push**: GitHub Pages caches for up to 10 minutes; hard-refresh.
