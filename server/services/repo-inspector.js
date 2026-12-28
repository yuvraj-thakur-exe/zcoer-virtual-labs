/**
 * Phase 1: Official github.com/virtual-labs Repo Inspector & Ajv Descriptor Validator
 * Reads directly from cloned repos/platform/ and repos/experiments/
 */
const fs = require('fs');
const path = require('path');
const Ajv = require('ajv');
const addFormats = require('ajv-formats');
const config = require('../config');

const SCHEMA_PATH = path.join(
  config.reposDir,
  'platform',
  'ph3-lab-mgmt',
  'validation',
  'schemas',
  'labDescSchema.json'
);

let compiledValidator = null;

function getDescriptorValidator() {
  if (compiledValidator) return compiledValidator;
  const ajv = new Ajv({ allErrors: true, strict: false });
  addFormats(ajv);
  const schemaRaw = fs.readFileSync(SCHEMA_PATH, 'utf8');
  const schema = JSON.parse(schemaRaw);
  compiledValidator = ajv.compile(schema);
  return compiledValidator;
}

function validateDescriptor(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, errors: [{ path: '$', message: 'Descriptor must be a JSON object.' }] };
  }
  const validate = getDescriptorValidator();
  const valid = validate(payload);
  const errors = (validate.errors || []).map((err) => ({
    path: err.instancePath || '$',
    keyword: err.keyword,
    message: err.message
  }));
  return {
    valid: Boolean(valid),
    schemaSource: 'repos/platform/ph3-lab-mgmt/validation/schemas/labDescSchema.json',
    errors
  };
}

function listClonedRepos() {
  const result = { platform: [], experiments: [] };
  ['platform', 'experiments'].forEach((group) => {
    const dir = path.join(config.reposDir, group);
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory());
    result[group] = entries.map((d) => {
      const repoPath = path.join(dir, d.name);
      const hasPkg = fs.existsSync(path.join(repoPath, 'package.json'));
      const hasSim = fs.existsSync(path.join(repoPath, 'simulation', 'index.html'));
      const hasOldSim = fs.existsSync(path.join(repoPath, 'simulation', 'index(old).html'));
      return {
        name: d.name,
        group,
        path: `repos/${group}/${d.name}`,
        hasPackageJson: hasPkg,
        hasSimulationIndex: hasSim,
        hasStandaloneOldSim: hasOldSim
      };
    });
  });
  return result;
}

function resolveSafeRepoPath(group, repoName, relPath = '') {
  if (!['platform', 'experiments'].includes(group)) {
    throw new Error('Invalid repo group. Allowed: platform, experiments.');
  }
  if (!repoName || !/^[a-zA-Z0-9._-]+$/.test(repoName)) {
    throw new Error('Invalid repository name.');
  }
  const repoRoot = path.resolve(config.reposDir, group, repoName);
  if (!fs.existsSync(repoRoot)) {
    const err = new Error(`Repository not found: ${group}/${repoName}`);
    err.statusCode = 404;
    throw err;
  }
  const target = path.resolve(repoRoot, relPath || '.');
  if (target !== repoRoot && !target.startsWith(repoRoot + path.sep)) {
    const err = new Error('Path traversal blocked.');
    err.statusCode = 403;
    throw err;
  }
  return { repoRoot, target };
}

function getRepoTree(group, repoName, maxEntries = 180) {
  const { repoRoot } = resolveSafeRepoPath(group, repoName);
  const items = [];

  function walk(curr, depth) {
    if (items.length >= maxEntries || depth > 4) return;
    const entries = fs.readdirSync(curr, { withFileTypes: true });
    for (const ent of entries) {
      if (items.length >= maxEntries) break;
      if (ent.name === 'node_modules' || ent.name === '.git' || ent.name.startsWith('.') || /^credentials.*\.json$/i.test(ent.name)) continue;
      const full = path.join(curr, ent.name);
      const rel = path.relative(repoRoot, full).replace(/\\/g, '/');
      items.push({
        path: rel,
        type: ent.isDirectory() ? 'dir' : 'file',
        size: ent.isFile() ? fs.statSync(full).size : 0
      });
      if (ent.isDirectory()) walk(full, depth + 1);
    }
  }

  walk(repoRoot, 0);
  return items;
}

function readRepoFile(group, repoName, relPath) {
  const cleanRel = String(relPath || '').replace(/\\/g, '/');
  if (/(^|\/)\.|^credentials.*\.json$/i.test(cleanRel) || /\/credentials[^/]*\.json$/i.test(cleanRel)) {
    const err = new Error('Access to sensitive or hidden files is forbidden.');
    err.statusCode = 403;
    throw err;
  }
  const { target } = resolveSafeRepoPath(group, repoName, relPath);
  if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    const err = new Error('File not found.');
    err.statusCode = 404;
    throw err;
  }
  const stat = fs.statSync(target);
  if (stat.size > 160 * 1024) {
    return {
      path: relPath,
      size: stat.size,
      truncated: true,
      content: fs.readFileSync(target, 'utf8').slice(0, 60000)
    };
  }
  return {
    path: relPath,
    size: stat.size,
    truncated: false,
    content: fs.readFileSync(target, 'utf8')
  };
}

function buildPhase3Scaffold({ slug, title, department, author }) {
  const cleanSlug = String(slug || 'exp-custom-zcoer')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const expTitle = String(title || 'ZCOER Custom Experiment');
  const dept = String(department || 'Computer Engineering');
  const dev = String(author || 'ZCOER Faculty / Student Developer');

  return {
    slug: cleanSlug,
    templateBase: 'repos/platform/ph3-exp-template (quiz-free ZCOER profile)',
    files: {
      'README.md': `# ${expTitle}\n\n- **Department:** ${dept}\n- **Developer:** ${dev}\n- **Institute:** Zeal College of Engineering & Research (ZCOER), Pune\n`,
      'experiment/aim.md': `### Aim of the Experiment\n\nTo study and simulate **${expTitle}** under the **${dept}** curriculum at ZCOER Pune.\n`,
      'experiment/theory.md': `### Theoretical Background\n\nDocument the governing equations, engineering assumptions, and expected outcomes for **${expTitle}**.\n`,
      'experiment/procedure.md': `### Step-by-Step Procedure\n\n1. Configure simulation parameters in \`experiment/simulation/index.html\`.\n2. Run the simulation and record measurements.\n3. Export the ZCOER observation report.\n`,
      'experiment/references.md': `### References\n\n- SPPU / ZCOER Practical Syllabus (${dept})\n- MoE Virtual Labs (https://github.com/virtual-labs)\n`,
      'experiment/simulation/index.html': `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>${expTitle}</title>\n</head>\n<body>\n  <h1>${expTitle}</h1>\n  <div id="sim-root">Simulation Mount</div>\n</body>\n</html>\n`
    }
  };
}

module.exports = {
  validateDescriptor,
  listClonedRepos,
  getRepoTree,
  readRepoFile,
  buildPhase3Scaffold
};
