const fs = require('node:fs');
const path = require('node:path');

function readEnvFile(envPath) {
  const vars = {};
  if (!fs.existsSync(envPath)) return vars;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    vars[key] = val;
  }
  return vars;
}

function inlineApiBaseUrlPlugin({ types: t }) {
  const envPath = path.resolve(__dirname, '.env');
  const fileEnv = readEnvFile(envPath);
  const apiBaseUrl = process.env.API_BASE_URL || fileEnv.API_BASE_URL || '';

  return {
    name: 'wellflow-inline-env',
    visitor: {
      MemberExpression(nodePath) {
        if (
          nodePath.matchesPattern('process.env.API_BASE_URL') &&
          !nodePath.parentPath.isAssignmentExpression({ left: nodePath.node })
        ) {
          nodePath.replaceWith(t.stringLiteral(apiBaseUrl));
        }
      },
    },
  };
}

module.exports = function (api) {
  const envPath = path.resolve(__dirname, '.env');
  api.cache.using(() =>
    fs.existsSync(envPath) ? String(fs.statSync(envPath).mtimeMs) : 'none',
  );

  return {
    presets: ['module:@react-native/babel-preset'],
    plugins: [inlineApiBaseUrlPlugin],
  };
};
