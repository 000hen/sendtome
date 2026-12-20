# sendtome

Anonymous messages, delivered straight to my phone.

A small web page lets anyone write a message (with an optional handle). A Cloudflare Worker validates it and pushes it to an Android app as a notification through Firebase Cloud Messaging.

## Structure

| Path       | What                                                                 |
| ---------- | -------------------------------------------------------------------- |
| `src/`     | Cloudflare Worker in Rust — `POST /api/messages` → FCM               |
| `web/`     | Frontend (React + Vite), served as Worker static assets              |
| `android/` | Android app that subscribes to the FCM topic and shows notifications |

## API

```http
POST /api/messages
Content-Type: application/json

{ "content": "hello", "handle": "someone" }
```

- `content`: required, up to 1000 characters
- `handle`: optional, up to 30 characters of `A-Z a-z 0-9 _ .`

Responses: `204` sent, `400` invalid input, `429` rate limited (20 per minute globally), `502` delivery failed.

## Development

Requirements: Rust, `pnpm`, and `wrangler`.

Set the Google service account secrets used to call FCM:

```sh
wrangler secret put GCP_CLIENT_EMAIL
wrangler secret put GCP_CLIENT_KEY
```

For local development, put them in `.dev.vars` instead. Adjust `GCP_PROJECT_ID`, `FCM_TOPIC` and the route in `wrangler.toml` for your own setup.

```sh
wrangler dev      # run locally
wrangler deploy   # deploy
```

### Android

Add your Firebase `google-services.json` to `android/app/`, then build with Gradle:

```sh
cd android
./gradlew assembleDebug
```

## License

[MIT](LICENSE)
