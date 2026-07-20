const sharp = require("sharp");
const path = require("path");

// Generate a simple placeholder icon (512x512)
const size = 512;
const svg = `
<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${size}" height="${size}" fill="#667eea" rx="64"/>
  <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle"
        font-family="Arial, sans-serif" font-size="180" font-weight="bold" fill="white">
    EC
  </text>
</svg>
`;

sharp(Buffer.from(svg))
  .png()
  .toFile(path.join(__dirname, "..", "resources", "icon.png"))
  .then(() => console.log("Placeholder icon created: resources/icon.png"))
  .catch((err) => {
    console.error("Failed to create placeholder icon:", err);
    process.exit(1);
  });
