import { querySql, verifyPassword, signToken, json } from "./_shared.js";

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const rawTag = String(body.gamertag || "").trim();
    const password = String(body.password || "");

    if (!rawTag || !password) {
      return json({ error: "Informe sua Gamertag e senha." }, 400);
    }

    const rows = await querySql(
      env,
      `SELECT id, gamertag, password_hash, points, played, wins, streak, best_streak
       FROM players
       WHERE gamertag_lower = $1
       LIMIT 1`,
      [rawTag.toLowerCase()]
    );

    if (rows.length === 0) {
      return json({ error: "Gamertag não encontrada." }, 401);
    }

    const player = rows[0];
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
