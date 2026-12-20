use jsonwebtoken::{encode, Algorithm, EncodingKey, Header};
use serde::{Deserialize, Serialize};
use serde_json::json;
use worker::*;

const MAX_MESSAGE_CHARS: usize = 1000;
const MAX_HANDLE_CHARS: usize = 30;
const TOKEN_URL: &str = "https://oauth2.googleapis.com/token";
const FCM_SCOPE: &str = "https://www.googleapis.com/auth/firebase.messaging";

#[derive(Deserialize)]
struct MessageRequest {
    content: String,
    #[serde(default)]
    handle: String,
}

#[derive(Serialize)]
struct Claims<'a> {
    iss: &'a str,
    scope: &'a str,
    aud: &'a str,
    iat: u64,
    exp: u64,
}

#[derive(Deserialize)]
struct TokenResponse {
    access_token: String,
}

#[event(fetch)]
async fn fetch(req: Request, env: Env, _ctx: Context) -> Result<Response> {
    if req.path() != "/api/messages" {
        return Response::error("Not Found", 404);
    }
    if req.method() != Method::Post {
        return Response::error("Method Not Allowed", 405);
    }
    handle_message(req, env).await
}

async fn handle_message(mut req: Request, env: Env) -> Result<Response> {
    let Ok(MessageRequest { content, handle }) = req.json().await else {
        return Response::error("Invalid body", 400);
    };
    let content = content.trim();
    if content.is_empty() || content.chars().count() > MAX_MESSAGE_CHARS {
        return Response::error("Invalid message", 400);
    }
    let handle = handle.trim().trim_start_matches('@');
    let valid_handle = handle.len() <= MAX_HANDLE_CHARS
        && handle
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '.');
    if !valid_handle {
        return Response::error("Invalid handle", 400);
    }
    let title = if handle.is_empty() {
        "New message".to_owned()
    } else {
        format!("@{handle}")
    };

    let limiter = env.rate_limiter("GLOBAL_RATE_LIMIT")?;
    if !limiter.limit("global".into()).await?.success {
        return Response::error("Rate limited", 429);
    }

    match send_to_fcm(&env, &title, content).await {
        Ok(()) => Ok(Response::empty()?.with_status(204)),
        Err(error) => {
            console_error!("FCM send failed: {error}");
            Response::error("Delivery failed", 502)
        }
    }
}

async fn send_to_fcm(env: &Env, title: &str, content: &str) -> Result<()> {
    let project_id = env.var("GCP_PROJECT_ID")?.to_string();
    let topic = env.var("FCM_TOPIC")?.to_string();
    let access_token = fetch_access_token(env).await?;

    let body = json!({
        "message": {
            "topic": topic,
            "data": { "title": title, "body": content },
            "android": { "priority": "HIGH" },
        }
    });
    let url = format!("https://fcm.googleapis.com/v1/projects/{project_id}/messages:send");
    let mut response = post_json(&url, &body.to_string(), Some(&access_token)).await?;
    if response.status_code() != 200 {
        let detail = response.text().await.unwrap_or_default();
        return Err(Error::RustError(format!(
            "FCM returned {}: {detail}",
            response.status_code()
        )));
    }
    Ok(())
}

async fn fetch_access_token(env: &Env) -> Result<String> {
    let client_email = env.secret("GCP_CLIENT_EMAIL")?.to_string();
    let private_key = env.secret("GCP_CLIENT_KEY")?.to_string().replace("\\n", "\n");

    let now = Date::now().as_millis() / 1000;
    let claims = Claims {
        iss: &client_email,
        scope: FCM_SCOPE,
        aud: TOKEN_URL,
        iat: now,
        exp: now + 3600,
    };
    let key = EncodingKey::from_rsa_pem(private_key.as_bytes())
        .map_err(|error| Error::RustError(format!("Invalid GCP_CLIENT_KEY: {error}")))?;
    let assertion = encode(&Header::new(Algorithm::RS256), &claims, &key)
        .map_err(|error| Error::RustError(format!("JWT signing failed: {error}")))?;

    let body = json!({
        "grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer",
        "assertion": assertion,
    });
    let mut response = post_json(TOKEN_URL, &body.to_string(), None).await?;
    if response.status_code() != 200 {
        let detail = response.text().await.unwrap_or_default();
        return Err(Error::RustError(format!(
            "Token exchange returned {}: {detail}",
            response.status_code()
        )));
    }
    let TokenResponse { access_token } = response.json().await?;
    Ok(access_token)
}

async fn post_json(url: &str, body: &str, bearer: Option<&str>) -> Result<Response> {
    let headers = Headers::new();
    headers.set("Content-Type", "application/json")?;
    if let Some(token) = bearer {
        headers.set("Authorization", &format!("Bearer {token}"))?;
    }
    let request = Request::new_with_init(
        url,
        RequestInit::new()
            .with_method(Method::Post)
            .with_headers(headers)
            .with_body(Some(body.into())),
    )?;
    Fetch::Request(request).send().await
}
