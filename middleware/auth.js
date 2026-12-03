const crypto = require('crypto');

function getSecret() {
  return process.env.AUTH_SECRET || 'resqnet-hackathon-secret-key';
}

/**
 * Creates a simple signed token (payload.signature) using Node's built-in crypto.
 */
function signToken(user) {
  const payload = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    title: user.title || '',
    teamId: user.teamId || null,
    iat: Date.now()
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64');
  const sig = crypto.createHmac('sha256', getSecret()).update(encoded).digest('hex');
  return encoded + '.' + sig;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const encoded = parts[0];
  const sig = parts[1];
  const expectedSig = crypto.createHmac('sha256', getSecret()).update(encoded).digest('hex');
  if (sig !== expectedSig) return null;

  try {
    return JSON.parse(Buffer.from(encoded, 'base64').toString('utf8'));
  } catch (err) {
    return null;
  }
}

/**
 * Attaches req.user if a valid Bearer token is present, otherwise sets req.user = null.
 */
function optionalAuth(req, res, next) {
  const header = req.headers.authorization || '';
  if (header.indexOf('Bearer ') === 0) {
    const token = header.slice(7).trim();
    req.user = verifyToken(token);
  } else {
    req.user = null;
  }
  next();
}

/**
 * Blocks unauthenticated guests (401) or unauthorized roles (403).
 */
function requireRole(allowedRoles) {
  return function (req, res, next) {
    if (!req.user) {
      return res.status(401).json({ ok: false, error: 'Authentication required.' });
    }
    if (Array.isArray(allowedRoles) && allowedRoles.indexOf(req.user.role) === -1) {
      return res.status(403).json({
        ok: false,
        error: 'Access denied. Required role: ' + allowedRoles.join(' or ') + '.'
      });
    }
    next();
  };
}

module.exports = {
  signToken: signToken,
  verifyToken: verifyToken,
  optionalAuth: optionalAuth,
  requireRole: requireRole
};
