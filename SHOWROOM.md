# Bakes N Blooms TV Showroom

## Open the display

Visit `https://bakesnblooms.in/showroom` in the TV browser, or choose **TV Display** from the storefront header or footer. The route is standalone and can be bookmarked; it does not require a customer account. Local development uses `http://localhost:3000/showroom`.

## Catalogue and playback

The screen reads pages from the public `GET /api/showroom/products?page=1&pageSize=100` endpoint. The Cloudflare Worker queries D1 in display order, only selects products marked available, and returns the public fields needed for the slides: name, description, current/original prices, category, image URLs and size/weight options. It does not include SKU, admin settings, or customer data. If the paginated route is unavailable during a rollout, the screen falls back to the existing public `GET /api/products` catalogue endpoint and applies the same availability and price checks client-side. Products with unusable prices are excluded in the display. Products without images remain in the rotation with an image placeholder.

When weight-specific prices exist, the slide shows the lowest valid priced variant and identifies that variant. A sale price is shown only when the catalogue has a valid original price greater than the selling price. The slide does not infer inventory counts or preorder status; the catalogue currently provides only a boolean available flag.

Slides advance every eight seconds and wrap after a full cycle. The screen preloads at most the next two images and refreshes the catalogue every five minutes. A failed refresh leaves the last successful catalogue on screen and retries after 30 seconds. Newly available products join the remaining rotation; the current slide is retained if it is still eligible.

## TV remote and fullscreen

- Left/Right: previous/next product.
- Enter/OK or Space: pause/resume when a control is not focused.
- Up/Down: reveal and move focus through the controls.
- Escape: leave fullscreen when active; otherwise reveal the display controls and exit option.
- The controls also provide previous/next, pause/resume, restart, fullscreen where exposed by the browser, and exit to the storefront.

Fullscreen is requested only from the **Full Screen** button. Standard and WebKit-prefixed Fullscreen APIs are feature-detected. If the TV browser does not provide a usable API or rejects the request, use its built-in browser fullscreen option. Some TV browsers retain browser chrome even in fullscreen.

Configure the TV's own screensaver, sleep timer, and power-saving settings separately if continuous display is required. A webpage cannot disable those operating-system settings.

## Deploy

No D1 migration or dependency is required. The Worker serves the dedicated paginated API and noindex route; the existing Vite asset build serves the display code.

1. Run `npm run lint`, `npm test`, and `npm run build`.
2. Deploy using the existing `npm run deploy` command, which builds and publishes through Wrangler.
3. On the showroom TV, open `https://bakesnblooms.in/showroom`, choose fullscreen if supported, and verify image loading and the store network connection.

## Hardware verification checklist

Physical Samsung Tizen, LG webOS, Android/Google TV, and other smart-TV hardware was not available during implementation. Test with each target TV browser before relying on the display:

- Open and refresh `/showroom` directly; verify the route does not require storefront navigation.
- Confirm images, prices, product text, and category are legible at the TV's native resolution.
- Leave the display running through several slides and one catalogue refresh; verify it continues without repeating early.
- Disconnect and restore the network; verify the last loaded catalogue remains visible and refresh recovers.
- Use the remote's arrows, Enter/OK, and Back/Escape; ensure browser/system navigation remains available.
- Test the fullscreen button and the browser's own fullscreen option.
- Configure and test the TV's screensaver and sleep settings independently.
