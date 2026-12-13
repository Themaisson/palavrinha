import { querySql, verifyToken, json } from "./_shared.js";

export async function onRequestPost({ request, env }) {
  try {
    const auth = await verifyToken(request, env);
    if (!auth) {
      return json({ error: "Sessão expirada. Faça login novamente." }, 401);
    }

    const body = await request.json();
    const earned = Math.max(0, Math.min(3000, Math.round(Number(body.earned) || 0)));
    const won = Boolean(body.won);

    const rows = await querySql(
      env,
      `UPDATE players
       SET
         points = points + $1,
         played = played + 1,
         wins = wins + $2,
         streak = CASE WHEN $3 THEN streak + 1 ELSE 0 END,
         best_streak = GREATEST(best_streak, CASE WHEN $3 THEN streak + 1 ELSE 0 END),
         updated_at = now()
       WHERE id = $4
       RETURNING id, email, gamertag, avatar_url, points, played, wins, streak, best_streak`,
      [earned, won ? 1 : 0, won, auth.id]
    );

    if (rows.length === 0) {
      return json({ error: "Jogador não encontrado." }, 404);
    }

    return json({ user: rows[0] });
  } catch (err) {
    return json({ error: err.message || "Erro ao salvar pontuação." }, 500);
  }
}
