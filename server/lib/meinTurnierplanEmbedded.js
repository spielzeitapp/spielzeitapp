// Read JSON data only; never execute scripts from the provider page.
function assignedObject(html, variable) {
  const marker = new RegExp(`window\\.${variable}\\s*=\\s*`, 'g');
  const match = marker.exec(html);
  if (!match) return null;
  const start = marker.lastIndex;
  if (html[start] !== '{') return null;
  let depth = 0, inString = false, escaped = false;
  for (let i = start; i < html.length; i++) {
    const ch = html[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) {
      try { return JSON.parse(html.slice(start, i + 1)); } catch { return null; }
    }
  }
  return null;
}

function plainText(value) {
  return value.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

// The compact JSON omits standings that the provider renders in its HTML.
function readCompactGroupRankTables(html, plan) {
  const tables = (plan.groups ?? []).map((_, index) => plan.groupRankTables?.[index] ?? []);
  const cards = html.split(/<div\b[^>]*class="[^"]*\bcp-rank-card-stack\b[^"]*"/i);
  for (const card of cards.slice(1)) {
    const groupIndex = Number(card.match(/activeGroups\.includes\('(\d+)'\)/)?.[1]);
    if (!tables[groupIndex] || tables[groupIndex].some(row => Number(row.gameCount) > 0)) continue;
    const rows = card.split(/<div\b[^>]*role="row"[^>]*class="row\s+cp-rank-row\b[^"]*"/i).slice(1);
    const standings = rows.map(row => {
      const participant = row.match(/filterByTeam\('(\d+)'\)/)?.[1];
      const rank = Number(row.match(/class="cp-rank-main">\s*(\d+)/)?.[1]);
      const gameCount = Number(row.match(/title="common\.tournament\.matches"[^>]*>\s*(\d+)/)?.[1]);
      const points = Number(row.match(/title="common\.tournament\.points"[^>]*>\s*(-?\d+)/)?.[1]);
      const goals = row.match(/title="common\.tournament\.goals"[^>]*>\s*(\d+)\s*:\s*(\d+)/);
      const record = [...row.matchAll(/<div\b[^>]*x-show="\$store\.display\.showWDL"[^>]*>\s*(\d+)\s*<\/div>/g)];
      if (!plan.participants[participant] || !rank || !Number.isInteger(gameCount) ||
          !Number.isInteger(points) || !goals || record.length !== 3) return null;
      const ownGoalCount = Number(goals[1]);
      const opponentGoalCount = Number(goals[2]);
      const [winCount, drawCount, loseCount] = record.map(match => Number(match[1]));
      return { participant, rank, gameCount, points, ownGoalCount, opponentGoalCount,
        goalDifference: ownGoalCount - opponentGoalCount, winCount, drawCount, loseCount };
    });
    if (standings.length && standings.every(Boolean) &&
        new Set(standings.map(row => row.participant)).size === standings.length) {
      tables[groupIndex] = standings;
    }
  }
  return tables;
}

export function extractMeinTurnierplanEmbeddedJson(html, tournamentId) {
  const compact = assignedObject(html, '_cpStadiumData');
  if (compact?.participants) {
    const name = plainText(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
    const pageText = plainText(html);
    const readDuration = (label) => {
      const duration = Number(pageText.match(label)?.[1]);
      return duration > 0 && duration <= 120 ? duration : undefined;
    };
    const duration = readDuration(/Spieldauer\s*:?\s*(\d+)\s*Minuten/i);
    const groupMatchDuration = compact.groupMatchDuration
      ?? readDuration(/Spieldauer (?:in )?(?:der )?(?:Gruppenphase|Vorrunde)\s*:?\s*(\d+)\s*Minuten/i)
      ?? duration;
    const finalMatchDuration = compact.finalMatchDuration
      ?? readDuration(/Spieldauer (?:in )?(?:der )?Finalrunde\s*:?\s*(\d+)\s*Minuten/i)
      ?? duration;
    return { ...compact, name: compact.name || name, groupMatchDuration, finalMatchDuration,
      groupRankTables: readCompactGroupRankTables(html, compact) };
  }
  const state = assignedObject(html, 'preloadedState');
  for (const entry of Object.values(state?.tournaments ?? {})) {
    if (!entry?.data) continue;
    if ([entry.slug, entry.data.slug, entry.data.slugId].includes(tournamentId)) return entry.data;
  }
  return null;
}
