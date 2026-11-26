import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';

interface QrOperatorRecord {
  id: string;
  name: string;
  role: string;
  shift: string;
  badgeNumber?: string;
  avatarColor?: string;
  pin: string;
}

interface QrAuthSession {
  challengeId: string;
  nonce: string;
  code: string;
  createdAt: number;
  expiresAt: number;
  status: 'PENDING' | 'SCANNED' | 'APPROVED' | 'EXPIRED' | 'REJECTED';
  suggestedOperatorId?: string;
  operators: QrOperatorRecord[];
  approvedOperatorId?: string;
  approvedOperatorName?: string;
  deviceLabel?: string;
  approvedAt?: number;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const SESSION_TTL_MS = 3 * 60 * 1000; // 3 minutes per QR challenge

const sessions = new Map<string, QrAuthSession>();
const desktopSockets = new Map<string, Set<WebSocket>>();

function sanitizeOperators(ops: QrOperatorRecord[]) {
  return ops.map(({ id, name, role, shift, badgeNumber, avatarColor }) => ({
    id,
    name,
    role,
    shift,
    badgeNumber,
    avatarColor,
  }));
}

function broadcastToDesktop(challengeId: string, payload: Record<string, unknown>) {
  const clients = desktopSockets.get(challengeId);
  if (!clients || clients.size === 0) return;
  const serialized = JSON.stringify(payload);
  for (const ws of clients) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(serialized);
    }
  }
}

// Cleanup expired QR challenges periodically
setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions.entries()) {
    if (now > session.expiresAt + 60_000) {
      sessions.delete(id);
      desktopSockets.delete(id);
    }
  }
}, 30_000);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Create a new QR authentication challenge for the desktop terminal
  app.post('/api/qr-auth/session', (req, res) => {
    const body = req.body as {
      suggestedOperatorId?: string;
      operators?: QrOperatorRecord[];
    };

    const operators = Array.isArray(body?.operators) ? body.operators : [];
    if (operators.length === 0) {
      res.status(400).json({ error: 'Operators list is required to issue QR challenge.' });
      return;
    }

    const challengeId = crypto.randomBytes(10).toString('hex');
    const nonce = crypto.randomBytes(8).toString('hex');
    const code = `FX-${crypto.randomInt(1000, 9999)}`;
    const now = Date.now();

    const session: QrAuthSession = {
      challengeId,
      nonce,
      code,
      createdAt: now,
      expiresAt: now + SESSION_TTL_MS,
      status: 'PENDING',
      suggestedOperatorId: body.suggestedOperatorId,
      operators: operators.map((op) => ({
        id: String(op.id),
        name: String(op.name),
        role: String(op.role || 'Operator'),
        shift: String(op.shift || ''),
        badgeNumber: op.badgeNumber ? String(op.badgeNumber) : undefined,
        avatarColor: op.avatarColor ? String(op.avatarColor) : undefined,
        pin: String(op.pin),
      })),
    };

    sessions.set(challengeId, session);

    res.json({
      challengeId: session.challengeId,
      nonce: session.nonce,
      code: session.code,
      expiresAt: session.expiresAt,
      status: session.status,
    });
  });

  // Query QR challenge status (used by mobile scan page & desktop fallback polling)
  app.get('/api/qr-auth/session/:challengeId', (req, res) => {
    const { challengeId } = req.params;
    const nonce = typeof req.query.nonce === 'string' ? req.query.nonce : '';
    const session = sessions.get(challengeId);

    if (!session) {
      res.status(404).json({ error: 'QR session not found or already closed.' });
      return;
    }

    if (nonce && nonce !== session.nonce) {
      res.status(403).json({ error: 'Invalid QR verification token.' });
      return;
    }

    if (Date.now() > session.expiresAt && session.status !== 'APPROVED') {
      session.status = 'EXPIRED';
    }

    res.json({
      challengeId: session.challengeId,
      code: session.code,
      status: session.status,
      expiresAt: session.expiresAt,
      suggestedOperatorId: session.suggestedOperatorId,
      operators: sanitizeOperators(session.operators),
      approvedOperatorId: session.approvedOperatorId,
      approvedOperatorName: session.approvedOperatorName,
      deviceLabel: session.deviceLabel,
      approvedAt: session.approvedAt,
    });
  });

  // Notify desktop immediately when mobile opens the scanned QR link
  app.post('/api/qr-auth/scan', (req, res) => {
    const { challengeId, nonce, deviceLabel } = req.body as {
      challengeId?: string;
      nonce?: string;
      deviceLabel?: string;
    };

    const session = challengeId ? sessions.get(challengeId) : undefined;
    if (!session) {
      res.status(404).json({ error: 'QR session not found.' });
      return;
    }
    if (!nonce || nonce !== session.nonce) {
      res.status(403).json({ error: 'Invalid QR security nonce.' });
      return;
    }
    if (Date.now() > session.expiresAt) {
      session.status = 'EXPIRED';
      res.status(410).json({ error: 'QR code has expired. Generate a new QR on desktop.' });
      return;
    }

    if (session.status === 'PENDING') {
      session.status = 'SCANNED';
      session.deviceLabel = deviceLabel || 'Mobile Device';
      broadcastToDesktop(session.challengeId, {
        type: 'qr_auth:scanned',
        challengeId: session.challengeId,
        deviceLabel: session.deviceLabel,
      });
    }

    res.json({
      status: session.status,
      code: session.code,
      suggestedOperatorId: session.suggestedOperatorId,
      operators: sanitizeOperators(session.operators),
    });
  });

  // Mobile approves operator login using their PIN
  app.post('/api/qr-auth/approve', (req, res) => {
    const { challengeId, nonce, operatorId, pin, deviceLabel } = req.body as {
      challengeId?: string;
      nonce?: string;
      operatorId?: string;
      pin?: string;
      deviceLabel?: string;
    };

    const session = challengeId ? sessions.get(challengeId) : undefined;
    if (!session) {
      res.status(404).json({ error: 'QR session not found or expired.' });
      return;
    }
    if (!nonce || nonce !== session.nonce) {
      res.status(403).json({ error: 'Invalid QR security nonce.' });
      return;
    }
    if (Date.now() > session.expiresAt) {
      session.status = 'EXPIRED';
      broadcastToDesktop(session.challengeId, {
        type: 'qr_auth:expired',
        challengeId: session.challengeId,
      });
      res.status(410).json({ error: 'QR code expired. Please refresh QR on desktop.' });
      return;
    }
    if (session.status === 'APPROVED') {
      res.status(409).json({ error: 'This QR challenge has already been redeemed.' });
      return;
    }

    const operator = session.operators.find((o) => o.id === operatorId);
    if (!operator) {
      res.status(404).json({ error: 'Selected operator profile not found.' });
      return;
    }
    if (!pin || operator.pin !== String(pin).trim()) {
      res.status(401).json({ error: 'Incorrect operator security PIN.' });
      return;
    }

    session.status = 'APPROVED';
    session.approvedOperatorId = operator.id;
    session.approvedOperatorName = operator.name;
    session.deviceLabel = deviceLabel || session.deviceLabel || 'Mobile Handset';
    session.approvedAt = Date.now();

    broadcastToDesktop(session.challengeId, {
      type: 'qr_auth:approved',
      challengeId: session.challengeId,
      operatorId: operator.id,
      operatorName: operator.name,
      deviceLabel: session.deviceLabel,
      approvedAt: session.approvedAt,
    });

    res.json({
      success: true,
      operatorId: operator.id,
      operatorName: operator.name,
      code: session.code,
      deviceLabel: session.deviceLabel,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    if (reqUrl.pathname !== '/ws/qr-auth') {
      return;
    }

    const challengeId = reqUrl.searchParams.get('challengeId') || '';
    const nonce = reqUrl.searchParams.get('nonce') || '';
    const session = sessions.get(challengeId);

    if (!session || session.nonce !== nonce) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      let set = desktopSockets.get(challengeId);
      if (!set) {
        set = new Set<WebSocket>();
        desktopSockets.set(challengeId, set);
      }
      set.add(ws);

      ws.send(
        JSON.stringify({
          type: 'qr_auth:connected',
          challengeId,
          status: session.status,
          approvedOperatorId: session.approvedOperatorId,
          approvedOperatorName: session.approvedOperatorName,
          deviceLabel: session.deviceLabel,
        })
      );

      ws.on('close', () => {
        const currentSet = desktopSockets.get(challengeId);
        if (currentSet) {
          currentSet.delete(ws);
          if (currentSet.size === 0) {
            desktopSockets.delete(challengeId);
          }
        }
      });
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`FutureX 132/33/11kV Substation Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FutureX Substation server:', err);
  process.exit(1);
});
