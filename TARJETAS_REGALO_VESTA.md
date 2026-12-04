# Tarjetas de regalo VESTA

## Funcionamiento

- El administrador crea la tarjeta desde `/admin` → **Tarjetas de regalo**.
- Define el importe total y el máximo de cuentas que pueden utilizarla.
- Se genera un código aleatorio `VESTA-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX` y un QR que abre `/tarjeta/CODIGO`.
- Escanear el QR solo consulta el estado; no consume cupo.
- En checkout el cliente inicia sesión, marca que sí tiene una tarjeta, introduce o trae precargado el código, lo valida y lo aplica. Si deja marcada la opción sin un código validado, no puede continuar; si no tiene tarjeta, deja la opción desmarcada.
- Cada cuenta puede canjear el mismo código una sola vez. El saldo es compartido entre todas las personas autorizadas.
- El servidor descuenta saldo y cupo en una sola actualización atómica.
- Si el saldo llega a cero o se alcanza `max_uses`, el QR muestra “Este QR ya fue usado”.
- Una compra totalmente cubierta por el regalo se marca como pagada con `payment_method=gift_card`; si queda saldo por pagar, se conserva el método de pago elegido.
- Si la creación del pedido falla o Stripe cancela el pago, el uso y el saldo se restauran.

## Colección MongoDB Atlas: `gift_cards`

Cada documento contiene: `code`, `initial_amount_cents`, `balance_cents`, `max_uses`, `uses_count`, `uses`, `status`, `created_at`, `updated_at`, `created_by`. Los importes se guardan en centavos enteros. Cada elemento de `uses` guarda `customer_id`, `order_number`, `amount_cents` y `redeemed_at`.

## Endpoints

- `POST /api/admin/gift-cards` — crear tarjeta (solo admin).
- `POST /api/gift-cards/validate` — validar tarjeta para el cliente que inició sesión.
- `GET /tarjeta/CODIGO` — ficha pública de estado.
- `GET /qr/tarjeta/CODIGO` — imagen PNG del QR.
