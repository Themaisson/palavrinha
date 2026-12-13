import { querySql, signToken, sanitizeAvatar, json } from "./_shared.js";

function makeBaseTag(name, email) {
  const raw = (name || email.split("@")[0] || "Jogador")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_.-]/g, "");
  return (raw.slice(0, 14) || "Jogador").padEnd(3, "0");
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.GOOGLE_CLIENT_ID) {
      return json({ error: "Login com Google ainda não configurado (GOOGLE_CLIENT_ID)." }, 503);
    }

    const body = await request.json();
    const credential = String(body.credential || "").trim();
    if (!credential) {
      return json({ error: "Token do Google ausente." }, 400);
    }

    // Valida o ID Token diretamente com o endpoint oficial do Google
    const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (!verifyRes.ok) {
      return json({ error: "Token do Google inválido ou expirado." }, 401);
    }
    const g = await verifyRes.json();

    if (g.aud !== env.GOOGLE_CLIENT_ID) {
      return json({ error: "Client ID do Google não confere." }, 401);
    }
    if (g.email_verified !== "true" || !g.email) {
      return json({ error: "E-mail do Google não verificado." }, 401);
    }

    const email = g.email;
    const emailLower = email.toLowerCase();
    const googleId = String(g.sub);
    const googlePicture = sanitizeAvatar(g.picture);

    // Procura conta existente por google_id ou email_lower
    const existing = await querySql(
      env,
      `SELECT id, email, gamertag, avatar_url, google_id, points, played, wins, streak, best_streak
       FROM players
       WHERE google_id = $1 OR email_lower = $2
       LIMIT 1`,
      [googleId, emailLower]
    );

    let user;
    if (existing.length > 0) {
      user = existing[0];
      // Vincula google_id e foto do Google caso ainda não tenha
      if (!user.google_id || !user.avatar_url) {
        const updated = await querySql(
          env,
          `UPDATE players
           SET google_id = COALESCE(google_id, $1),
               avatar_url = COALESCE(avatar_url, $2),
               updated_at = now()
           WHERE id = $3
           RETURNING id, email, gamertag, avatar_url, points, played, wins, streak, best_streak`,
          [googleId, googlePicture, user.id]
        );
        user = updated[0];
      }
    } else {
      // Gera uma gamertag única para o novo usuário Google
      let baseTag = makeBaseTag(g.given_name || g.name, email);
      let candidate = baseTag;
      for (let i = 0; i < 6; i++) {
        const check = await querySql(env, "SELECT id FROM players WHERE gamertag_lower = $1 LIMIT 1", [candidate.toLowerCase()]);
        if (check.length === 0) break;
        candidate = `${baseTag.slice(0, 13)}${Math.floor(10 + Math.random() * 89)}`;
      }

      const localPts = Math.max(0, Math.min(100000, Number(body.points) || 0));
      const localPlayed = Math.max(0, Number(body.played) || 0);
      const localWins = Math.max(0, Number(body.wins) || 0);
      const localStreak = Math.max(0, Number(body.streak) || 0);
      const localBest = Math.max(localStreak, Number(body.best) || 0);

      const inserted = await querySql(
        env,
        `INSERT INTO players (email, email_lower, google_id, gamertag, gamertag_lower, avatar_url, points, played, wins, streak, best_streak)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         RETURNING id, email, gamertag, avatar_url, points, played, wins, streak, best_streak`,
        [email, emailLower, googleId, candidate, candidate.toLowerCase(), googlePicture, localPts, localPlayed, localWins, localStreak, localBest]
      );
      user = inserted[0];
    }

    const token = await signToken({ id: user.id, gamertag: user.gamertag }, env);
    return json({ token, user });
  } catch (err) {
    return json({ error: err.message || "Erro ao autenticar com Google." }, 500);
  }
}
