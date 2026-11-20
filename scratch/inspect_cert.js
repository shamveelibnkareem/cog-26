const tls = require('tls');

const socket = tls.connect(443, 'api.festize.com', { servername: 'api.festize.com' }, () => {
  const cert = socket.getPeerCertificate(true);
  console.log('Server Certificate Subject:', cert.subject);
  console.log('Server Certificate Issuer:', cert.issuer);
  console.log('Valid from:', cert.valid_from, 'to:', cert.valid_to);
  
  // Inspect issuer chain
  let current = cert;
  let depth = 0;
  while (current.issuerCertificate && current.issuerCertificate !== current && depth < 5) {
    depth++;
    current = current.issuerCertificate;
    console.log(`Chain depth ${depth} Subject:`, current.subject);
    console.log(`Chain depth ${depth} Issuer:`, current.issuer);
  }
  socket.end();
});

socket.on('error', (err) => {
  console.log('Socket error:', err.message);
});
