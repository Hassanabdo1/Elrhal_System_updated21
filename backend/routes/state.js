const express = require('express');
const { db } = require('../db/database');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// GET /api/state — يرجّع كامل بيانات التطبيق (يتطلب تسجيل دخول)
router.get('/', requireAuth, (req, res) => {
  const row = db.prepare('SELECT data FROM app_state WHERE id = 1').get();
  res.json(JSON.parse(row.data));
});

// GET /api/state/export — تصدير نسخة احتياطية كاملة (أدمن فقط)
// يرجّع نفس بيانات التطبيق لكن كملف تحميل جاهز (JSON) بدل عرضه في المتصفح
router.get('/export', requireAuth, requireAdmin, (req, res) => {
  const row = db.prepare('SELECT data FROM app_state WHERE id = 1').get();
  const data = JSON.parse(row.data);

  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `alrahal-backup-${stamp}.json`;

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(JSON.stringify({ exportedAt: new Date().toISOString(), source: 'alrahal-erp', data }, null, 2));
});

// POST /api/state/import — استيراد نسخة احتياطية واستبدال كامل بيانات التطبيق (أدمن فقط)
// يقبل إما الملف اللي رجعه /export (بشكل {exportedAt, source, data}) أو الـ state نفسه مباشرة
router.post('/import', requireAuth, requireAdmin, (req, res) => {
  const body = req.body;
  const incoming = body && typeof body === 'object' && !Array.isArray(body) && body.data && typeof body.data === 'object'
    ? body.data
    : body;

  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
    return res.status(400).json({ ok: false, error: 'صيغة ملف النسخة الاحتياطية غير صحيحة' });
  }

  // حماية: لازم يفضل يوجد على الأقل مستخدم أدمن مفعّل بعد الاستيراد عشان محدش يقفل نفسه بره النظام
  const hasActiveAdmin = Array.isArray(incoming.users) &&
    incoming.users.some(u => u && u.isAdmin && u.active !== false);

  if (!Array.isArray(incoming.users) || !hasActiveAdmin) {
    return res.status(400).json({ ok: false, error: 'الملف لا يحتوي على مستخدم أدمن مفعّل — تم إلغاء الاستيراد لحمايتك' });
  }

  db.prepare('UPDATE app_state SET data = ?, updated_at = ? WHERE id = 1').run(
    JSON.stringify(incoming),
    new Date().toISOString()
  );

  // بعد الاستيراد، اليوزرات ممكن تكون اتغيرت (IDs مختلفة) — فأمان أكتر إننا نلغي كل الجلسات
  // ونطلب تسجيل دخول جديد للجميع بما فيهم الأدمن اللي عمل الاستيراد
  db.prepare('DELETE FROM sessions').run();
  res.clearCookie('sid');

  res.json({ ok: true, relogin: true });
});

// PUT /api/state — يحفظ كامل بيانات التطبيق (يتطلب تسجيل دخول)
router.put('/', requireAuth, (req, res) => {
  const data = req.body;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return res.status(400).json({ ok: false, error: 'صيغة بيانات غير صحيحة' });
  }
  db.prepare('UPDATE app_state SET data = ?, updated_at = ? WHERE id = 1').run(
    JSON.stringify(data),
    new Date().toISOString()
  );
  res.json({ ok: true });
});

module.exports = router;
