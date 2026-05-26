# CipherChat

CipherChat is an educational end-to-end encrypted chat prototype. It has a React + TypeScript frontend, a Spring Boot backend, PostgreSQL storage, JWT auth, WebSocket/STOMP realtime events, multi-device support, group chats, identity verification, and encrypted local message storage in the browser.

Important: this is a learning project, not production security software. It has not been audited.

## What It Does

- Registers users and browser devices.
- Generates device encryption keys in the browser.
- Stores private keys locally in IndexedDB.
- Sends encrypted messages as one envelope per recipient device.
- Stores only ciphertext and metadata on the backend.
- Supports direct chats and group chats.
- Supports group avatars, adding members, leaving groups, and realtime group membership updates.
- Shows identity verification as Verified / Unverified.
- Uses WebSocket/STOMP to deliver new messages, read receipts, deletes, profile changes, and conversation updates.
- Supports encrypted message history restore through a per-user history key.

## Tech Stack

| Layer | Tech |
|---|---|
| Frontend | React 18, TypeScript, Vite |
| Frontend storage | IndexedDB via `idb` |
| Client crypto | `libsodium-wrappers-sumo` |
| State | Zustand |
| HTTP | Axios |
| Realtime | STOMP over SockJS |
| Backend | Spring Boot 3, Java 21 |
| Security | Spring Security, JWT |
| Database | PostgreSQL |
| Migrations | Flyway |
| ORM | Spring Data JPA / Hibernate |
| Tests | Vitest, JUnit 5, Testcontainers |
| Local deploy | Docker Compose |

## Running With Docker

Requirements:

- Docker
- Docker Compose

```bash
docker compose up --build
```

Services:

- Frontend: http://localhost:5173
- Backend: http://localhost:8080
- PostgreSQL: localhost:5433

## Running Locally

Start PostgreSQL:

```bash
docker compose up postgres -d
```

When you use only the Docker PostgreSQL service from your host machine, connect to `localhost:5433`. Inside Docker Compose, the backend still connects to `postgres:5432`.

Run backend:

```bash
cd backend
./mvnw spring-boot:run
```

On Windows PowerShell:

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

Run frontend:

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server runs on http://localhost:3000 and proxies `/api` and `/ws` to the backend.

## Tests

Frontend:

```bash
cd frontend
npm test
npm run build
```

Backend unit tests:

```bash
cd backend
./mvnw test
```

Backend integration tests use Testcontainers, so Docker must be running.

## Environment Variables

Backend:

| Variable | Purpose |
|---|---|
| `SPRING_DATASOURCE_URL` | PostgreSQL JDBC URL |
| `SPRING_DATASOURCE_USERNAME` | DB user |
| `SPRING_DATASOURCE_PASSWORD` | DB password |
| `CIPHERCHAT_JWT_SECRET` | JWT signing secret |
| `CIPHERCHAT_ACCESS_TOKEN_MINUTES` | Access token lifetime |
| `CIPHERCHAT_REFRESH_TOKEN_DAYS` | Refresh token lifetime |
| `CIPHERCHAT_CORS_ALLOWED_ORIGINS` | Allowed frontend origins |
| `CIPHERCHAT_MAIL_ENABLED` | Enable email sending |
| `CIPHERCHAT_MAIL_FROM` | Sender address for device codes |

Frontend dev uses the proxy in `vite.config.ts`. Docker uses `frontend/nginx.conf` to proxy API and WebSocket traffic.

## Security Model

The server should not see plaintext message content.

The browser:

- Generates private keys.
- Keeps private keys in IndexedDB.
- Encrypts messages before sending them.
- Decrypts received envelopes locally.

The backend:

- Authenticates users.
- Stores public device keys.
- Stores encrypted message envelopes.
- Routes realtime events.
- Tracks delivery/read/delete state.
- Does not decrypt message bodies.

## Current Encryption Flow

For each outgoing message, the sender:

1. Loads its local X25519 private key from IndexedDB.
2. Asks the backend for the active public keys of all conversation members' devices.
3. For each recipient device, derives a shared secret using X25519 Diffie-Hellman.
4. Turns that shared secret into an encryption key with an HMAC-SHA256 based HKDF-like step.
5. Encrypts the plaintext with ChaCha20-Poly1305.
6. Sends one encrypted envelope per recipient device to the backend.
7. Also creates history envelopes encrypted to each user's history key, used for new-device history restore.

The backend stores each envelope with:

- sender user/device id
- recipient user/device id
- nonce
- ciphertext
- algorithm name
- timestamps and read/delivery state

The recipient browser receives an envelope over WebSocket or syncs pending envelopes over HTTP, derives the same shared key with its private key and the sender public key, decrypts locally, and saves the plaintext only in local IndexedDB.

## Identity Verification

Verification is about trust, not about turning encryption on or off.

Messages are encrypted even when a contact is unverified. Verification means the user compared a safety number/fingerprint with the other person through a trusted channel and marked that identity as trusted.

In direct chats the UI shows Verified / Unverified. In groups, the members list shows which members are verified.

## Important Limitations

- This project is educational and unaudited.
- It is not Signal Protocol compatible.
- Browser private keys can be stolen by XSS or malicious browser extensions.
- The backend can still see metadata such as users, devices, conversations, timestamps, and envelope routing.
- Identity verification is currently user-level, not a full per-device trust graph.
- File messages are embedded as encrypted data URLs and limited by frontend size checks.
- New-device history restore depends on a password-derived history key.

## Future Improvements

- Per-device verification UI.
- Stronger group safety state.
- Key transparency or server-auditable key history.
- Better encrypted file attachments.
- Push notifications without plaintext.
- Strict CSP and XSS hardening.
- Better mobile gestures and accessibility.
- External security review.
