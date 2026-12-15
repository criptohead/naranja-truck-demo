import crypto from 'node:crypto';

export const config = {
  runtime: 'nodejs',
};

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getFirebaseAccessToken(serviceAccount: any): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  );

  const privateKey = String(serviceAccount.private_key).replace(/\\n/g, '\n');
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${claimSet}`);
  const signature = base64UrlEncode(signer.sign(privateKey));
  const jwt = `${header}.${claimSet}.${signature}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(`Error OAuth Firebase: ${JSON.stringify(data)}`);
  }
  return data.access_token;
}

function buildNotification(
  table: string,
  type: string,
  record: any,
  oldRecord: any,
  appName: string
) {
  if (table === 'orders') {
    if (type === 'INSERT') {
      const total = Number(record.total || 0).toLocaleString('es-CO');
      return {
        targetRole: 'admin',
        userId: null,
        title: `🔔 ¡Nuevo pedido en ${appName}!`,
        body: `Pedido por $${total} COP (${record.payment_method || 'pendiente'}).`,
        url: '/admin',
      };
    }
    if (type === 'UPDATE' && record.status !== oldRecord?.status) {
      const statusMap: Record<string, string> = {
        preparing: 'está en preparación ⏳',
        ready: '¡ya está listo! 🎉',
        delivered: 'fue entregado. ¡Gracias por tu preferencia! ✨',
        cancelled: 'fue cancelado.',
      };
      const estadoTexto = statusMap[record.status] || `cambió a: ${record.status}`;
      return {
        targetRole: 'user',
        userId: record.user_id,
        title: `Actualización de tu pedido - ${appName}`,
        body: `Tu pedido ${estadoTexto}`,
        url: '/menu',
      };
    }
  }

  if (table === 'recharges') {
    const amount = Number(record.amount || 0).toLocaleString('es-CO');
    if (type === 'INSERT') {
      return {
        targetRole: 'admin',
        userId: null,
        title: '💰 Nueva solicitud de recarga',
        body: `Un cliente solicitó recargar $${amount} COP.`,
        url: '/admin',
      };
    }
    if (type === 'UPDATE' && record.status !== oldRecord?.status) {
      const approved = record.status === 'approved' || record.status === 'aprobada';
      return {
        targetRole: 'user',
        userId: record.user_id,
        title: approved ? '✅ ¡Recarga aprobada!' : 'Estado de tu recarga',
        body: approved
          ? `Se acreditaron $${amount} COP a tu billetera ${appName}.`
          : `Tu recarga de $${amount} COP cambió a: ${record.status}.`,
        url: '/billetera',
      };
    }
  }

  if (table === 'chat_messages' && type === 'INSERT') {
    const isFromAdmin = record.sender_role === 'admin';
    const preview = String(record.content || 'Nuevo mensaje').slice(0, 90);
    return {
      targetRole: isFromAdmin ? 'user' : 'admin',
      userId: isFromAdmin ? record.user_id : null,
      title: isFromAdmin ? `💬 Mensaje de ${appName}` : '💬 Nuevo mensaje de cliente',
      body: preview,
      url: isFromAdmin ? '/menu' : '/admin',
    };
  }

  return null;
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const secret = req.headers['x-webhook-secret'];
  const expectedSecret = process.env.WEBHOOK_SECRET;
  if (!expectedSecret || secret !== expectedSecret) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  let currentStep = 'inicio';
  let debugUrl = '';

  try {
    const appUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    const appName = (process.env.APP_NAME || 'Nuestra App').trim();

    if (!appUrl) {
      return res.status(500).json({ error: 'Falta la variable de entorno APP_URL en Vercel' });
    }

    const { table, type, record, old_record } = req.body || {};
    const notification = buildNotification(table, type, record, old_record, appName);

    if (!notification) {
      return res.status(200).json({ skipped: true });
    }

    const rawUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
    const supabaseUrl = rawUrl.trim().replace(/\/+$/, '');
    const supabaseKey = (
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      ''
    ).trim();
    const serviceAccountRaw = process.env.FIREBASE_SERVICE_ACCOUNT;

    if (!supabaseUrl || !supabaseKey || !serviceAccountRaw) {
      return res.status(500).json({
        error: 'Faltan variables de entorno en Vercel',
        hasUrl: Boolean(supabaseUrl),
        hasKey: Boolean(supabaseKey),
        hasFirebase: Boolean(serviceAccountRaw),
      });
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      apikey: supabaseKey,
    };
    if (!supabaseKey.startsWith('sb_publishable_')) {
      headers.Authorization = `Bearer ${supabaseKey}`;
    }

    currentStep = 'consultando_supabase_rpc';
    debugUrl = `${supabaseUrl}/rest/v1/rpc/get_push_tokens_for_webhook`;

    const tokensRes = await fetch(debugUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        p_secret: expectedSecret,
        p_target_role: notification.targetRole,
        p_user_id: notification.userId,
      }),
    });

    const tokensData = await tokensRes.json();
    if (!tokensRes.ok) {
      throw new Error(`Error consultando tokens (${tokensRes.status}): ${JSON.stringify(tokensData)}`);
    }

    const tokens: string[] = Array.isArray(tokensData)
      ? tokensData.map((row: any) => row.token).filter(Boolean)
      : [];

    if (tokens.length === 0) {
      return res.status(200).json({ sent: 0, reason: 'Sin tokens registrados para el destinatario' });
    }

    currentStep = 'oauth_firebase';
    const serviceAccount = JSON.parse(serviceAccountRaw);
    const accessToken = await getFirebaseAccessToken(serviceAccount);
    const projectId = serviceAccount.project_id;

    currentStep = 'enviando_fcm';
    const appTag = appName.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    const results = await Promise.all(
      tokens.map(async (token) => {
        const fcmRes = await fetch(
          `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({
              message: {
                token,
                data: {
                  title: notification.title,
                  body: notification.body,
                  url: notification.url,
                },
                android: {
                  priority: 'high',
                  ttl: '3600s',
                },
                webpush: {
                  headers: {
                    Urgency: 'high',
                    TTL: '3600',
                  },
                  notification: {
                    title: notification.title,
                    body: notification.body,
                    icon: `${appUrl}/favicon.ico`,
                    badge: `${appUrl}/favicon.ico`,
                    requireInteraction: true,
                    renotify: true,
                    tag: `${appTag}-${table}`,
                    vibrate: [300, 150, 300],
                    silent: false,
                  },
                  fcm_options: {
                    link: `${appUrl}${notification.url}`,
                  },
                },
              },
            }),
          }
        );
        const fcmBody = await fcmRes.json().catch(() => ({}));
        return { ok: fcmRes.ok, status: fcmRes.status, fcmBody };
      })
    );

    return res.status(200).json({ sent: results.filter((r) => r.ok).length, results });
  } catch (err: any) {
    console.error('Error en /api/notify:', err);
    return res.status(500).json({
      error: err?.message || 'Internal error',
      step: currentStep,
      cause: err?.cause ? String(err.cause) : undefined,
      urlHost: debugUrl ? debugUrl.slice(0, 45) : undefined,
    });
  }
}
