import { querySql, verifyToken, sanitizeAvatar, json } from "./_shared.js";

export async function onRequestPost({ request, env }) {
  try {
    const auth = await verifyToken(request, env);
    if (!auth) {
      return json({ error: "Faça login primeiro." }, 401);
    }

    const body = await request.json();
    const hasAvatar = Object.prototype.hasOwnProperty.call(body, "avatar_url");
    const avatarUrl = hasAvatar ? sanitizeAvatar(body.avatar_url) : undefined;
    const rawTag = body.gamertag !== undefined ? String(body.gamertag).trim() : undefined;

    if (rawTag !== undefined) {
      if (!/^[a-zA-Z0-9_.-]{3,18}$/.test(rawTag)) {
        return json({ error: "Gamertag deve ter 3 a 18 caracteres (letras, números, _ . -)." }, 400);
      }
      const conflict = await querySql(
        env,
        "SELECT id FROM players WHERE gamertag_lower = $1 AND id <> $2 LIMIT 1",
        [rawTag.toLowerCase(), auth.id]
      );
      if (conflict.length > 0) {
        return json({ error: "Essa Gamertag já está em uso!" }, 409);
      }
    }

    const rows = await querySql(
      env,
      `UPDATE players
       SET
         gamertag = COALESCE($1, gamertag),
         gamertag_lower = COALESCE($2, gamertag_lower),
         avatar_url = CASE WHEN $3 THEN $4 ELSE avatar_url END,
         updated_at = now()
       WHERE id = $5
       RETURNING id, email, gamertag, avatar_url, points, played, wins, streak, best_streak`,
      [
        rawTag ?? null,
        rawTag ? rawTag.toLowerCase() : null,
        hasAvatar,
        avatarUrl ?? null,
        auth.id
      ]
    );

    if (rows.length === 0) {
      return json({ error: "Usuário não encontrado." }, 404);
    }

    return json({ user: rows[0] });
  } catch (err) {
    return json({ error: err.message || "Erro ao atualizar perfil." }, 500);
  }
}
