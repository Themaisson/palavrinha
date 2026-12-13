import { querySql, isValidEmail, sha256Hex, json } from "./_shared.js";

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const email = String(body.email || "").trim();

    if (!isValidEmail(email)) {
      return json({ error: "Informe um e-mail válido." }, 400);
    }
    if (!env.RESEND_API_KEY) {
      return json({ error: "Envio de e-mail ainda não configurado no servidor (RESEND_API_KEY)." }, 503);
    }

    const emailLower = email.toLowerCase();
    const users = await querySql(env, "SELECT id, gamertag FROM players WHERE email_lower = $1 LIMIT 1", [emailLower]);

    // Responde sucesso genérico mesmo se não achar, ou avisa? Para jogo casual, avisar claramente ajuda o usuário.
    if (users.length === 0) {
      return json({ error: "Nenhuma conta encontrada com este e-mail." }, 404);
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const codeHash = await sha256Hex(`${emailLower}:${code}`);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    await querySql(
      env,
      "INSERT INTO password_resets (email_lower, code_hash, expires_at) VALUES ($1, $2, $3)",
      [emailLower, codeHash, expiresAt]
    );

    const fromAddr = env.RESEND_FROM || "Palavrinha <onboarding@resend.dev>";
    const mailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${env.RESEND_API_KEY}`
      },
      body: JSON.stringify({
        from: fromAddr,
        to: [email],
        subject: "Seu código de recuperação — Palavrinha",
        html: `
          <div style="font-family: sans-serif; max-width: 420px; margin: auto; padding: 20px; background: #FAF7F2; border-radius: 16px; border: 1px solid #D6D1C7;">
            <h2 style="color: #1E293B; margin-top: 0;">Recuperação de senha</h2>
            <p style="color: #475569; font-size: 14px;">Olá, <strong>@${users[0].gamertag}</strong>! Use o código abaixo no app para criar uma nova senha (válido por 15 minutos):</p>
            <div style="font-size: 28px; font-weight: 800; letter-spacing: 6px; text-align: center; padding: 14px; background: #A7F3D0; color: #064E3B; border-radius: 12px; margin: 16px 0;">
              ${code}
            </div>
            <p style="color: #64748B; font-size: 12px;">Se você não pediu isso, pode ignorar este e-mail.</p>
          </div>
        `
      })
    });

    if (!mailRes.ok) {
      const errData = await mailRes.json().catch(() => ({}));
      return json({ error: errData.message || "Falha ao enviar e-mail de recuperação." }, 502);
    }

    return json({ ok: true, message: "Código enviado para o seu e-mail!" });
  } catch (err) {
    return json({ error: err.message || "Erro ao solicitar recuperação." }, 500);
  }
}
