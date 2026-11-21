function parseJwtPayload(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) {
      base64 += '=';
    }
    return JSON.parse(Buffer.from(base64, 'base64').toString('utf8'));
  } catch (e) {
    return null;
  }
}

function oldParseJwtPayload(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch (e) {
    return { error: e.message };
  }
}

const sampleJwt = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI3MTQ4OTRhZi0xNGIwLTQ1MjktYTc0ZC1jZGI2OTdjNjAwYTciLCJvcmdhbml6YXRpb25JZCI6Im9yZ18xNzk0NzM5NzQ2OTA1X2FwODJpbyIsInJvbGUiOiJPUkdBTklaQVRJT05fT1dORVIiLCJpc1N1cGVyQWRtaW4iOmZhbHNlLCJpYXQiOjE3OTUwOTM4MzYsImV4cCI6MTc5NTY5ODYzNn0.E6KPqWzO7qZEh4DRgo6rZsxwZWeVxA_cuPAZ8sELhUA";

console.log('old:', oldParseJwtPayload(sampleJwt));
console.log('new:', parseJwtPayload(sampleJwt));
