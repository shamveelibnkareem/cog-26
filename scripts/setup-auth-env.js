const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Resolve path to .env.local
const envFilePath = path.resolve(__dirname, '..', '.env.local');

// 1. Generate 32-byte cryptographically random hex string for AUTH_SECRET
const authSecret = crypto.randomBytes(32).toString('hex');

// 2. Helper to generate secure, unique, and readable passwords
// Avoid visually ambiguous characters (0, O, 1, l, I)
const CHARSET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

function generateReadableToken(length = 8) {
  const bytes = crypto.randomBytes(length);
  let token = '';
  for (let i = 0; i < length; i++) {
    token += CHARSET[bytes[i] % CHARSET.length];
  }
  return token.slice(0, 4) + '-' + token.slice(4);
}

const credentials = {
  AUTH_SECRET: authSecret,
  ADMIN_PASSWORD: `Cog26-Admin-${generateReadableToken(8)}`,
  JUDGE_PASSWORD: `Cog26-Judge-${generateReadableToken(8)}`,
  INVIGILATOR_PASSWORD: `Cog26-Invigilator-${generateReadableToken(8)}`,
  PRIZE_PASSWORD: `Cog26-Prize-${generateReadableToken(8)}`,
  MEDIA_PASSWORD: `Cog26-Media-${generateReadableToken(8)}`,
  ANNOUNCE_PASSWORD: `Cog26-Announce-${generateReadableToken(8)}`,
  TEAM_LEADER_PASSWORD: `Cog26-TeamLeader-${generateReadableToken(8)}`,
};

// Descriptions and portal mapping for display
const portalDescriptions = {
  AUTH_SECRET: { portal: 'Next.js App Secret', desc: 'HMAC-SHA256 Token Signing Secret (32 bytes hex)' },
  ADMIN_PASSWORD: { portal: 'Admin Portal', desc: 'Access to system administration & database controls' },
  JUDGE_PASSWORD: { portal: 'Judges Portal', desc: 'Evaluation and scoring access for event judges' },
  INVIGILATOR_PASSWORD: { portal: 'Invigilator Portal', desc: 'Attendance and event invigilation access' },
  PRIZE_PASSWORD: { portal: 'Prize Team Portal', desc: 'Prize management and award validation' },
  MEDIA_PASSWORD: { portal: 'Media Portal', desc: 'Media coverage, broadcast & gallery access' },
  ANNOUNCE_PASSWORD: { portal: 'Stage Announce Portal', desc: 'Live stage announcements & event callouts' },
  TEAM_LEADER_PASSWORD: { portal: 'Team Leader Portal', desc: 'Team management & participant coordination' },
};

// 3. Read and safely update .env.local
let fileContent = '';
if (fs.existsSync(envFilePath)) {
  fileContent = fs.readFileSync(envFilePath, 'utf8');
}

const lines = fileContent.split(/\r?\n/);
const keysToSet = new Set(Object.keys(credentials));
const updatedLines = [];
const updatedKeys = new Set();

for (const line of lines) {
  const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/);
  if (match) {
    const key = match[1];
    if (keysToSet.has(key)) {
      updatedLines.push(`${key}=${credentials[key]}`);
      updatedKeys.add(key);
      continue;
    }
  }
  updatedLines.push(line);
}

// Any keys not already updated should be appended
const remainingKeys = Object.keys(credentials).filter((k) => !updatedKeys.has(k));
if (remainingKeys.length > 0) {
  // Ensure trailing newline before appending
  if (updatedLines.length > 0 && updatedLines[updatedLines.length - 1].trim() !== '') {
    updatedLines.push('');
  }
  updatedLines.push('# Cryptographic Authentication & RBAC Portal Passwords (Generated)');
  for (const key of remainingKeys) {
    updatedLines.push(`${key}=${credentials[key]}`);
  }
  updatedLines.push('');
}

fs.writeFileSync(envFilePath, updatedLines.join('\n'), 'utf8');

// 4. Output results
console.log('\n========================================================================================');
console.log('  COGNIZIUM \'26 - AUTHENTICATION & PORTAL CREDENTIALS GENERATED SUCCESSFULLY');
console.log('========================================================================================\n');
console.log(`[OK] Safely updated: ${envFilePath}`);
console.log('[OK] Existing Supabase credentials and other environment variables were preserved untouched.\n');

const tableData = Object.entries(credentials).map(([key, value]) => ({
  Portal: portalDescriptions[key].portal,
  'Environment Variable': key,
  'Generated Password / Secret': value,
}));

console.table(tableData);

console.log('----------------------------------------------------------------------------------------');
console.log('NOTE: Save these credentials securely! You can copy and use them to log into each portal.');
console.log('========================================================================================\n');
