const target = process.env.FOUNDATION_API_ORIGIN ?? 'https://localhost:7044';

module.exports = Object.fromEntries(
  ['/api/**', '/connect/**', '/identity/**', '/.well-known/**', '/signin-oidc', '/identity-assets/**', '/portal/**'].map((path) => [
    path, { target, secure: true },
  ]),
);
