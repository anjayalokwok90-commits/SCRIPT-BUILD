const AdmZip = require('adm-zip');
const gh = require('../github.config');

const api = 'https://api.github.com';
function assertConfig() {
  for (const [key, value] of Object.entries(gh)) {
    if (!value) throw new Error(`Konfigurasi GitHub ${key} belum diisi.`);
  }
}
async function request(path, options = {}) {
  assertConfig();
  const res = await fetch(`${api}${path}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${gh.token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.headers || {})
    }
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub API ${res.status}: ${body.slice(0, 500)}`);
  }
  return res.status === 204 ? null : res.json();
}
function safeId(userId) {
  return `${Date.now()}-${String(userId).replace(/[^0-9]/g, '').slice(0, 12)}`;
}
async function startBuild({ buffer, fileName, projectType, userId }) {
  assertConfig();
  const buildId = safeId(userId);
  const archivePath = `incoming/${buildId}.zip`;
  const contentPath = `/repos/${gh.owner}/${gh.repo}/contents/${archivePath}`;
  await request(contentPath, {
    method: 'PUT',
    body: JSON.stringify({
      message: `Upload project ${buildId}`,
      content: buffer.toString('base64'),
      branch: gh.branch
    }),
    headers: { 'Content-Type': 'application/json' }
  });

  await request(`/repos/${gh.owner}/${gh.repo}/actions/workflows/${gh.workflow}/dispatches`, {
    method: 'POST',
    body: JSON.stringify({
      ref: gh.branch,
      inputs: {
        project_type: projectType,
        archive_path: archivePath,
        build_id: buildId
      }
    }),
    headers: { 'Content-Type': 'application/json' }
  });

  return { buildId, fileName };
}
async function findRun(buildId) {
  const data = await request(`/repos/${gh.owner}/${gh.repo}/actions/runs?event=workflow_dispatch&per_page=50`);
  // Cocokkan ketat lewat run-name ("Build <buildId>") agar tidak tertukar antar user.
  return (data.workflow_runs || []).find(r => (r.display_title || '').includes(buildId)) || null;
}
async function getBuildStatus(buildId) {
  const run = await findRun(buildId);
  if (!run) return { status: 'queued', conclusion: null };
  return { status: run.status, conclusion: run.conclusion, runId: run.id };
}
async function getLatestApk(buildId) {
  const run = await findRun(buildId);
  if (!run) return null;
  const artifacts = await request(`/repos/${gh.owner}/${gh.repo}/actions/runs/${run.id}/artifacts`);
  const artifact = (artifacts.artifacts || []).find(a => a.name === `apk-${buildId}`);
  if (!artifact) return null;

  const res = await fetch(`${api}/repos/${gh.owner}/${gh.repo}/actions/artifacts/${artifact.id}/zip`, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${gh.token}`,
      'X-GitHub-Api-Version': '2022-11-28'
    },
    redirect: 'follow'
  });
  if (!res.ok) throw new Error(`Gagal mengunduh artifact (${res.status})`);
  const zip = new AdmZip(Buffer.from(await res.arrayBuffer()));
  const entry = zip.getEntries().find(e => e.entryName.toLowerCase().endsWith('.apk') && !e.isDirectory);
  return entry ? entry.getData() : null;
}
module.exports = { startBuild, getBuildStatus, getLatestApk };
