import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { PrismaClient } from '@prisma/client';
import { PrismaClient as AdminPrismaClient } from '@prisma-admin/client';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

const app = express();
const prisma = new PrismaClient();
const adminPrisma = new AdminPrismaClient();

app.use(cors());
app.use(express.json());

// Helper: block creating accounts if both email and phone already exist together on any account type
async function existsAccountWithEmailAndPhone(email?: string | null, phone?: string | null) {
  if (!email || !phone) return { exists: false as const };
  const [admin, user, rider, driver] = await Promise.all([
    adminPrisma.admin.findFirst({ where: { email, phone } }),
    prisma.user.findFirst({ where: { email, phone } }),
    prisma.rider.findFirst({ where: { email, phone } }),
    prisma.driver.findFirst({ where: { email, phone } }),
  ]);
  if (admin) return { exists: true as const, type: 'admin' as const, id: admin.id };
  if (user) return { exists: true as const, type: 'user' as const, id: user.id };
  if (rider) return { exists: true as const, type: 'rider' as const, id: rider.id };
  if (driver) return { exists: true as const, type: 'driver' as const, id: driver.id };
  return { exists: false as const };
}

app.get('/', (_req, res) => {
  res.type('html').send(
    '<!doctype html><html><head><meta charset="utf-8"/><title>Overseer API</title></head>' +
    '<body style="font-family:system-ui,Segoe UI,Arial,sans-serif;padding:24px;">' +
    '<h1>Overseer API is running</h1>' +
    '<p>Try <a href="/health">/health</a> for a quick check.</p>' +
    '<ul>' +
    '<li><code>/users</code></li>' +
    '<li><code>/drivers</code></li>' +
    '<li><code>/trips</code></li>' +
    '<li><code>/payments</code></li>' +
    '<li><code>/metrics</code></li>' +
    '</ul>' +
    '</body></html>'
  );
});

// Current admin profile (requires Bearer token)
app.get('/auth/me', async (req, res) => {
  try {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token) return res.status(401).json({ error: 'missing token' });
    const secret = process.env.JWT_SECRET || 'dev_secret_change_me';
    const payload = jwt.verify(token, secret) as unknown as { sub?: string | number };
    const sub = payload?.sub != null ? Number(payload.sub) : NaN;
    if (!isFinite(sub)) return res.status(401).json({ error: 'invalid token' });
    const me = await adminPrisma.admin.findUnique({ where: { id: sub } });
    if (!me) return res.status(404).json({ error: 'not found' });
    const { passwordHash, ...safe } = me as any;
    res.json(safe);
  } catch (e) {
    res.status(401).json({ error: (e as Error).message });
  }
});

app.patch('/auth/me', async (req, res) => {
  try {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token) return res.status(401).json({ error: 'missing token' });
    const secret = process.env.JWT_SECRET || 'dev_secret_change_me';
    const payload = jwt.verify(token, secret) as unknown as { sub?: string | number };
    const id = payload?.sub != null ? Number(payload.sub) : NaN;
    if (!isFinite(id)) return res.status(401).json({ error: 'invalid token' });
    const { name, phone, address } = req.body as { name?: string; phone?: string; address?: string | null };
    const updated = await adminPrisma.admin.update({ where: { id }, data: { name, phone, address } });
    const { passwordHash, ...safe } = updated as any;
    res.json(safe);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

app.patch('/auth/me/password', async (req, res) => {
  try {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token) return res.status(401).json({ error: 'missing token' });
    const secret = process.env.JWT_SECRET || 'dev_secret_change_me';
    const payload = jwt.verify(token, secret) as unknown as { sub?: string | number };
    const id = payload?.sub != null ? Number(payload.sub) : NaN;
    if (!isFinite(id)) return res.status(401).json({ error: 'invalid token' });
    const { currentPassword, newPassword } = req.body as { currentPassword?: string; newPassword?: string };
    if (!newPassword || newPassword.length < 8) return res.status(400).json({ error: 'invalid new password' });
    const me = await adminPrisma.admin.findUnique({ where: { id } });
    if (!me) return res.status(404).json({ error: 'not found' });
    if (me.passwordHash) {
      if (!currentPassword) return res.status(400).json({ error: 'currentPassword required' });
      const ok = await bcrypt.compare(currentPassword, me.passwordHash);
      if (!ok) return res.status(401).json({ error: 'current password incorrect' });
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await adminPrisma.admin.update({ where: { id }, data: { passwordHash } });
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

app.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    await adminPrisma.$queryRaw`SELECT 1`;
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: (e as Error).message });
  }
});

// Auth: admin login (from Admin DB)
app.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body as { email: string; password: string };
    if (!email || !password) return res.status(400).json({ error: 'email and password are required' });
    const user = await adminPrisma.admin.findUnique({ where: { email } });
    if (!user || user.role !== 'admin' || !user.passwordHash) return res.status(401).json({ error: 'invalid credentials' });
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'invalid credentials' });
    const secret = process.env.JWT_SECRET || 'dev_secret_change_me';
    const token = jwt.sign({ sub: user.id, role: user.role, email: user.email }, secret, { expiresIn: '12h' });
    res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

// Admins (Admin DB)
app.get('/admins', async (_req, res) => {
  try {
    const admins = await adminPrisma.admin.findMany({ orderBy: { id: 'desc' } });
    res.json(admins);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

app.post('/admins', async (req, res) => {
  try {
    const { email, name, phone, status, address, password } = req.body as {
      email: string; name?: string; phone?: string; status?: string; address?: string; password?: string;
    };
    if (!email) return res.status(400).json({ error: 'email is required' });
    // Block duplicate by combined email+phone across all account types
    const dup = await existsAccountWithEmailAndPhone(email, phone);
    if (dup.exists) return res.status(409).json({ error: 'account with same email and phone already exists', conflictWith: dup.type, id: dup.id });
    let passwordHash: string | undefined;
    if (password) passwordHash = await bcrypt.hash(password, 10);
    const admin = await adminPrisma.admin.create({ data: { email, name, phone, status, address, role: 'admin', passwordHash } });
    res.status(201).json(admin);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

app.patch('/admins/:id/status', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body as { status: string };
    if (!id || !status) return res.status(400).json({ error: 'id and status are required' });
    const admin = await adminPrisma.admin.update({ where: { id }, data: { status } });
    res.json(admin);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

app.delete('/admins/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ error: 'id is required' });
    const admin = await adminPrisma.admin.delete({ where: { id } });
    res.json(admin);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

app.patch('/admins/:id/password', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { newPassword } = req.body as { newPassword: string };
    if (!id || !newPassword) return res.status(400).json({ error: 'id and newPassword are required' });
    if (newPassword.length < 8) return res.status(400).json({ error: 'password must be at least 8 characters' });
    const passwordHash = await bcrypt.hash(newPassword, 10);
    const admin = await adminPrisma.admin.update({ where: { id }, data: { passwordHash } });
    res.json({ id: admin.id, ok: true });
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

app.patch('/drivers/:id/location', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { locationLat, locationLng } = req.body as { locationLat?: number; locationLng?: number };
    if (!id || typeof locationLat !== 'number' || typeof locationLng !== 'number') {
      return res.status(400).json({ error: 'id, locationLat and locationLng are required' });
    }
    const driver = await prisma.driver.update({ where: { id }, data: { locationLat, locationLng } });
    res.json(driver);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

app.get('/users', async (_req, res) => {
  try {
    const users = await prisma.user.findMany();
    res.json(users);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

app.get('/metrics', async (_req, res) => {
  try {
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      totalDrivers,
      activeDrivers,
      totalTrips,
      completedTrips,
      cancelledTrips,
      revenueAgg,
      completedDurations,
      tripsLast7d,
      paymentsLast7d,
      statusCounts,
      recentTrips,
      recentUsers,
      recentPayments,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.driver.count(),
      prisma.driver.count({ where: { status: 'active', verified: true } }),
      prisma.trip.count(),
      prisma.trip.count({ where: { status: 'completed' } }),
      prisma.trip.count({ where: { status: 'cancelled' } }),
      prisma.trip.aggregate({ _sum: { amountCents: true }, where: { status: 'completed' } }),
      prisma.trip.findMany({
        where: { status: 'completed', startTime: { not: null }, endTime: { not: null } },
        select: { startTime: true, endTime: true },
      }),
      prisma.trip.findMany({
        where: { createdAt: { gte: weekAgo } },
        select: { createdAt: true },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.payment.findMany({
        where: { createdAt: { gte: weekAgo }, status: 'success' },
        select: { createdAt: true, amountCents: true },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.trip.groupBy({ by: ['status'], _count: { _all: true } }).catch(() => [] as any),
      prisma.trip.findMany({ orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, status: true, createdAt: true, amountCents: true } }),
      prisma.user.findMany({ orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, email: true, createdAt: true } }),
      prisma.payment.findMany({ orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, amountCents: true, status: true, createdAt: true } }),
    ]);

    // avg trip time (minutes)
    const durations = completedDurations
      .map((t) => t.startTime && t.endTime ? (Number(t.endTime) - Number(t.startTime)) / 60000 : null)
      .filter((x): x is number => typeof x === 'number' && isFinite(x));
    const avgTripTime = durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0;

    // cancellation rate
    const cancellationRate = totalTrips ? +( (cancelledTrips / totalTrips) * 100 ).toFixed(1) : 0;

    // driver utilization (simple): percent of verified drivers that are not 'active'
    const busyDrivers = totalDrivers ? totalDrivers - activeDrivers : 0;
    const driverUtilization = totalDrivers ? +( (busyDrivers / totalDrivers) * 100 ).toFixed(1) : 0;

    // weekly trips bucket by day name
    const buckets: Record<string, number> = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = d.toLocaleDateString('en-US', { weekday: 'short' });
      buckets[key] = 0;
    }
    tripsLast7d.forEach((t) => {
      const key = new Date(t.createdAt).toLocaleDateString('en-US', { weekday: 'short' });
      if (key in buckets) buckets[key] += 1;
    });
    const weeklyTrips = Object.entries(buckets).map(([name, trips]) => ({ name, trips }));

    // revenue by day (last 7 days)
    const revBuckets: Record<string, number> = {};
    Object.keys(buckets).forEach((k) => { revBuckets[k] = 0; });
    paymentsLast7d.forEach((p) => {
      const key = new Date(p.createdAt as any).toLocaleDateString('en-US', { weekday: 'short' });
      if (key in revBuckets) revBuckets[key] += p.amountCents ?? 0;
    });
    const revenueByDay = Object.entries(revBuckets).map(([name, revenueCents]) => ({ name, revenueCents }));

    // trip status distribution
    const tripStatusDistribution = Array.isArray(statusCounts)
      ? statusCounts.map((s: any) => ({ status: s.status, count: s._count?._all ?? 0 }))
      : [];

    // recent activity (mix of trips, users, payments)
    const recent: Array<{ type: string; title: string; subtitle?: string; amountCents?: number; createdAt: Date }>= [];
    recentTrips.forEach((t) => recent.push({ type: 'trip', title: `Trip #${t.id} ${t.status}`, amountCents: t.amountCents ?? undefined, createdAt: t.createdAt as any }));
    recentUsers.forEach((u) => recent.push({ type: 'user', title: `New user ${u.email}`, createdAt: u.createdAt as any }));
    recentPayments.forEach((p) => recent.push({ type: 'payment', title: `Payment ${p.status}`, amountCents: p.amountCents, createdAt: p.createdAt as any }));
    recent.sort((a, b) => Number(b.createdAt) - Number(a.createdAt));
    const recentActivity = recent.slice(0, 5).map((r) => ({
      type: r.type,
      title: r.title,
      createdAt: r.createdAt,
      amountCents: r.amountCents ?? null,
    }));

    res.json({
      totalUsers,
      activeDrivers,
      totalTrips,
      revenueCents: revenueAgg._sum.amountCents ?? 0,
      avgTripTime,
      cancellationRate,
      driverUtilization,
      weeklyTrips,
      revenueByDay,
      tripStatusDistribution,
      recentActivity,
    });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

app.post('/users', async (req, res) => {
  try {
    const { email, name, phone, status, trips, address, role } = req.body as {
      email: string;
      name?: string;
      phone?: string;
      status?: string;
      trips?: number;
      address?: string | null;
      role?: string;
    };
    if (!email) {
      return res.status(400).json({ error: 'email is required' });
    }
    const dup = await existsAccountWithEmailAndPhone(email, phone);
    if (dup.exists) return res.status(409).json({ error: 'account with same email and phone already exists', conflictWith: dup.type, id: dup.id });
    const user = await prisma.user.create({
      data: {
        email,
        name,
        phone,
        status,
        trips,
        address,
        role,
      },
    });
    res.status(201).json(user);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

app.patch('/users/:id/status', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body as { status: string };
    if (!id || !status) return res.status(400).json({ error: 'id and status are required' });
    const user = await prisma.user.update({ where: { id }, data: { status } });
    res.json(user);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

app.delete('/users/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ error: 'id is required' });
    const user = await prisma.user.delete({ where: { id } });
    res.json(user);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

// Riders
app.get('/riders', async (_req, res) => {
  try {
    const riders = await prisma.rider.findMany();
    res.json(riders);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

app.post('/riders', async (req, res) => {
  try {
    const { name, phone, email, address, status } = req.body as {
      name: string;
      phone: string;
      email?: string;
      address?: string | null;
      status?: string;
    };
    if (!name || !phone) return res.status(400).json({ error: 'name and phone are required' });
    if (email) {
      const dup = await existsAccountWithEmailAndPhone(email, phone);
      if (dup.exists) return res.status(409).json({ error: 'account with same email and phone already exists', conflictWith: dup.type, id: dup.id });
    }
    const rider = await prisma.rider.create({ data: { name, phone, email, address, status } });
    res.status(201).json(rider);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

app.patch('/riders/:id/status', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body as { status: string };
    if (!id || !status) return res.status(400).json({ error: 'id and status are required' });
    const rider = await prisma.rider.update({ where: { id }, data: { status } });
    res.json(rider);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

app.delete('/riders/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ error: 'id is required' });
    const rider = await prisma.rider.delete({ where: { id } });
    res.json(rider);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

// Drivers
app.get('/drivers', async (_req, res) => {
  try {
    const drivers = await prisma.driver.findMany();
    res.json(drivers);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

app.post('/drivers', async (req, res) => {
  try {
    const { name, phone, email, vehicle, license, status, verified, locationLat, locationLng, currentTrip } = req.body as {
      name: string;
      phone: string;
      email?: string;
      vehicle: string;
      license: string;
      status?: string;
      verified?: boolean;
      locationLat?: number | null;
      locationLng?: number | null;
      currentTrip?: string | null;
    };
    if (!name || !phone || !vehicle || !license) return res.status(400).json({ error: 'name, phone, vehicle, license are required' });
    if (email) {
      const dup = await existsAccountWithEmailAndPhone(email, phone);
      if (dup.exists) return res.status(409).json({ error: 'account with same email and phone already exists', conflictWith: dup.type, id: dup.id });
    }
    const driver = await prisma.driver.create({ data: { name, phone, email, vehicle, license, status, verified, locationLat, locationLng, currentTrip } });
    res.status(201).json(driver);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

app.patch('/drivers/:id/status', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body as { status: string };
    if (!id || !status) return res.status(400).json({ error: 'id and status are required' });
    const driver = await prisma.driver.update({ where: { id }, data: { status } });
    res.json(driver);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

app.patch('/drivers/:id/verify', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { verified } = req.body as { verified: boolean };
    if (!id || typeof verified !== 'boolean') return res.status(400).json({ error: 'id and verified are required' });
    const driver = await prisma.driver.update({ where: { id }, data: { verified } });
    res.json(driver);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

app.delete('/drivers/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ error: 'id is required' });
    const driver = await prisma.driver.delete({ where: { id } });
    res.json(driver);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

// Trips
app.get('/trips', async (_req, res) => {
  try {
    const trips = await prisma.trip.findMany({
      orderBy: { id: 'desc' },
      include: {
        rider: { select: { id: true, name: true, phone: true, email: true } },
        driver: { select: { id: true, name: true, phone: true, vehicle: true } },
      },
    });
    res.json(trips);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

app.post('/trips', async (req, res) => {
  try {
    const { riderId, driverId, fromAddress, toAddress, status, amountCents, startTime, endTime } = req.body as {
      riderId?: number | null;
      driverId?: number | null;
      fromAddress: string;
      toAddress: string;
      status?: string;
      amountCents?: number | null;
      startTime?: string | Date | null;
      endTime?: string | Date | null;
    };
    if (!fromAddress || !toAddress) return res.status(400).json({ error: 'fromAddress and toAddress are required' });
    const trip = await prisma.trip.create({
      data: {
        riderId: riderId ?? null,
        driverId: driverId ?? null,
        fromAddress,
        toAddress,
        status,
        amountCents: amountCents ?? 0,
        startTime: startTime ? new Date(startTime) : null,
        endTime: endTime ? new Date(endTime) : null,
      },
      include: {
        rider: { select: { id: true, name: true } },
        driver: { select: { id: true, name: true } },
      },
    });
    res.status(201).json(trip);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

app.patch('/trips/:id/status', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body as { status: string };
    if (!id || !status) return res.status(400).json({ error: 'id and status are required' });
    const trip = await prisma.trip.update({ where: { id }, data: { status } });
    res.json(trip);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

// Payments
app.get('/payments', async (_req, res) => {
  try {
    const payments = await prisma.payment.findMany({
      orderBy: { id: 'desc' },
      include: { trip: { select: { id: true } } },
    });
    res.json(payments);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

app.post('/payments', async (req, res) => {
  try {
    const { tripId, payerName, amountCents, method, status, reference, proofUrl } = req.body as {
      tripId?: number | null;
      payerName: string;
      amountCents: number;
      method: string;
      status?: string;
      reference?: string | null;
      proofUrl?: string | null;
    };
    if (!payerName || typeof amountCents !== 'number' || !method) {
      return res.status(400).json({ error: 'payerName, amountCents and method are required' });
    }
    const payment = await prisma.payment.create({
      data: { tripId: tripId ?? null, payerName, amountCents, method, status, reference, proofUrl },
      include: { trip: { select: { id: true } } },
    });
    res.status(201).json(payment);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

app.patch('/payments/:id/status', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body as { status: string };
    if (!id || !status) return res.status(400).json({ error: 'id and status are required' });
    const payment = await prisma.payment.update({ where: { id }, data: { status } });
    res.json(payment);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

// Reports
app.post('/reports/build', async (req, res) => {
  try {
    const { type, periodStart, periodEnd, filters } = req.body as {
      type?: string;
      periodStart?: string | Date | null;
      periodEnd?: string | Date | null;
      filters?: Record<string, unknown> | null;
    };
    const reportType = type || 'trip-summary';

    const where: any = {};
    if (periodStart || periodEnd) {
      where.createdAt = {} as any;
      if (periodStart) (where.createdAt as any).gte = new Date(periodStart as any);
      if (periodEnd) (where.createdAt as any).lte = new Date(periodEnd as any);
    }

    const trips = await prisma.trip.findMany({
      where,
      orderBy: { id: 'desc' },
      include: {
        rider: { select: { name: true } },
        driver: { select: { name: true } },
        payments: { select: { method: true, status: true, amountCents: true } },
      },
    });

    const items = trips.map((t) => {
      const firstPayment = t.payments[0];
      return {
        tripId: t.id,
        riderName: t.rider?.name ?? null,
        driverName: t.driver?.name ?? null,
        status: t.status,
        amountCents: t.amountCents ?? 0,
        paymentMethod: firstPayment?.method ?? null,
        paymentStatus: firstPayment?.status ?? null,
      };
    });

    const created = await prisma.$transaction(async (tx) => {
      const report = await tx.report.create({
        data: {
          type: reportType,
          periodStart: periodStart ? new Date(periodStart) : null,
          periodEnd: periodEnd ? new Date(periodEnd) : null,
          filters: (filters as any) ?? undefined,
        },
      });

      if (items.length) {
        // createMany cannot return created rows; we only need to persist
        await tx.reportItem.createMany({
          data: items.map((i) => ({ ...i, reportId: report.id })),
        });
      }

      return report;
    });

    res.status(201).json(created);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

app.get('/reports', async (_req, res) => {
  try {
    const reports = await prisma.report.findMany({
      orderBy: { id: 'desc' },
      include: { _count: { select: { items: true } } as any },
    } as any);
    res.json(reports);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

app.get('/reports/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ error: 'id is required' });
    const report = await prisma.report.findUnique({
      where: { id },
      include: { items: { orderBy: { id: 'asc' } } },
    });
    if (!report) return res.status(404).json({ error: 'report not found' });
    res.json(report);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

app.get('/reports/:id/export', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ error: 'id is required' });
    const report = await prisma.report.findUnique({
      where: { id },
      include: { items: { orderBy: { id: 'asc' } } },
    });
    if (!report) return res.status(404).json({ error: 'report not found' });

    const header = ['tripId', 'riderName', 'driverName', 'status', 'amountCents', 'paymentMethod', 'paymentStatus'];
    const rows = report.items.map((i) => [
      i.tripId ?? '',
      i.riderName ?? '',
      i.driverName ?? '',
      i.status ?? '',
      i.amountCents ?? 0,
      i.paymentMethod ?? '',
      i.paymentStatus ?? '',
    ]);

    const csv = [header, ...rows]
      .map((r) => r.map((v) => {
        const s = String(v);
        return s.includes(',') || s.includes('"') || s.includes('\n') ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(','))
      .join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=report_${id}.csv`);
    res.send(csv);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;
app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
