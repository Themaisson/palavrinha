import { json } from "./_shared.js";

export async function onRequestGet({ env }) {
  return json({
    googleClientId: env.GOOGLE_CLIENT_ID || "",
    emailEnabled: Boolean(env.RESEND_API_KEY)
  });
}
