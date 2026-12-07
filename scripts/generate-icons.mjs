import sharp from 'sharp'

const bolt = (scale, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
${bg ? '<rect width="512" height="512" fill="#0B1016"/>' : '<rect width="512" height="512" rx="112" fill="#0B1016"/>'}
<g transform="translate(256 256) scale(${scale}) translate(-256 -256)"><path d="M290 64 150 284h96l-26 164 142-224h-98z" fill="#B9F85A"/></g></svg>`

const out = async (name, size, svg) =>
  sharp(Buffer.from(svg)).resize(size, size).png().toFile(`public/${name}`)

await out('pwa-192.png', 192, bolt(1, false))
await out('pwa-512.png', 512, bolt(1, false))
await out('pwa-maskable-512.png', 512, bolt(0.7, true))
await out('apple-touch-icon.png', 180, bolt(0.8, true))
console.log('icons ok')
