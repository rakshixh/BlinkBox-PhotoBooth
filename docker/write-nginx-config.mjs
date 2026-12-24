import { writeFileSync } from 'node:fs';
import { getSecurityHeaders } from '../securityHeaders.mjs';

// Builds the nginx settings, so the Docker image sends the same security headers as Next.js.
const headers = getSecurityHeaders(true)
  .map(({ key, value }) => `  add_header ${key} "${value}" always;`)
  .join('\n');

writeFileSync(
  process.argv[2],
  `# Build files have a unique name for every version. Everything else is checked for updates.
map $uri $cache_control {
  default "no-cache";
  ~^/_next/static/ "public, max-age=31536000, immutable";
}

server {
  listen 8080;
  root /usr/share/nginx/html;
  server_tokens off;
  absolute_redirect off;
  error_page 404 /404.html;

  gzip on;
  gzip_vary on;
  gzip_types text/css application/javascript text/javascript image/svg+xml application/manifest+json;

${headers}
  add_header Cache-Control $cache_control always;

  location / {
    try_files $uri $uri.html $uri/index.html =404;
  }

  location = / {
    try_files /index.html =404;
  }

  location = /manifest.webmanifest {
    types { }
    default_type application/manifest+json;
  }

  location = /opengraph-image {
    types { }
    default_type image/png;
  }
}
`,
);
