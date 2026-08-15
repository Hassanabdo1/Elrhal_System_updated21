const { db } = require('../db/database');

function requireAuth(req, res, next) {
  const token = req.cookies && req.cookies.sid;
  if (!token) return res.status(401).json({ ok: false, error: 'غير مسجل دخول' });

  const session = db.prepare('SELECT * FROM sessions WHERE token = ?').get(token);
  if (!session) return res.status(401).json({ ok: false, error: 'الجلسة غير صالحة' });

  if (new Date(session.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return res.status(401).json({ ok: false, error: 'انتهت صلاحية الجلسة' });
  }

  req.userId = session.user_id;
  req.username = session.username;
  next();
}

// لازم تُستخدم بعد requireAuth — تتأكد إن المستخدم الحالي أدمن (isAdmin: true) وحسابه مفعّل
function requireAdmin(req, res, next) {
  const row = db.prepare('SELECT data FROM app_state WHERE id = 1').get();
  const data = row ? JSON.parse(row.data) : { users: [] };
  const user = (data.users || []).find(u => u.id === req.userId);

  if (!user || !user.isAdmin || user.active === false) {
    return res.status(403).json({ ok: false, error: 'هذه العملية متاحة لحساب الأدمن فقط' });
  }

  next();
}

module.exports = { requireAuth, requireAdmin };
