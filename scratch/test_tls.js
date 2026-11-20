// Test TLS verification without NODE_TLS_REJECT_UNAUTHORIZED=0
const fs = require('fs');

async function checkTls() {
  console.log('Testing connection to api.festize.com with system CA (strict TLS)...');
  console.log('NODE_TLS_REJECT_UNAUTHORIZED is:', process.env.NODE_TLS_REJECT_UNAUTHORIZED || 'NOT SET (Strict TLS)');
  
  try {
    const res = await fetch('https://api.festize.com/api/v1/fests/cfxp46bzgklw7rd/categories');
    console.log('HTTPS connection successful! Status:', res.status, res.statusText);
  } catch (err) {
    console.error('HTTPS connection failed:', err.message);
    if (err.cause) console.error('Cause:', err.cause);
  }
}

checkTls();
