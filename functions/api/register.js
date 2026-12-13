import { querySql, hashPassword, signToken, json } from "./_shared.js";

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const rawTag = String(body.gamertag || "").trim();
    const password = String(body.password || "");

    if (!/^[a-zA-Z0-9_.-]{3,18}$/.test(rawTag)) {
      return json({ error: "Gamertag deve ter 3 a 18 caracteres (letras, números, _ . -)." }, 400);
    }
    if (password.length < 4) {
      return json({ error: "A senha deve ter pelo menos 4 caracteres." }, 400);
    }

    const lower = rawTag.toLowerCase();
    const existing = await querySql(env, "SELECT id FROM players WHERE gamertag_lower = $1 LIMIT 1", [lower]);
    if (existing.length > 0) {
      return json({ error: "Essa Gamertag já está em uso. Escolha outra!" }, 409);
    }

    const passwordHash = await hashPassword(password);
    const localPts = Math.max(0, Math.min(100000, Number(body.points) || 0));
    const localPlayed = Math.max(0, Number(body.played) || 0);
    const localWins = Math.max(0, Number(body.wins) || 0);
    const localStreak = Math.max(0, Number(body.streak) || 0);
    const localBest = Math.max(localStreak, Number(body.best) || 0);

    const rows = await querySql(
      env,
      `INSERT INTO players (gamertag, gamertag_lower, password_hash, points, played, wins, streak, best_streak)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, gamertag, points, played, wins, streak, best_streak`,
      [rawTag, lower, passwordHash, localPts, localPlayed, localWins, localStreak, localBest]
    );

    const user = rows[0];
    const token = await signToken({ id: user.id, gamertag: user.gamertag }, env);
    return json({ token, user }, 201);
  } catch (err) {
    return json({ error: err.message || "Erro ao cadastrar." }, 500);
  }
}
