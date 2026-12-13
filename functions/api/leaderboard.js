import { querySql, json } from "./_shared.js";

export async function onRequestGet({ env }) {
  try {
    const players = await querySql(
      env,
      `SELECT gamertag, avatar_url, points, wins, played, best_streak
       FROM players
       ORDER BY points DESC, wins DESC, updated_at ASC
       LIMIT 50`
    );
    return json({ players });
  } catch (err) {
    return json({ error: err.message || "Erro ao carregar o Rank Geral." }, 500);
  }
}
