// Parse a SkillEvaluator JSON report into the handful of fields a badge needs.

export function formatScore(score) {
  const n = Number(score);
  if (!Number.isFinite(n)) return '—';
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export function parseReport(text) {
  let d;
  try {
    d = JSON.parse(text);
  } catch (e) {
    throw new Error('JSON non valido: ' + e.message);
  }
  const qs = Array.isArray(d?.quality_summary) ? d.quality_summary[0] : null;
  if (!qs) {
    throw new Error('nessun quality_summary nel report: usa un report di `quality-check` o `validate`');
  }
  const skill = qs.skill_name || d?.skills?.[0]?.name || '';
  return {
    skill,
    score: qs.overall_score,
    grade: qs.grade,
    skillType: qs.skill_type || '',
    version: d?.version || '',
    overallStatus: d?.overall_status || '',
    publication: d?.publication_status || '',
    count: Array.isArray(d?.quality_summary) ? d.quality_summary.length : 1,
  };
}

export function defaultMessage(grade, score) {
  return `${grade || '?'} ${formatScore(score)}/100`;
}
