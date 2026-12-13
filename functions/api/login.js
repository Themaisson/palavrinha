import { querySql, verifyPassword, signToken, json } from "./_shared.js";

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const identifier = String(body.email || body.gamertag || "").trim();
    const password = String(body.password || "");

    if (!identifier || !password) {
      return json({ error: "Informe seu e-mail e senha." }, 400);
    }

    const lower = identifier.toLowerCase();
    const rows = await querySql(
      env,
      `SELECT id, email, gamertag, avatar_url, password_hash, points, played, wins, streak, best_streak
       FROM players
       WHERE email_lower = $1 OR gamertag_lower = $1
       LIMIT 1`,
      [lower]
    );

    if (rows.length === 0) {
      return json({ error: "Conta não encontrada." }, 401);
    }

    const player = rows[0];
    if (!player.password_hash) {
      return json({ error: "Esta conta usa login com Google. Clique em Entrar com Google." }, 401);
    }

    const valid = await verifyPassword(password, player.password_hash);
    if (!valid) {
      return json({ error: "Senha incorreta." }, 401);
    }

    const token = await signToken({ id: player.id, gamertag: player.gamertag }, env);
    const { password_hash, ...user } = player;
    return json({ token, user });
  } catch (err) {
    return json({ error: err.message || "Erro ao entrar." }, 500);
  }
}
