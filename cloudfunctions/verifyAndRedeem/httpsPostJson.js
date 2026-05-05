/**
 * 与仓库 `cloudfunctions/utils/httpsPostJson.js` 保持一致；须放在本函数目录内以便上传部署。
 */
const http = require('http');
const https = require('https');
const { URL } = require('url');

function httpsPostJson(urlStr, bodyObjOrString, extraHeaders = {}) {
  const urlStrTrim = String(urlStr || '').trim();
  if (!urlStrTrim) {
    return Promise.reject(new Error('empty url'));
  }
  const u = new URL(urlStrTrim);
  const isHttps = u.protocol === 'https:';
  const lib = isHttps ? https : http;
  const body =
    typeof bodyObjOrString === 'string'
      ? Buffer.from(bodyObjOrString, 'utf8')
      : Buffer.from(JSON.stringify(bodyObjOrString || {}), 'utf8');
  const port = u.port || (isHttps ? 443 : 80);
  const path = `${u.pathname || '/'}${u.search || ''}`;

  return new Promise((resolve, reject) => {
    const req = lib.request(
      {
        hostname: u.hostname,
        port,
        path: path || '/',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': body.length,
          ...extraHeaders
        },
        timeout: 10000
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          resolve({
            statusCode: res.statusCode || 0,
            body: text.slice(0, 2000)
          });
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('timeout'));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

module.exports = { httpsPostJson };
