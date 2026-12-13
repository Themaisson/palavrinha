import { querySql, isValidEmail, sha256Hex, hashPassword, json } from "./_shared.js";

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const email = String(body.email || "").trim();
    const code = String(body.code || "").trim();
    const newPassword = String(body.newPassword || "");

    if (!isValidEmail(email)) {
      return json({ error: "Informe um e-mail válido." }, 400);
    }
    if (!/^\d{6}$/.test(code)) {
      return json({ error: "O código deve ter 6 dígitos." }, 400);
    }
    if (newPassword.length < 4) {
      return json({ error: "A nova senha deve ter pelo menos 4 caracteres." }, 400);
    }

    const emailLower = email.toLowerCase();
    const codeHash = await sha256Hex(`${emailLower}:${code}`);

    const resets = await querySql(
      env,
      `SELECT id
       FROM password_resets
       WHERE email_lower = $1 AND code_hash = $2 AND used = false AND expires_at > now()
       ORDER BY created_at DESC
       LIMIT 1`,
      [emailLower, codeHash]
    );

    if (resets.length === 0) {
      return json({ error: "Código inválido ou expirado." }, 400);
    }

    const passwordHash = await hashPassword(newPassword);
    await querySql(env, "UPDATE password_resets SET used = true WHERE id = $1", [resets[0].id]);
    await querySql(
      env,
      "UPDATE players SET password_hash = $1, updated_at = now() WHERE email_lower = $2",
      [passwordHash, emailLower]
    );

    return json({ ok: true, message: "Senha alterada com sucesso! Já pode entrar." });
  } catch (err) {
    return json({ error: err.message || "Erro ao redefinir senha." }, 500);
  }
}
