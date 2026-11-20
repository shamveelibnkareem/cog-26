async function check() {
  const r1 = await fetch('http://localhost:3005/');
  console.log('Homepage status:', r1.status);

  const r2 = await fetch('http://localhost:3005/login/media');
  console.log('/login/media status:', r2.status);

  const text = await r2.text();
  const chunkMatch = text.match(/_next\/static\/chunks\/[^"'\s]+/g);
  console.log('Chunks found in /login/media:', chunkMatch ? chunkMatch.length : 0);
  if (chunkMatch && chunkMatch.length > 0) {
    const chunkRes = await fetch('http://localhost:3005/' + chunkMatch[0]);
    console.log('Sample chunk URL:', chunkMatch[0]);
    console.log('Chunk fetch status:', chunkRes.status);
  }
}
check().catch(console.error);
