# Naranja Truck

Build a production-ready Progressive Web App (PWA) in Spanish called "Naranja Truck" — a juice truck ordering app with a digital wallet and a loyalty stamp program.

TECH STACK: React + Vite + Tailwind CSS, Supabase (PostgreSQL, Auth email magic-link, Row Level Security, database functions for all money/stamp logic). Installable PWA with manifest + service worker; offline-first: cache the menu for offline viewing, queue cart actions and sync when back online. Mobile-first, bottom navigation bar on mobile.

DESIGN SYSTEM:
- Primary orange #FF8C42, leaf green #2E933C (success/stamps/promos), cream background #FFF8F0, charcoal text #1F2430, white cards, 12px radius, soft shadows
- Font: Nunito (rounded, friendly). Sentence case everywhere. No gradients. Light mode only.
- Style: warm, fresh, neighborhood juice truck. Currency COP formatted as $ 4.000.

AUTH: Supabase email magic-link (passwordless). On first login ask name + phone. users table has role: 'cliente' | 'conductor' | 'admin' (set manually via Supabase). Entry via QR: URL param ?camion=01 (single truck, just store it on the order).

DATABASE (Supabase):
- products(id, name, category, size_1, price_1, size_2, price_2, is_juice, has_promo)
- vitamins(id, name, dose_price)
- orders(id, user_id, truck_id, status, total, payment_method, created_at)
- order_items(id, order_id, product_id, product_name, size, vitamins text[], quantity, unit_price, subtotal)
- recharges(id, user_id, amount, status, created_at)
- stamp_counters(user_id, count)

SEED DATA — insert exactly this menu:
JUGOS (is_juice=true): Naranja 10oz 4000 / 14oz 6000; Zanahoria 10oz 5000 / 14oz 7000; Combinado 10oz 5000 / 14oz 7000; Con todos los poderes único 20000 (has_promo=true).
COMIDAS 3000: Empanada, Pastel, Papa rellena, Arepa de huevo, Arepa boyacense, Almojábana.
BEBIDAS: Coca-Cola 1500ml 8000 & 400ml 4000 (two product rows); Pony Malta 400ml 4000; Gatorade 500ml 5000; Sporade 500ml 4000; Agua 600ml 2500; Agua con gas 600ml 3500; Agua saborizada 600ml 3500; Vive 100 350ml 3500; Speed 250ml 2500; Electrolit 600ml 5000; Quatro 400ml 3500; Jugo Hit 600ml 4000; Postobón 1500ml 6000.
SNACKS: Gala 3000, Gansito 3000, Chocoso 3000, Festival 2000, Club Social 1500, Club Social integral 1500, Bocadillo combinado 1500, Bocadillo veleño 1000, Bombombum 800, Maní sal 4000, Maní tradicional 4000, Maní dulce 4000, Maní uvas 4000.
VITAMINS (dose_price 2000 each, except Tarrito rojo 1000): Vitacerebrina, Gingoviloba, Todo en uno, Meromacho, Vitafer, 180, Shilaji, Vino nutricional, Multicelular, Defensis, Complejo B, Tarrito rojo.

CORE BUSINESS LOGIC (ALL money and stamp logic MUST be server-side in Supabase database functions/RLS — never computed only on the client):
1. WALLET BALANCE: computed as (sum of recharges with status='aprobada') minus (sum of orders with status in ('pedido','entregado') and payment_method='saldo'). Expose via a DB function get_balance(user_id). Never store an editable balance column.
2. JUICE BUILDER: for is_juice products show size toggle (size_1/size_2 with prices) and vitamin multi-select chips (each adds dose_price), quantity stepper, live price preview = (size_price + sum(selected vitamins)) * qty.
3. STAMPS & PROMO: DB function confirm_order handles this atomically. For every confirmed unit of "Con todos los poderes": if stamp_counters.count >= 5 before the purchase, that unit gets 50% off (unit_price = price*0.5, rounded) and count decreases by 5; otherwise count increases by 1. Stamps never expire. One counter per user.
4. CHECKOUT: two payment methods: 'saldo' (validate balance server-side, reject if insufficient) and 'efectivo' (no balance check; driver confirms on delivery). On confirm: create order + items in one transaction, set status='pedido', run confirm_order stamp logic, recompute balance.
5. RECHARGE: wallet page has a recharge form (amount) that creates a recharge with status='pendiente'. Admin sees pending recharges and approves with one tap (sets 'aprobada') — balance updates automatically via the computed function.

PAGES:
1. /menu — 4 category tabs (Jugos, Comidas, Bebidas, Snacks), product cards (name + prices), tapping a juice opens the Builder as a bottom sheet.
2. Builder sheet — size toggle, vitamin chips, quantity, live price, "Agregar al pedido".
3. FLOATING CART BAR — sticky bottom bar on all menu screens showing item count + running total; tap opens cart.
4. /carrito — line items (edit qty, remove), discount lines labeled "Promo 6.º al 50%", totals, payment method selector (Saldo / Efectivo), confirm button.
5. /billetera — balance card, 5-dot stamp progress ("Todos los poderes: 6.º al 50%"), recharge form, order history list.
6. /admin (role=admin) — pending recharges approve/reject, today's orders with totals, simple sales summary, product price editor.
7. /conductor (role=conductor) — list of orders with status='pedido', mark as 'entregado' with one tap.

ACCEPTANCE CRITERIA:
- Stamp and balance logic lives ONLY in Supabase DB functions; client cannot manipulate it
- Installs as PWA on Android and iOS; menu viewable offline
- First contentful paint < 3s on 4G
- Entire UI in Spanish, COP currency formatting

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/002c1f91-f529-455c-a296-f9f4c9ce9d72).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
