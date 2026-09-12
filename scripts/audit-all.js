const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');
const publicDir = path.join(rootDir, 'public');
const pkgPath = path.join(rootDir, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

const allDeps = new Set([
  ...Object.keys(pkg.dependencies || {}),
  ...Object.keys(pkg.devDependencies || {}),
  'react', 'react-dom', 'next',
  'path', 'fs', 'crypto', 'os', 'util', 'events', 'stream', 'http', 'https', 'url', 'buffer'
]);

// 1. Gather all files in src
function getAllFiles(dir, exts = ['.ts', '.tsx', '.js', '.jsx', '.json', '.css']) {
  let results = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const full = path.join(dir, file);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      if (file !== 'node_modules' && file !== '.next') {
        results = results.concat(getAllFiles(full, exts));
      }
    } else {
      if (exts.some(e => file.endsWith(e))) {
        results.push(full);
      }
    }
  }
  return results;
}

const allSrcFiles = getAllFiles(srcDir);
console.log('Total files checked in src:', allSrcFiles.length);

// 2. Check imports
const importRegex = /(?:import\s+(?:[\w*\s{},]*\s+from\s+)?|export\s+[\w*\s{},]*\s+from\s+|require\(\s*)['"]([^'"]+)['"]/g;
const missingImports = [];
const missingPackages = new Set();

function resolveImport(importPath, currentFilePath) {
  if (importPath.startsWith('.')) {
    const base = path.resolve(path.dirname(currentFilePath), importPath);
    return checkExtensions(base);
  } else if (importPath.startsWith('@/')) {
    const relative = importPath.slice(2);
    const base = path.join(srcDir, relative);
    return checkExtensions(base);
  } else {
    // External package
    let pkgName = importPath;
    if (importPath.startsWith('@')) {
      const parts = importPath.split('/');
      pkgName = parts[0] + '/' + parts[1];
    } else {
      pkgName = importPath.split('/')[0];
    }
    if (!allDeps.has(pkgName)) {
      missingPackages.add(pkgName + ' (imported as ' + importPath + ' in ' + path.relative(rootDir, currentFilePath) + ')');
    }
    return true; // Assume package resolution handled by npm
  }
}

function checkExtensions(basePath) {
  const exts = ['', '.ts', '.tsx', '.js', '.jsx', '.json', '.d.ts', '.css'];
  for (const ext of exts) {
    if (fs.existsSync(basePath + ext) && !fs.statSync(basePath + ext).isDirectory()) {
      return true;
    }
  }
  // Check index files
  for (const ext of ['.ts', '.tsx', '.js', '.jsx']) {
    const indexPath = path.join(basePath, 'index' + ext);
    if (fs.existsSync(indexPath) && !fs.statSync(indexPath).isDirectory()) {
      return true;
    }
  }
  return false;
}

for (const file of allSrcFiles) {
  if (file.endsWith('.css') || file.endsWith('.json')) continue;
  const content = fs.readFileSync(file, 'utf8');
  let match;
  while ((match = importRegex.exec(content)) !== null) {
    const target = match[1];
    if (target.endsWith('.css')) continue; // Skip css imports like ./globals.css
    const exists = resolveImport(target, file);
    if (!exists) {
      missingImports.push({
        file: path.relative(rootDir, file),
        target: target
      });
    }
  }
}

// 3. Check public assets
const publicFiles = new Set(fs.existsSync(publicDir) ? fs.readdirSync(publicDir) : []);

// Also gather all sub-files in public recursively
function getAllPublicFiles(dir) {
  let res = [];
  if (!fs.existsSync(dir)) return res;
  for (const item of fs.readdirSync(dir)) {
    const full = path.join(dir, item);
    if (fs.statSync(full).isDirectory()) {
      res = res.concat(getAllPublicFiles(full));
    } else {
      res.push(path.relative(publicDir, full).replace(/\\/g, '/'));
    }
  }
  return res;
}
const allPublicList = new Set(getAllPublicFiles(publicDir));

const assetRegex = /[\"'\`](\/[a-zA-Z0-9_\-\.\/]+\.(?:png|jpg|jpeg|webp|svg|pdf|ico|gif|mp3|wav|mp4|json))[\"'\`]/g;
const missingAssets = new Map();

for (const file of allSrcFiles) {
  const content = fs.readFileSync(file, 'utf8');
  let match;
  while ((match = assetRegex.exec(content)) !== null) {
    const assetPath = match[1];
    if (assetPath.startsWith('/api/')) continue;
    const cleanAsset = assetPath.replace(/^\//, '');
    const inPublic = allPublicList.has(cleanAsset) || fs.existsSync(path.join(publicDir, cleanAsset));
    const inApp = fs.existsSync(path.join(srcDir, 'app', cleanAsset));
    if (!inPublic && !inApp) {
      if (!missingAssets.has(assetPath)) {
        missingAssets.set(assetPath, new Set());
      }
      missingAssets.get(assetPath).add(path.relative(rootDir, file));
    }
  }
}

// 4. Check App Routes
// Gather all routes in src/app
function getAppRoutes(dir, currentRoute = '') {
  let routes = [];
  const items = fs.readdirSync(dir);
  for (const item of items) {
    const full = path.join(dir, item);
    if (fs.statSync(full).isDirectory()) {
      let nextRoute = currentRoute;
      if (item.startsWith('(') && item.endsWith(')')) {
        // Route group, does not affect URL
      } else {
        nextRoute = currentRoute + '/' + item;
      }
      routes = routes.concat(getAppRoutes(full, nextRoute));
    } else if (item === 'page.tsx' || item === 'page.js' || item === 'route.ts' || item === 'route.js') {
      routes.push(currentRoute === '' ? '/' : currentRoute);
    }
  }
  return routes;
}

const appRoutes = new Set(getAppRoutes(path.join(srcDir, 'app')));
console.log('App Routes discovered (' + appRoutes.size + '):', Array.from(appRoutes).sort());

// Search for hardcoded hrefs
const hrefRegex = /href=[\"'](\/[a-zA-Z0-9_\-\/]+)[\"']/g;
const missingRoutes = new Map();

for (const file of allSrcFiles) {
  const content = fs.readFileSync(file, 'utf8');
  let match;
  while ((match = hrefRegex.exec(content)) !== null) {
    const href = match[1];
    if (href.startsWith('/api/')) continue;
    // Check if route exists directly or with dynamic segment like /judge/[eventId]
    let matched = false;
    for (const r of appRoutes) {
      if (r === href) {
        matched = true;
        break;
      }
      // Check dynamic matching like /judge/123 -> /judge/[eventId]
      const rParts = r.split('/');
      const hParts = href.split('/');
      if (rParts.length === hParts.length) {
        let isMatch = true;
        for (let i = 0; i < rParts.length; i++) {
          if (rParts[i].startsWith('[') && rParts[i].endsWith(']')) continue;
          if (rParts[i] !== hParts[i]) {
            isMatch = false;
            break;
          }
        }
        if (isMatch) {
          matched = true;
          break;
        }
      }
    }
    if (!matched) {
      if (!missingRoutes.has(href)) {
        missingRoutes.set(href, new Set());
      }
      missingRoutes.get(href).add(path.relative(rootDir, file));
    }
  }
}

// Output Report
console.log('\n================ AUDIT REPORT ================');

console.log('\n1. MISSING FILE/MODULE IMPORTS:');
if (missingImports.length === 0) {
  console.log('  [PASS] All local imports exist and resolve properly.');
} else {
  missingImports.forEach(m => console.log('  [FAIL]', m.file, '->', m.target));
}

console.log('\n2. MISSING NPM PACKAGES:');
if (missingPackages.size === 0) {
  console.log('  [PASS] All imported packages are installed in package.json.');
} else {
  missingPackages.forEach(p => console.log('  [FAIL]', p));
}

console.log('\n3. MISSING REFERENCED STATIC ASSETS:');
if (missingAssets.size === 0) {
  console.log('  [PASS] All referenced static assets exist.');
} else {
  for (const [asset, files] of missingAssets.entries()) {
    console.log('  [MISSING ASSET]', asset, 'referenced in:');
    files.forEach(f => console.log('    -', f));
  }
}

console.log('\n4. POTENTIALLY BROKEN INTERNAL ROUTE LINKS:');
if (missingRoutes.size === 0) {
  console.log('  [PASS] All internal link targets exist as routes.');
} else {
  for (const [route, files] of missingRoutes.entries()) {
    console.log('  [ROUTE CHECK]', route, 'referenced in:');
    files.forEach(f => console.log('    -', f));
  }
}
console.log('\n==============================================');
