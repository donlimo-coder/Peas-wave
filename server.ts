import express, { type Request, type Response, type NextFunction } from 'express';
import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import {
  normalizeKenyanPhone,
  validateEmail,
  validatePaymentAmount,
  calculateWithdrawalFee,
  isValidReference,
  maskPhoneNumber,
} from './src/utils/fintech';
import { filterAndSortTasks, validateNewTaskPayload } from './src/utils/tasks';
import {
  calculateUpgradeCostKes,
  canAccessTask,
  getDefaultPlans,
  getPlanLabel,
  isPaidPlanTier,
  resolveTaskRequiredPlan,
} from './src/utils/plans';
import {
  verifyPaystackSignature,
  hashSecret,
  verifySecret,
  safeEqualStrings,
  generateTxReference,
} from './server/security';
import { store, type StoredUser } from './server/store';
import type {
  TaskCategory,
  TaskDifficulty,
  TaskItem,
  TaskSubmission,
  TransactionEnvironment,
  TransactionStatus,
  WalletTransaction,
  WithdrawalMethod,
} from './src/types/pesawave';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const PAYSTACK_CHARGE_URL = 'https://api.paystack.co/charge';
const PAYSTACK_VERIFY_BASE_URL = 'https://api.paystack.co/transaction/verify';

interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

function getPaystackSecret(): string {
  return (process.env.PAYSTACK_SECRET_KEY || '').trim();
}

function getPaystackMode(): 'live' | 'test' | 'sandbox_demo' {
  const key = getPaystackSecret();
  if (!key) return 'sandbox_demo';
  return key.startsWith('sk_live_') ? 'live' : 'test';
}

function getTxEnvironment(): TransactionEnvironment {
  return getPaystackMode() === 'live' ? 'live' : 'demo';
}

function getAdminPasscodeFromEnv(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function requireUser(req: Request, res: Response, next: NextFunction) {
  const session = store.getSession(req.headers.authorization);
  if (!session || session.role !== 'user') {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  const user = store.users.get(session.userId);
  if (!user) {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  if (user.status === 'suspended') {
    res.status(403).json({ error: 'Your account is currently suspended. Contact support.' });
    return;
  }
  (req as Request & { currentUser: StoredUser }).currentUser = user;
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const session = store.getSession(req.headers.authorization);
  if (!session || session.role !== 'admin') {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    express.json({
      limit: '1mb',
      verify: (req: RawBodyRequest, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // --- Config Status ---
  app.get('/api/config/status', (_req, res) => {
    const paystackMode = getPaystackMode();
    const supabaseConfigured = Boolean(
      process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_ANON_KEY
    );
    res.json({
      paystackConfigured: paystackMode !== 'sandbox_demo',
      paystackMode,
      supabaseConfigured,
      adminPasscodeFromEnv: Boolean(getAdminPasscodeFromEnv()),
      adminClaimed: Boolean(store.adminPasswordHash),
    });
  });

  // --- Public Landing Overview ---
  app.get('/api/public/overview', (_req, res) => {
    const users = Array.from(store.users.values());
    const txs = store.getAllTransactions();
    const completedPayouts = txs
      .filter((t) => (t.type === 'withdrawal' || t.type === 'task_earning') && t.status === 'completed')
      .reduce((acc, t) => acc + t.amount, 0);
    const totalTasksCompleted = users.reduce((sum, u) => sum + u.completedTasks, 0);
    const distinctCountries = new Set(users.map((u) => u.country || 'Kenya'));

    // Build privacy-masked public feed only from consenting users + admin templates
    const consentedTxs = txs
      .filter((t) => {
        const u = store.users.get(t.userId);
        return u?.publicFeedConsent && t.status === 'completed' && (t.type === 'task_earning' || t.type === 'withdrawal');
      })
      .slice(0, 6)
      .map((t) => ({
        id: t.id,
        label:
          t.type === 'task_earning'
            ? `${t.userName.split(' ')[0]} ${t.userName.split(' ')[1]?.[0] ?? ''}. — Task approved`
            : `${t.userName.split(' ')[0]} ${t.userName.split(' ')[1]?.[0] ?? ''}. — Withdrawal`,
        maskedPhone: maskPhoneNumber(t.phone),
        action: (t.type === 'task_earning' ? 'task_approved' : 'withdrawal') as
          | 'deposit'
          | 'withdrawal'
          | 'task_approved'
          | 'referral',
        amount: t.amount,
        createdAt: t.createdAt,
      }));

    res.json({
      totalDemoAccounts: store.users.size,
      registeredMembersActual: store.users.size,
      tasksCompletedActual: totalTasksCompleted,
      totalSimulatedVolume: txs.filter((t) => t.status === 'completed').reduce((s, t) => s + t.amount, 0),
      totalVerifiedPayoutsActual: completedPayouts,
      countriesSupported: Math.max(8, distinctCountries.size),
      avgPromptSeconds: 4.2,
      successRateDemo: 98.4,
      paystackConfigured: getPaystackMode() !== 'sandbox_demo',
      paystackMode: getPaystackMode(),
      recentDemoFeed:
        consentedTxs.length > 0
          ? consentedTxs
          : store.notificationTemplates
              .filter((t) => t.enabled)
              .slice(0, 5)
              .map((t, idx) => ({
                id: t.id,
                label: `${t.firstNameInitial} — ${t.action.replace('_', ' ')}`,
                action: t.action,
                amount: t.amount,
                createdAt: new Date(Date.now() - (idx + 1) * 42_000).toISOString(),
              })),
      templates: store.notificationTemplates,
      notificationSettings: store.notificationSettings,
      platformSettings: store.platformSettings,
    });
  });

  // --- Public Task Marketplace & Global Search ---
  app.get('/api/tasks', (req, res) => {
    const query = String(req.query.q ?? '');
    const category = String(req.query.category ?? 'all') as TaskCategory | 'all';
    const difficulty = String(req.query.difficulty ?? 'all') as TaskDifficulty | 'all';
    const minPayout = req.query.minPayout ? Number(req.query.minPayout) : undefined;
    const maxPayout = req.query.maxPayout ? Number(req.query.maxPayout) : undefined;
    const maxMinutes = req.query.maxMinutes ? Number(req.query.maxMinutes) : undefined;
    const sortBy = String(req.query.sortBy ?? 'popular') as 'highest_paying' | 'newest' | 'popular';
    const includeFull = req.query.includeFull === '1';

    const tasks = filterAndSortTasks(store.getAllTasks(), {
      query,
      category,
      difficulty,
      minPayout,
      maxPayout,
      maxMinutes,
      sortBy,
      onlyAvailable: !includeFull,
    });

    res.json({ tasks, total: tasks.length });
  });

  // --- Authenticated Task Submission ---
  app.post('/api/tasks/:id/submit', requireUser, (req, res) => {
    const user = (req as Request & { currentUser: StoredUser }).currentUser;
    const task = store.tasks.get(String(req.params.id || ''));
    if (!task || !task.published) {
      res.status(404).json({ error: 'Task not found or no longer published.' });
      return;
    }
    if (task.remainingSlots <= 0) {
      res.status(409).json({ error: 'All slots for this task are currently filled.' });
      return;
    }

    const requiredPlan = resolveTaskRequiredPlan(task);
    if (!canAccessTask(user.planTier, requiredPlan)) {
      res.status(403).json({
        error: `This task requires the ${getPlanLabel(requiredPlan)} plan or higher. Upgrade from your dashboard to unlock submissions.`,
        requiredPlan,
        currentPlan: user.planTier ?? 'free',
      });
      return;
    }

    const existingPending = Array.from(store.submissions.values()).find(
      (s) => s.taskId === task.id && s.userId === user.id && s.status === 'pending_review'
    );
    if (existingPending) {
      res.status(409).json({ error: 'You already have a submission awaiting review for this task.' });
      return;
    }

    const evidenceText = String(req.body?.evidenceText ?? '').trim();
    const evidenceUrl = String(req.body?.evidenceUrl ?? '').trim();

    if (evidenceText.length < 15 || evidenceText.length > 2000) {
      res.status(400).json({ error: 'Provide detailed task evidence (15–2,000 characters).' });
      return;
    }
    if (evidenceUrl && !/^https?:\/\/\S+/i.test(evidenceUrl)) {
      res.status(400).json({ error: 'Evidence link must start with http:// or https://.' });
      return;
    }

    task.remainingSlots -= 1;
    task.popularity += 1;
    user.pendingEarnings += task.rewardKes;

    const submission: TaskSubmission = {
      id: generateTxReference('SUB'),
      taskId: task.id,
      taskTitle: task.title,
      category: task.category,
      userId: user.id,
      userName: user.fullName,
      rewardKes: task.rewardKes,
      evidenceText,
      evidenceUrl: evidenceUrl || undefined,
      status: 'pending_review',
      submittedAt: new Date().toISOString(),
    };
    store.submissions.set(submission.id, submission);

    store.pushNotification(
      user.id,
      'Task submitted for review',
      `"${task.title}" (${submission.id}) is queued. KSh ${task.rewardKes.toLocaleString('en-KE')} added to pending earnings.`,
      'info',
      task.fundingStatus === 'funded_live' ? 'live' : 'demo'
    );

    store.persist();
    res.status(201).json({
      submission,
      updatedTask: task,
      updatedUser: store.toPublicUser(user),
    });
  });

  // --- Customer Support Form ---
  app.post('/api/support', (req, res) => {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim();
    const phone = String(req.body?.phone ?? '').trim();
    const topic = String(req.body?.topic ?? 'General Support').trim();
    const message = String(req.body?.message ?? '').trim();

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!validateEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (message.length < 10 || message.length > 1000) {
      res.status(400).json({ error: 'Message must be between 10 and 1,000 characters.' });
      return;
    }

    const normalizedPhone = phone ? normalizeKenyanPhone(phone) : null;
    if (phone && normalizedPhone && !normalizedPhone.valid) {
      res.status(400).json({ error: normalizedPhone.error });
      return;
    }

    const ticket = {
      id: generateTxReference('SUP'),
      name,
      email,
      phone: normalizedPhone?.valid ? normalizedPhone.normalized : '',
      topic: topic.slice(0, 60),
      message,
      status: 'open' as const,
      createdAt: new Date().toISOString(),
    };
    store.supportTickets.unshift(ticket);
    store.persist();
    res.status(201).json({
      ok: true,
      ticketId: ticket.id,
      message: 'Thanks for reaching out. Our support desk received your message.',
    });
  });

  // --- Paystack M-PESA STK Push Charge ---
  app.post('/api/mpesa/charge', async (req, res) => {
    const rawPhone = String(req.body?.phone ?? '');
    const rawEmail = String(req.body?.email ?? '').trim();
    const rawAmount = req.body?.amount;
    const purpose = req.body?.purpose === 'activation_fee' ? 'activation_fee' : 'deposit';

    const phoneResult = normalizeKenyanPhone(rawPhone);
    if (!phoneResult.valid) {
      res.status(400).json({ error: phoneResult.error || 'Invalid Kenyan mobile number.' });
      return;
    }

    const amountResult =
      rawAmount === undefined || rawAmount === null || rawAmount === ''
        ? { valid: true, amount: store.platformSettings.activationFeeKes || 250 }
        : validatePaymentAmount(rawAmount, 50, 150000);

    if (!amountResult.valid) {
      res.status(400).json({ error: amountResult.error });
      return;
    }

    const email = rawEmail || 'customer@pesawave.co.ke';
    if (!validateEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address or leave it blank.' });
      return;
    }

    const session = store.getSession(req.headers.authorization);
    const attachedUser =
      session?.role === 'user' ? store.users.get(session.userId) : undefined;
    const txUserId = attachedUser ? attachedUser.id : 'usr-amina';
    const txUserName = attachedUser ? attachedUser.fullName : 'Guest Demo Prompt';

    const secretKey = getPaystackSecret();
    const paystackMode = getPaystackMode();
    const environment: TransactionEnvironment = paystackMode === 'live' ? 'live' : 'demo';

    if (secretKey) {
      try {
        const paystackPayload = {
          amount: Math.round(amountResult.amount * 100),
          currency: 'KES',
          email,
          mobile_money: {
            phone: phoneResult.normalized,
            provider: 'mpesa',
          },
        };

        const apiRes = await fetch(PAYSTACK_CHARGE_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${secretKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(paystackPayload),
        });

        const apiJson = (await apiRes.json().catch(() => ({}))) as {
          status?: boolean;
          message?: string;
          data?: {
            reference?: string;
            status?: string;
            display_text?: string;
          };
        };

        if (!apiRes.ok || !apiJson.status || !apiJson.data?.reference) {
          res.status(apiRes.status >= 400 ? apiRes.status : 502).json({
            error:
              apiJson.message ||
              'Paystack could not initiate the M-Pesa prompt. Please verify your test key and phone number.',
          });
          return;
        }

        const ref = apiJson.data.reference;
        const paystackStatus = (apiJson.data.status || 'pay_offline') as
          | 'pay_offline'
          | 'success'
          | 'failed';
        const displayText =
          apiJson.data.display_text ||
          'Check your phone and enter your M-PESA PIN to complete this payment.';

        const tx: WalletTransaction = {
          id: generateTxReference('TX'),
          userId: txUserId,
          userName: txUserName,
          reference: ref,
          type: purpose,
          method: 'mpesa_stk',
          amount: amountResult.amount,
          fee: 0,
          netAmount: amountResult.amount,
          phone: phoneResult.normalized,
          status: paystackStatus === 'success' ? 'completed' : paystackStatus === 'failed' ? 'failed' : 'pay_offline',
          environment,
          providerMessage: displayText,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        store.transactions.set(ref, tx);

        if (paystackStatus === 'success') {
          store.markTransactionPaid(ref, 'Confirmed immediately by Paystack Charge API');
        } else {
          store.persist();
        }

        res.json({
          reference: ref,
          status: paystackStatus,
          displayText,
          amount: amountResult.amount,
          currency: 'KES',
          phone: phoneResult.normalized,
          mode: paystackMode,
          environment,
        });
        return;
      } catch (err) {
        console.error('Paystack charge error:', err);
        res.status(502).json({
          error: 'Could not reach Paystack API right now. Please try again shortly.',
        });
        return;
      }
    }

    // Explicit Sandbox Demo Mode when PAYSTACK_SECRET_KEY is not configured
    const reference = generateTxReference('PW-SBX');
    const displayText =
      'Sandbox Demo Mode: PAYSTACK_SECRET_KEY is not configured yet. In live/test mode, check your phone and enter your M-PESA PIN.';

    const tx: WalletTransaction = {
      id: generateTxReference('TX'),
      userId: txUserId,
      userName: txUserName,
      reference,
      type: purpose,
      method: 'mpesa_stk',
      amount: amountResult.amount,
      fee: 0,
      netAmount: amountResult.amount,
      phone: phoneResult.normalized,
      status: 'pay_offline',
      environment: 'demo',
      providerMessage: displayText,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.transactions.set(reference, tx);
    store.persist();

    res.json({
      reference,
      status: 'pay_offline',
      displayText,
      amount: amountResult.amount,
      currency: 'KES',
      phone: phoneResult.normalized,
      mode: 'sandbox_demo',
      environment: 'demo',
    });
  });

  // --- Paystack Webhook ---
  app.post('/api/webhooks/paystack', (req: RawBodyRequest, res) => {
    const secretKey = getPaystackSecret();
    if (!secretKey) {
      res.status(503).json({ error: 'PAYSTACK_SECRET_KEY is not configured on the server.' });
      return;
    }

    const signature = req.headers['x-paystack-signature'];
    const signatureStr = Array.isArray(signature) ? signature[0] : signature;
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}));

    if (!verifyPaystackSignature(rawBody, signatureStr, secretKey)) {
      res.status(401).json({ error: 'Invalid Paystack webhook signature.' });
      return;
    }

    const event = String(req.body?.event ?? '');
    const data = req.body?.data as
      | { reference?: string; gateway_response?: string; status?: string }
      | undefined;

    if (event === 'charge.success' && data?.reference && isValidReference(data.reference)) {
      store.markTransactionPaid(
        data.reference,
        data.gateway_response || 'Payment confirmed via Paystack webhook (charge.success)'
      );
    } else if (event === 'charge.failed' && data?.reference && isValidReference(data.reference)) {
      store.markTransactionFailed(
        data.reference,
        data.gateway_response || 'M-Pesa payment declined or timed out'
      );
    }

    res.sendStatus(200);
  });

  // --- Check M-Pesa Payment Status ---
  app.get('/api/mpesa/status/:reference', async (req, res) => {
    const reference = String(req.params.reference || '').trim();
    if (!isValidReference(reference)) {
      res.status(400).json({ error: 'Invalid transaction reference format.' });
      return;
    }

    const tx = store.transactions.get(reference);
    const secretKey = getPaystackSecret();
    const paystackMode = getPaystackMode();

    if (tx && tx.status === 'completed') {
      const owner = store.users.get(tx.userId);
      res.json({
        reference: tx.reference,
        status: 'success',
        message: 'Payment Confirmed!',
        amount: tx.amount,
        phone: tx.phone,
        paidAt: tx.updatedAt,
        environment: tx.environment,
        mode: paystackMode,
        updatedBalance: owner?.balance,
      });
      return;
    }

    if (tx && tx.status === 'failed') {
      res.json({
        reference: tx.reference,
        status: 'failed',
        message: tx.providerMessage || 'Payment failed or was cancelled.',
        amount: tx.amount,
        phone: tx.phone,
        environment: tx.environment,
        mode: paystackMode,
      });
      return;
    }

    if (secretKey) {
      try {
        const verifyRes = await fetch(
          `${PAYSTACK_VERIFY_BASE_URL}/${encodeURIComponent(reference)}`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${secretKey}`,
            },
          }
        );

        if (verifyRes.ok) {
          const verifyJson = (await verifyRes.json().catch(() => ({}))) as {
            status?: boolean;
            data?: {
              status?: string;
              amount?: number;
              gateway_response?: string;
              paid_at?: string;
            };
          };

          const remoteStatus = verifyJson.data?.status;
          if (remoteStatus === 'success') {
            const updated = tx
              ? store.markTransactionPaid(
                  reference,
                  verifyJson.data?.gateway_response || 'Payment confirmed via Paystack verify API'
                )
              : null;
            const owner = updated ? store.users.get(updated.userId) : undefined;
            res.json({
              reference,
              status: 'success',
              message: 'Payment Confirmed!',
              amount: updated?.amount ?? Math.round((verifyJson.data?.amount ?? 10000) / 100),
              phone: updated?.phone ?? '',
              paidAt: verifyJson.data?.paid_at ?? new Date().toISOString(),
              environment: updated?.environment ?? getTxEnvironment(),
              mode: paystackMode,
              updatedBalance: owner?.balance,
            });
            return;
          }

          if (remoteStatus === 'failed' || remoteStatus === 'abandoned') {
            const reason =
              verifyJson.data?.gateway_response || 'M-Pesa prompt expired or was declined.';
            if (tx) store.markTransactionFailed(reference, reason);
            res.json({
              reference,
              status: 'failed',
              message: reason,
              amount: tx?.amount ?? 100,
              phone: tx?.phone ?? '',
              environment: tx?.environment ?? getTxEnvironment(),
              mode: paystackMode,
            });
            return;
          }
        }
      } catch (err) {
        console.error('Paystack verify error:', err);
      }
    }

    if (!tx) {
      res.status(404).json({ error: 'Transaction reference not found.' });
      return;
    }

    res.json({
      reference: tx.reference,
      status: tx.status === 'pay_offline' ? 'pay_offline' : 'pending',
      message:
        paystackMode === 'sandbox_demo'
          ? 'Waiting for sandbox confirmation (click Simulate Paid or Simulate Failed below to test both states).'
          : 'Waiting for M-PESA PIN confirmation on your handset...',
      amount: tx.amount,
      phone: tx.phone,
      environment: tx.environment,
      mode: paystackMode,
    });
  });

  // --- Sandbox Demo Confirmation Trigger ---
  app.post('/api/mpesa/simulate-confirm/:reference', (req, res) => {
    if (getPaystackSecret()) {
      res.status(403).json({
        error: 'Manual simulation is disabled while PAYSTACK_SECRET_KEY is active.',
      });
      return;
    }

    const reference = String(req.params.reference || '').trim();
    if (!isValidReference(reference)) {
      res.status(400).json({ error: 'Invalid transaction reference.' });
      return;
    }

    const outcome = req.body?.outcome === 'failed' ? 'failed' : 'success';
    const existing = store.transactions.get(reference);
    if (!existing) {
      res.status(404).json({ error: 'Transaction reference not found.' });
      return;
    }
    if (existing.environment !== 'demo') {
      res.status(403).json({ error: 'Cannot simulate a live transaction.' });
      return;
    }

    if (outcome === 'failed') {
      store.markTransactionFailed(reference, 'Simulated decline: DS timeout / user cancelled PIN prompt (demo)');
      res.json({ ok: true, status: 'failed', reference });
      return;
    }

    const updated = store.markTransactionPaid(
      reference,
      'Simulated M-Pesa confirmation (demo mode — not a verified Safaricom receipt)'
    );
    const owner = updated ? store.users.get(updated.userId) : undefined;
    res.json({
      ok: true,
      status: 'success',
      reference,
      updatedBalance: owner?.balance,
    });
  });

  // --- User Auth ---
  app.post('/api/auth/register', (req, res) => {
    const fullName = String(req.body?.fullName ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const rawPhone = String(req.body?.phone ?? '').trim();
    const county = String(req.body?.county ?? 'Nairobi').trim();
    const country = String(req.body?.country ?? 'Kenya').trim();
    const referralCodeInput = String(req.body?.referralCode ?? '').trim().toUpperCase();
    const password = String(req.body?.password ?? '');
    const confirmPassword = req.body?.confirmPassword !== undefined ? String(req.body.confirmPassword) : password;
    const publicFeedConsent = Boolean(req.body?.publicFeedConsent ?? false);

    if (fullName.length < 2 || fullName.length > 80) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!validateEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (store.findUserByEmail(email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    const phoneRes = normalizeKenyanPhone(rawPhone);
    if (!phoneRes.valid) {
      res.status(400).json({ error: phoneRes.error });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const referrer = referralCodeInput ? store.findUserByReferralCode(referralCodeInput) : undefined;
    if (referralCodeInput && !referrer) {
      res.status(400).json({ error: 'Referral code not found. Leave it blank if you do not have one.' });
      return;
    }

    const userId = generateTxReference('USR').toLowerCase();
    const newUser: StoredUser = {
      id: userId,
      fullName,
      email,
      phone: phoneRes.normalized,
      county: county || 'Nairobi',
      country: country || 'Kenya',
      status: 'active',
      verified: false,
      activationFeePaid: false,
      planTier: 'free',
      publicFeedConsent,
      referralCode: store.generateUniqueReferralCode(fullName),
      referredBy: referrer?.id,
      createdAt: new Date().toISOString(),
      balance: 0,
      pendingEarnings: 0,
      totalEarnings: 0,
      totalDeposits: 0,
      totalWithdrawals: 0,
      referralEarnings: 0,
      completedTasks: 0,
      passwordHash: hashSecret(password),
    };
    store.users.set(userId, newUser);

    if (referrer) {
      const refId = generateTxReference('REF');
      store.referrals.set(refId, {
        id: refId,
        referrerUserId: referrer.id,
        referredUserId: newUser.id,
        referredUserName: `${newUser.fullName.split(' ')[0]} ${newUser.fullName.split(' ')[1]?.[0] ?? ''}.`.trim(),
        referredCountry: newUser.country,
        status: 'pending_verification',
        rewardKes: store.platformSettings.referralRewardKes,
        createdAt: new Date().toISOString(),
      });
      store.pushNotification(
        referrer.id,
        'New referral registered',
        `${newUser.fullName.split(' ')[0]} joined with your referral code. Reward credits after verification and their first approved task.`,
        'info',
        'demo'
      );
    }

    store.pushNotification(
      userId,
      'Welcome to PESAWAVE',
      `Your account is ready with a KSh 0.00 balance. Pay the one-time KSh ${store.platformSettings.basicPlanPriceKes || 250} activation fee to unlock jobs and start earning.`,
      'info',
      'live'
    );
    store.persist();

    const session = store.createSession(userId, 'user');
    res.status(201).json({
      token: session.token,
      user: store.toPublicUser(newUser),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!validateEmail(email) || !password) {
      res.status(400).json({ error: 'Enter both your email address and password.' });
      return;
    }

    const user = store.findUserByEmail(email);
    if (!user || !verifySecret(password, user.passwordHash)) {
      res.status(401).json({ error: 'Incorrect email or password.' });
      return;
    }
    if (user.status === 'suspended') {
      res.status(403).json({ error: 'This account is suspended. Contact PESAWAVE support.' });
      return;
    }

    const session = store.createSession(user.id, 'user');
    res.json({
      token: session.token,
      user: store.toPublicUser(user),
    });
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    if (!validateEmail(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    // Always return neutral confirmation to prevent email enumeration
    res.json({
      ok: true,
      message:
        'If an account matches that email, a password recovery request has been queued. Email delivery requires SMTP configuration in production.',
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    store.deleteSession(req.headers.authorization);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireUser, (req, res) => {
    const user = (req as Request & { currentUser: StoredUser }).currentUser;
    res.json({ user: store.toPublicUser(user) });
  });

  // --- Authenticated Member Dashboard & Wallet ---
  app.get('/api/wallet', requireUser, (req, res) => {
    const user = (req as Request & { currentUser: StoredUser }).currentUser;
    res.json({
      user: store.toPublicUser(user),
      transactions: store.getUserTransactions(user.id),
      submissions: store.getUserSubmissions(user.id),
      referrals: store.getUserReferrals(user.id),
      notifications: store.userNotifications.get(user.id) ?? [],
      paystackMode: getPaystackMode(),
      platformSettings: store.platformSettings,
    });
  });

  app.post('/api/wallet/withdraw', requireUser, (req, res) => {
    const user = (req as Request & { currentUser: StoredUser }).currentUser;
    const rawPhone = String(req.body?.phone ?? '');
    const methodInput = String(req.body?.method ?? 'mpesa') as WithdrawalMethod;
    const allowedMethods: WithdrawalMethod[] = ['mpesa', 'bank_transfer', 'airtel_money'];
    const withdrawalMethod: WithdrawalMethod = allowedMethods.includes(methodInput) ? methodInput : 'mpesa';

    const accountDetail = String(req.body?.accountDetail ?? '').trim();
    const phoneRes = withdrawalMethod === 'bank_transfer'
      ? { valid: accountDetail.length >= 6, normalized: accountDetail || user.phone, display: accountDetail || user.phone, error: 'Enter a valid bank name & account number.' }
      : normalizeKenyanPhone(rawPhone);

    if (!phoneRes.valid) {
      res.status(400).json({ error: phoneRes.error });
      return;
    }

    const minWithdraw = store.platformSettings.minWithdrawalKes || 50;
    const amountRes = validatePaymentAmount(req.body?.amount, minWithdraw, 70000);
    if (!amountRes.valid) {
      res.status(400).json({ error: amountRes.error });
      return;
    }

    const mpesaBreakdown = calculateWithdrawalFee(amountRes.amount);
    const fee =
      withdrawalMethod === 'bank_transfer'
        ? store.platformSettings.bankTransferFeeKes
        : withdrawalMethod === 'airtel_money'
          ? store.platformSettings.airtelFeeKes
          : mpesaBreakdown.fee;
    const totalDeducted = amountRes.amount + fee;

    if (totalDeducted > user.balance) {
      res.status(400).json({
        error: `Insufficient available balance. Total including KSh ${fee} fee is KSh ${totalDeducted.toLocaleString('en-KE')}.`,
      });
      return;
    }

    user.balance -= totalDeducted;
    user.totalWithdrawals += amountRes.amount;

    const reference = generateTxReference('PW-WDR');
    const tx: WalletTransaction = {
      id: generateTxReference('TX'),
      userId: user.id,
      userName: user.fullName,
      reference,
      type: 'withdrawal',
      method: withdrawalMethod === 'bank_transfer' ? 'bank_transfer' : withdrawalMethod === 'airtel_money' ? 'airtel_money' : 'mpesa_withdrawal',
      amount: amountRes.amount,
      fee,
      netAmount: amountRes.amount,
      phone: phoneRes.normalized,
      status: 'processing', // Never mark successful until provider/admin confirms
      environment: 'live',
      providerMessage: `Queued for ${withdrawalMethod === 'bank_transfer' ? 'Bank Transfer' : withdrawalMethod === 'airtel_money' ? 'Airtel Money' : 'M-Pesa'} verification.`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.transactions.set(reference, tx);

    store.pushNotification(
      user.id,
      'Your withdrawal is being processed',
      `KSh ${amountRes.amount.toLocaleString('en-KE')} queued (${tx.reference}, fee KSh ${fee}). Status updates once confirmed.`,
      'info',
      'demo'
    );
    store.persist();

    res.status(201).json({
      transaction: tx,
      breakdown: {
        amount: amountRes.amount,
        fee,
        totalDeducted,
        netReceived: amountRes.amount,
        tierLabel:
          withdrawalMethod === 'bank_transfer'
            ? 'Bank transfer flat fee'
            : withdrawalMethod === 'airtel_money'
              ? 'Airtel Money flat fee'
              : mpesaBreakdown.tierLabel,
      },
      updatedUser: store.toPublicUser(user),
    });
  });

  app.patch('/api/wallet/profile', requireUser, (req, res) => {
    const user = (req as Request & { currentUser: StoredUser }).currentUser;
    const fullName = String(req.body?.fullName ?? user.fullName).trim();
    const county = String(req.body?.county ?? user.county).trim();
    const country = String(req.body?.country ?? user.country).trim();
    const rawPhone = String(req.body?.phone ?? user.phone).trim();
    const publicFeedConsent =
      req.body?.publicFeedConsent !== undefined ? Boolean(req.body.publicFeedConsent) : user.publicFeedConsent;

    if (fullName.length < 2 || fullName.length > 80) {
      res.status(400).json({ error: 'Full name must be between 2 and 80 characters.' });
      return;
    }
    const phoneRes = normalizeKenyanPhone(rawPhone);
    if (!phoneRes.valid) {
      res.status(400).json({ error: phoneRes.error });
      return;
    }

    user.fullName = fullName;
    user.county = county.slice(0, 50) || 'Nairobi';
    user.country = country.slice(0, 50) || 'Kenya';
    user.phone = phoneRes.normalized;
    user.publicFeedConsent = publicFeedConsent;
    store.persist();

    res.json({ user: store.toPublicUser(user) });
  });

  app.post('/api/wallet/notifications/read', requireUser, (req, res) => {
    const user = (req as Request & { currentUser: StoredUser }).currentUser;
    const list = store.userNotifications.get(user.id) ?? [];
    for (const n of list) n.read = true;
    store.persist();
    res.json({ notifications: list });
  });

  // --- Manual Pochi La Biashara Deposit / Payment Submission (always pending until admin confirms) ---
  app.post('/api/wallet/pochi-deposit', (req, res) => {
    const rawPhone = String(req.body?.phone ?? '');
    const payerName = String(req.body?.payerName ?? '').trim().slice(0, 80);
    const mpesaCode = String(req.body?.mpesaCode ?? '').trim().toUpperCase().replace(/[^A-Z0-9\s-]/g, '').slice(0, 160);
    const amountRes = validatePaymentAmount(req.body?.amount, 50, 150000);
    if (!amountRes.valid) {
      res.status(400).json({ error: amountRes.error });
      return;
    }

    const phoneRes = normalizeKenyanPhone(rawPhone);
    if (!phoneRes.valid) {
      res.status(400).json({ error: phoneRes.error || 'Enter the M-Pesa phone number you paid from.' });
      return;
    }

    const session = store.getSession(req.headers.authorization);
    const attachedUser = session?.role === 'user' ? store.users.get(session.userId) : undefined;
    const txUserId = attachedUser ? attachedUser.id : 'usr-amina';
    const txUserName = attachedUser ? attachedUser.fullName : payerName || 'Member (Pending)';
    const reference = generateTxReference('PW-POCHI');
    const nowIso = new Date().toISOString();

    const tx: WalletTransaction = {
      id: generateTxReference('TX'),
      userId: txUserId,
      userName: txUserName,
      reference,
      type: 'deposit',
      method: 'pochi_la_biashara',
      amount: amountRes.amount,
      fee: 0,
      netAmount: amountRes.amount,
      phone: phoneRes.normalized,
      status: 'pending',
      environment: 'live',
      mpesaCode: mpesaCode || undefined,
      providerMessage: `Payment (${store.platformSettings.pochiLaBiasharaNumber}) — awaiting verification${mpesaCode ? ` · M-Pesa ref: ${mpesaCode}` : ''}.`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    store.transactions.set(reference, tx);
    if (attachedUser) {
      store.pushNotification(
        attachedUser.id,
        'Payment pending verification',
        `Reference ${reference} for KSh ${amountRes.amount.toLocaleString('en-KE')} recorded. Contact WhatsApp ${store.platformSettings.whatsappNumber} for verification.`,
        'info',
        'live'
      );
    }
    store.logAudit({
      actor: txUserName,
      action: 'POCHI_PAYMENT_SUBMITTED',
      targetType: 'withdrawal',
      targetId: reference,
      amountKes: amountRes.amount,
      summary: `Incoming payment ${reference} (KSh ${amountRes.amount}) awaiting verification.`,
    });
    store.persist();

    res.status(201).json({
      reference,
      status: 'pending',
      amount: amountRes.amount,
      pochiNumber: store.platformSettings.pochiLaBiasharaNumber,
      whatsappNumber: store.platformSettings.whatsappNumber,
      transaction: tx,
    });
  });

  // --- Tiered Membership Plan Activation & Upgrade ---
  app.post('/api/plans/activate', requireUser, async (req, res) => {
    const user = (req as Request & { currentUser: StoredUser }).currentUser;
    const planId = req.body?.planId;
    const rawMethod = req.body?.paymentMethod;
    const paymentMethod =
      rawMethod === 'mpesa_stk'
        ? 'mpesa_stk'
        : rawMethod === 'pochi_la_biashara'
          ? 'pochi_la_biashara'
          : 'wallet';

    if (!isPaidPlanTier(planId)) {
      res.status(400).json({ error: 'Select a valid membership plan: Basic, Pro, or Elite.' });
      return;
    }

    const plans = getDefaultPlans(store.platformSettings);
    const amountDue = calculateUpgradeCostKes(user.planTier, planId, plans);
    if (amountDue <= 0) {
      res.status(409).json({
        error: `Your account already includes ${getPlanLabel(planId)} access.`,
      });
      return;
    }

    if (paymentMethod === 'pochi_la_biashara') {
      const phoneRes = normalizeKenyanPhone(String(req.body?.phone ?? user.phone));
      if (!phoneRes.valid) {
        res.status(400).json({ error: phoneRes.error || 'Enter the M-Pesa phone number you paid from.' });
        return;
      }
      const mpesaCode = String(req.body?.mpesaCode ?? '').trim().slice(0, 160);
      const reference = generateTxReference('PW-POCHI-PLAN');
      const nowIso = new Date().toISOString();

      const tx: WalletTransaction = {
        id: generateTxReference('TX'),
        userId: user.id,
        userName: user.fullName,
        reference,
        type: 'plan_activation',
        method: 'pochi_la_biashara',
        amount: amountDue,
        fee: 0,
        netAmount: amountDue,
        phone: phoneRes.normalized,
        status: 'pending', // NEVER auto-activate until admin verifies Pochi La Biashara message
        environment: 'live',
        planTier: planId,
        mpesaCode: mpesaCode || undefined,
        providerMessage: `Payment (${store.platformSettings.pochiLaBiasharaNumber}) for ${getPlanLabel(planId)} plan — awaiting verification${mpesaCode ? ` · M-Pesa: ${mpesaCode}` : ''}.`,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      store.transactions.set(reference, tx);
      store.pushNotification(
        user.id,
        `${getPlanLabel(planId)} Plan Payment Pending`,
        `Reference ${reference} for KSh ${amountDue.toLocaleString('en-KE')} recorded. Contact WhatsApp ${store.platformSettings.whatsappNumber} for activation.`,
        'info',
        'live'
      );
      store.logAudit({
        actor: user.fullName,
        action: 'POCHI_PLAN_SUBMITTED',
        targetType: 'plan',
        targetId: reference,
        amountKes: amountDue,
        summary: `${user.fullName} submitted payment ${reference} for ${getPlanLabel(planId)} plan (KSh ${amountDue}).`,
      });
      store.persist();

      res.status(201).json({
        mode: 'pochi_la_biashara',
        status: 'pending',
        reference,
        amount: amountDue,
        planId,
        pochiNumber: store.platformSettings.pochiLaBiasharaNumber,
        whatsappNumber: store.platformSettings.whatsappNumber,
        transaction: tx,
      });
      return;
    }

    if (paymentMethod === 'wallet') {
      if (user.balance < amountDue) {
        res.status(400).json({
          error: `Insufficient available balance. Upgrading to ${getPlanLabel(planId)} requires KSh ${amountDue.toLocaleString('en-KE')}.`,
        });
        return;
      }

      const reference = generateTxReference('PW-PLAN');
      const nowIso = new Date().toISOString();
      user.balance -= amountDue;
      user.planTier = planId;
      user.planActivatedAt = nowIso;
      user.activationFeePaid = true;
      user.verified = true;

      const tx: WalletTransaction = {
        id: generateTxReference('TX'),
        userId: user.id,
        userName: user.fullName,
        reference,
        type: 'plan_activation',
        method: 'wallet_plan',
        amount: amountDue,
        fee: 0,
        netAmount: amountDue,
        phone: user.phone,
        status: 'completed',
        environment: 'demo',
        planTier: planId,
        providerMessage: `Upgraded to ${getPlanLabel(planId)} plan from available wallet balance.`,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      store.transactions.set(reference, tx);
      store.pushNotification(
        user.id,
        `${getPlanLabel(planId)} Plan Activated`,
        `KSh ${amountDue.toLocaleString('en-KE')} applied from your wallet. ${getPlanLabel(planId)} task queues are now unlocked.`,
        'success',
        'demo'
      );
      store.logAudit({
        actor: user.fullName,
        action: 'PLAN_ACTIVATED',
        targetType: 'plan',
        targetId: user.id,
        amountKes: amountDue,
        summary: `${user.fullName} upgraded to ${getPlanLabel(planId)} plan via wallet balance (Ref: ${reference}).`,
      });
      store.persist();

      res.status(201).json({
        mode: 'wallet',
        status: 'success',
        reference,
        amount: amountDue,
        updatedUser: store.toPublicUser(user),
        transaction: tx,
      });
      return;
    }

    // M-Pesa STK Push payment flow (live Paystack if configured, clearly labeled sandbox demo otherwise)
    const phoneRes = normalizeKenyanPhone(String(req.body?.phone ?? user.phone));
    if (!phoneRes.valid) {
      res.status(400).json({ error: phoneRes.error || 'Enter a valid Kenyan M-Pesa number.' });
      return;
    }

    const secretKey = getPaystackSecret();
    const paystackMode = getPaystackMode();
    const environment: TransactionEnvironment = paystackMode === 'live' ? 'live' : 'demo';

    if (secretKey) {
      try {
        const apiRes = await fetch(PAYSTACK_CHARGE_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${secretKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: Math.round(amountDue * 100),
            currency: 'KES',
            email: user.email,
            mobile_money: {
              phone: phoneRes.normalized,
              provider: 'mpesa',
            },
          }),
        });

        const apiJson = (await apiRes.json().catch(() => ({}))) as {
          status?: boolean;
          message?: string;
          data?: {
            reference?: string;
            status?: string;
            display_text?: string;
          };
        };

        if (!apiRes.ok || !apiJson.status || !apiJson.data?.reference) {
          res.status(apiRes.status >= 400 ? apiRes.status : 502).json({
            error: apiJson.message || 'Could not start M-Pesa STK prompt for plan activation.',
          });
          return;
        }

        const reference = apiJson.data.reference;
        const status = (apiJson.data.status || 'pay_offline') as 'pay_offline' | 'success' | 'failed';
        const displayText =
          apiJson.data.display_text || 'Enter your M-Pesa PIN on your phone to activate your plan.';
        const nowIso = new Date().toISOString();

        const tx: WalletTransaction = {
          id: generateTxReference('TX'),
          userId: user.id,
          userName: user.fullName,
          reference,
          type: 'plan_activation',
          method: 'mpesa_stk',
          amount: amountDue,
          fee: 0,
          netAmount: amountDue,
          phone: phoneRes.normalized,
          status: status === 'success' ? 'completed' : status === 'failed' ? 'failed' : 'pay_offline',
          environment,
          planTier: planId,
          providerMessage: displayText,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        store.transactions.set(reference, tx);
        if (status === 'success') {
          store.markTransactionPaid(reference, displayText);
        }
        store.persist();

        res.status(201).json({
          reference,
          status,
          displayText,
          amount: amountDue,
          currency: 'KES',
          phone: phoneRes.normalized,
          mode: paystackMode,
          environment,
          planId,
        });
        return;
      } catch {
        res.status(502).json({ error: 'Network error contacting Paystack for M-Pesa prompt.' });
        return;
      }
    }

    // Sandbox Demo Mode when PAYSTACK_SECRET_KEY is not configured
    const reference = generateTxReference('PW-PLAN-DEMO');
    const nowIso = new Date().toISOString();
    const displayText = `Sandbox demo M-Pesa prompt created for ${getPlanLabel(planId)} plan (KSh ${amountDue.toLocaleString('en-KE')}). Confirm below to simulate payment.`;
    const tx: WalletTransaction = {
      id: generateTxReference('TX'),
      userId: user.id,
      userName: user.fullName,
      reference,
      type: 'plan_activation',
      method: 'mpesa_stk',
      amount: amountDue,
      fee: 0,
      netAmount: amountDue,
      phone: phoneRes.normalized,
      status: 'pay_offline',
      environment: 'demo',
      planTier: planId,
      providerMessage: displayText,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    store.transactions.set(reference, tx);
    store.persist();

    res.status(201).json({
      reference,
      status: 'pay_offline',
      displayText,
      amount: amountDue,
      currency: 'KES',
      phone: phoneRes.normalized,
      mode: 'sandbox_demo',
      environment: 'demo',
      planId,
    });
  });

  // --- Admin Authentication & Claim Flow ---
  app.get('/api/admin/status', (_req, res) => {
    res.json({
      envPasscodeSet: Boolean(getAdminPasscodeFromEnv()),
      claimed: Boolean(store.adminPasswordHash),
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    if (getAdminPasscodeFromEnv()) {
      res.status(403).json({ error: 'Admin passcode is managed via ADMIN_PASSCODE environment secret.' });
      return;
    }
    if (store.adminPasswordHash) {
      res.status(403).json({ error: 'Admin access has already been claimed. Please sign in.' });
      return;
    }
    const password = String(req.body?.password ?? '');
    if (password.length < 8) {
      res.status(400).json({ error: 'Choose an admin password with at least 8 characters.' });
      return;
    }

    store.adminPasswordHash = hashSecret(password);
    store.persist();
    const session = store.createSession('admin', 'admin');
    res.status(201).json({ token: session.token });
  });

  app.post('/api/admin/login', (req, res) => {
    const password = String(req.body?.password ?? '');
    if (!password) {
      res.status(400).json({ error: 'Enter the admin password.' });
      return;
    }

    const envPasscode = getAdminPasscodeFromEnv();
    let authenticated = false;

    if (envPasscode) {
      authenticated = safeEqualStrings(password, envPasscode);
    } else if (store.adminPasswordHash) {
      authenticated = verifySecret(password, store.adminPasswordHash);
    } else {
      res.status(409).json({ error: 'Admin password has not been set yet. Complete first-run setup.' });
      return;
    }

    if (!authenticated) {
      res.status(401).json({ error: 'Incorrect admin password.' });
      return;
    }

    const session = store.createSession('admin', 'admin');
    res.json({ token: session.token });
  });

  // --- Protected Admin Endpoints ---
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const allUsers = Array.from(store.users.values()).map((u) => store.toPublicUser(u));
    const allTxs = store.getAllTransactions();
    const allTasks = store.getAllTasks();
    const allSubs = store.getAllSubmissions();
    const allRefs = store.getAllReferrals();
    const demoTxs = allTxs.filter((t) => t.environment === 'demo');
    const liveTxs = allTxs.filter((t) => t.environment === 'live');

    res.json({
      metrics: {
        totalUsers: allUsers.length,
        activeUsers: allUsers.filter((u) => u.status === 'active').length,
        verifiedUsers: allUsers.filter((u) => u.verified).length,
        suspendedUsers: allUsers.filter((u) => u.status === 'suspended').length,
        publishedTasks: allTasks.filter((t) => t.published).length,
        pendingSubmissions: allSubs.filter((s) => s.status === 'pending_review').length,
        approvedSubmissions: allSubs.filter((s) => s.status === 'approved').length,
        pendingWithdrawals: allTxs.filter((t) => t.type === 'withdrawal' && (t.status === 'pending' || t.status === 'processing')).length,
        demoTransactions: demoTxs.length,
        liveTransactions: liveTxs.length,
        demoVolume: demoTxs.filter((t) => t.status === 'completed').reduce((s, t) => s + t.amount, 0),
        liveVolume: liveTxs.filter((t) => t.status === 'completed').reduce((s, t) => s + t.amount, 0),
        pendingPrompts: allTxs.filter((t) => t.status === 'pay_offline' || t.status === 'pending').length,
        supportTicketsCount: store.supportTickets.length,
        totalReferrals: allRefs.length,
        totalReferralRewardsKes: allRefs
          .filter((r) => r.status === 'credited')
          .reduce((s, r) => s + r.rewardKes, 0),
      },
      users: allUsers,
      tasks: allTasks,
      submissions: allSubs,
      transactions: allTxs,
      referrals: allRefs,
      auditLogs: store.auditLogs,
      templates: store.notificationTemplates,
      notificationSettings: store.notificationSettings,
      platformSettings: store.platformSettings,
      supportTickets: store.supportTickets,
      paystackConfigured: getPaystackMode() !== 'sandbox_demo',
      paystackMode: getPaystackMode(),
    });
  });

  app.post('/api/admin/tasks', requireAdmin, (req, res) => {
    const check = validateNewTaskPayload(req.body ?? {});
    if (!check.valid) {
      res.status(400).json({ error: check.error });
      return;
    }

    const totalSlots = Math.round(Number(req.body.totalSlots));
    const task: TaskItem = {
      id: generateTxReference('TSK').toLowerCase(),
      title: String(req.body.title).trim(),
      category: String(req.body.category) as TaskCategory,
      shortDescription: String(req.body.shortDescription).trim(),
      instructions: String(req.body.instructions ?? 'Complete all steps carefully and provide verifiable evidence.')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      requirements: String(req.body.requirements ?? 'Verified PESAWAVE account')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      rewardKes: Math.round(Number(req.body.rewardKes)),
      estimatedMinutes: Math.round(Number(req.body.estimatedMinutes)),
      difficulty: (['beginner', 'intermediate', 'advanced'].includes(req.body.difficulty)
        ? req.body.difficulty
        : 'beginner') as TaskDifficulty,
      requiredPlan: isPaidPlanTier(req.body.requiredPlan)
        ? req.body.requiredPlan
        : resolveTaskRequiredPlan({ rewardKes: Math.round(Number(req.body.rewardKes)) }),
      totalSlots,
      remainingSlots: totalSlots,
      sponsorLabel: String(req.body.sponsorLabel ?? 'Funded Demo Task').trim().slice(0, 60),
      fundingStatus: req.body.fundingStatus === 'funded_live' ? 'funded_live' : 'funded_demo',
      evidencePrompt: String(req.body.evidencePrompt ?? 'Summarize your completed work and include verification notes.').trim(),
      popularity: 75,
      published: true,
      createdAt: new Date().toISOString(),
    };

    store.tasks.set(task.id, task);
    store.logAudit({
      actor: 'Admin Portal',
      action: 'TASK_CREATED',
      targetType: 'task',
      targetId: task.id,
      amountKes: task.rewardKes,
      summary: `Published task "${task.title}" (KSh ${task.rewardKes}, ${task.totalSlots} slots).`,
    });
    store.persist();
    res.status(201).json({ task });
  });

  app.patch('/api/admin/tasks/:id', requireAdmin, (req, res) => {
    const task = store.tasks.get(String(req.params.id || ''));
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }

    if (req.body?.rewardKes !== undefined) {
      const nextReward = Math.round(Number(req.body.rewardKes));
      if (!Number.isFinite(nextReward) || nextReward < 20 || nextReward > 50000) {
        res.status(400).json({ error: 'Payout must be between KSh 20 and KSh 50,000.' });
        return;
      }
      task.rewardKes = nextReward;
    }
    if (req.body?.published !== undefined) {
      task.published = Boolean(req.body.published);
    }
    if (req.body?.remainingSlots !== undefined) {
      task.remainingSlots = Math.max(0, Math.round(Number(req.body.remainingSlots)));
    }
    if (isPaidPlanTier(req.body?.requiredPlan)) {
      task.requiredPlan = req.body.requiredPlan;
    }

    store.logAudit({
      actor: 'Admin Portal',
      action: 'TASK_UPDATED',
      targetType: 'task',
      targetId: task.id,
      amountKes: task.rewardKes,
      summary: `Updated task "${task.title}" (payout KSh ${task.rewardKes}, published: ${task.published}).`,
    });
    store.persist();
    res.json({ task });
  });

  app.post('/api/admin/submissions/:id/review', requireAdmin, (req, res) => {
    const decision = req.body?.decision === 'rejected' ? 'rejected' : 'approved';
    const note = String(req.body?.reviewNote ?? '');
    const updated = store.reviewSubmission(String(req.params.id || ''), decision, note, 'Admin Portal');
    if (!updated) {
      res.status(404).json({ error: 'Submission not found or already reviewed.' });
      return;
    }
    res.json({ submission: updated });
  });

  app.patch('/api/admin/withdrawals/:reference/status', requireAdmin, (req, res) => {
    const allowed: TransactionStatus[] = ['pending', 'processing', 'completed', 'failed'];
    const nextStatus = String(req.body?.status ?? '') as TransactionStatus;
    if (!allowed.includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid withdrawal status.' });
      return;
    }
    const note = String(req.body?.note ?? '').trim();
    const updated = store.updateWithdrawalStatus(String(req.params.reference || ''), nextStatus, note, 'Admin Portal');
    if (!updated) {
      res.status(404).json({ error: 'Withdrawal reference not found.' });
      return;
    }
    res.json({ transaction: updated });
  });

  app.post('/api/admin/payments/:reference/review', requireAdmin, (req, res) => {
    const reference = String(req.params.reference || '').trim();
    const tx = store.transactions.get(reference);
    if (!tx || (tx.type !== 'deposit' && tx.type !== 'plan_activation' && tx.type !== 'activation_fee')) {
      res.status(404).json({ error: 'Incoming payment reference not found.' });
      return;
    }
    const decision = req.body?.decision === 'reject' ? 'reject' : 'approve';
    const note = String(req.body?.note ?? '').trim();

    if (decision === 'reject') {
      const updated = store.markTransactionFailed(
        reference,
        note || 'Pochi La Biashara payment could not be verified by Admin Operations.'
      );
      store.logAudit({
        actor: 'Admin Portal',
        action: 'PAYMENT_REJECTED',
        targetType: tx.type === 'plan_activation' ? 'plan' : 'withdrawal',
        targetId: reference,
        amountKes: tx.amount,
        summary: `Rejected manual payment ${reference} (${tx.userName}, KSh ${tx.amount}).`,
      });
      store.persist();
      res.json({ transaction: updated });
      return;
    }

    const updated = store.markTransactionPaid(
      reference,
      note || `Verified Pochi La Biashara payment (${store.platformSettings.pochiLaBiasharaNumber}) by Admin Operations.`
    );
    store.logAudit({
      actor: 'Admin Portal',
      action: 'PAYMENT_APPROVED',
      targetType: tx.type === 'plan_activation' ? 'plan' : 'withdrawal',
      targetId: reference,
      amountKes: tx.amount,
      summary: `Approved manual payment ${reference} (${tx.userName}, KSh ${tx.amount}).`,
    });
    store.persist();
    res.json({ transaction: updated });
  });

  app.patch('/api/admin/users/:id/status', requireAdmin, (req, res) => {
    const userId = String(req.params.id || '');
    const status = req.body?.status === 'suspended' ? 'suspended' : 'active';
    const updated = store.setUserStatus(userId, status);
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    store.logAudit({
      actor: 'Admin Portal',
      action: status === 'suspended' ? 'USER_SUSPENDED' : 'USER_ACTIVATED',
      targetType: 'user',
      targetId: updated.id,
      summary: `Set ${updated.fullName} account status to ${status}.`,
    });
    store.persist();
    res.json({ user: store.toPublicUser(updated) });
  });

  app.patch('/api/admin/users/:id/verify', requireAdmin, (req, res) => {
    const userId = String(req.params.id || '');
    const verified = Boolean(req.body?.verified);
    const updated = store.setUserVerified(userId, verified, 'Admin Portal');
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: store.toPublicUser(updated) });
  });

  app.patch('/api/admin/settings', requireAdmin, (req, res) => {
    const body = req.body ?? {};
    const prev = store.platformSettings;
    store.platformSettings = {
      activationFeeEnabled:
        body.activationFeeEnabled !== undefined ? Boolean(body.activationFeeEnabled) : prev.activationFeeEnabled,
      activationFeeKes:
        body.activationFeeKes !== undefined ? Math.max(0, Math.min(2000, Math.round(Number(body.activationFeeKes)))) : prev.activationFeeKes,
      basicPlanPriceKes:
        body.basicPlanPriceKes !== undefined ? Math.max(50, Math.min(10000, Math.round(Number(body.basicPlanPriceKes)))) : prev.basicPlanPriceKes,
      proPlanPriceKes:
        body.proPlanPriceKes !== undefined ? Math.max(100, Math.min(50000, Math.round(Number(body.proPlanPriceKes)))) : prev.proPlanPriceKes,
      elitePlanPriceKes:
        body.elitePlanPriceKes !== undefined ? Math.max(200, Math.min(100000, Math.round(Number(body.elitePlanPriceKes)))) : prev.elitePlanPriceKes,
      referralRewardKes:
        body.referralRewardKes !== undefined ? Math.max(0, Math.min(2000, Math.round(Number(body.referralRewardKes)))) : prev.referralRewardKes,
      minWithdrawalKes:
        body.minWithdrawalKes !== undefined ? Math.max(20, Math.min(5000, Math.round(Number(body.minWithdrawalKes)))) : prev.minWithdrawalKes,
      pochiLaBiasharaNumber:
        body.pochiLaBiasharaNumber !== undefined ? String(body.pochiLaBiasharaNumber).replace(/[^\d]/g, '').slice(0, 15) : prev.pochiLaBiasharaNumber,
      whatsappNumber:
        body.whatsappNumber !== undefined ? String(body.whatsappNumber).replace(/[^\d+]/g, '').slice(0, 20) : prev.whatsappNumber,
      supportEmail:
        body.supportEmail !== undefined && validateEmail(String(body.supportEmail))
          ? String(body.supportEmail).trim()
          : prev.supportEmail,
      publicFeedEnabled:
        body.publicFeedEnabled !== undefined ? Boolean(body.publicFeedEnabled) : prev.publicFeedEnabled,
      mpesaFeeLabel: String(body.mpesaFeeLabel ?? prev.mpesaFeeLabel).slice(0, 80),
      bankTransferFeeKes:
        body.bankTransferFeeKes !== undefined ? Math.max(0, Math.min(500, Math.round(Number(body.bankTransferFeeKes)))) : prev.bankTransferFeeKes,
      airtelFeeKes:
        body.airtelFeeKes !== undefined ? Math.max(0, Math.min(500, Math.round(Number(body.airtelFeeKes)))) : prev.airtelFeeKes,
    };

    store.logAudit({
      actor: 'Admin Portal',
      action: 'SETTINGS_UPDATED',
      targetType: 'settings',
      targetId: 'platform',
      summary: `Updated settings (Pochi: ${store.platformSettings.pochiLaBiasharaNumber}, WhatsApp: ${store.platformSettings.whatsappNumber}, Basic KSh ${store.platformSettings.basicPlanPriceKes}, Pro KSh ${store.platformSettings.proPlanPriceKes}, Elite KSh ${store.platformSettings.elitePlanPriceKes}).`,
    });
    store.persist();
    res.json({ platformSettings: store.platformSettings });
  });

  app.patch('/api/admin/support/:id/resolve', requireAdmin, (req, res) => {
    const ticket = store.supportTickets.find((t) => t.id === String(req.params.id || ''));
    if (!ticket) {
      res.status(404).json({ error: 'Support ticket not found.' });
      return;
    }
    ticket.status = ticket.status === 'resolved' ? 'open' : 'resolved';
    store.persist();
    res.json({ ticket });
  });

  app.get('/api/public/payment-popups', (_req, res) => {
    res.json({
      popups: store.notificationTemplates.filter((t) => t.enabled),
      notificationSettings: store.notificationSettings,
    });
  });

  app.post('/api/admin/notifications/template', requireAdmin, (req, res) => {
    const rawName = String(req.body?.fullName ?? req.body?.firstNameInitial ?? '').trim();
    const action = (['deposit', 'withdrawal', 'task_approved', 'referral'].includes(req.body?.action)
      ? req.body.action
      : 'withdrawal') as 'deposit' | 'withdrawal' | 'task_approved' | 'referral';
    const method = (['M-Pesa', 'Airtel Money', 'Bank Transfer', 'Task Wallet'].includes(req.body?.method)
      ? req.body.method
      : 'M-Pesa') as 'M-Pesa' | 'Airtel Money' | 'Bank Transfer' | 'Task Wallet';
    const location = String(req.body?.location ?? 'Nairobi').trim().slice(0, 40) || 'Kenya';
    const amountRes = validatePaymentAmount(req.body?.amount, 20, 500000);

    if (rawName.length < 2 || rawName.length > 48) {
      res.status(400).json({ error: 'Enter a full name (2 to 48 characters).' });
      return;
    }
    if (!amountRes.valid) {
      res.status(400).json({ error: amountRes.error });
      return;
    }

    store.recordPaymentPopup({
      fullName: rawName,
      action,
      method,
      location,
      amount: amountRes.amount,
      message: String(req.body?.message ?? '').trim().slice(0, 140) || undefined,
      source: 'demo_seed',
    });
    store.persist();
    res.status(201).json({ templates: store.notificationTemplates });
  });

  app.patch('/api/admin/notifications/template/:id', requireAdmin, (req, res) => {
    const id = String(req.params.id || '');
    const record = store.notificationTemplates.find((t) => t.id === id);
    if (!record) {
      res.status(404).json({ error: 'Payment popup record not found.' });
      return;
    }
    if (typeof req.body?.enabled === 'boolean') {
      record.enabled = req.body.enabled;
    } else {
      record.enabled = !record.enabled;
    }
    store.persist();
    res.json({ templates: store.notificationTemplates, record });
  });

  app.delete('/api/admin/notifications/template/:id', requireAdmin, (req, res) => {
    const id = String(req.params.id || '');
    store.notificationTemplates = store.notificationTemplates.filter((t) => t.id !== id);
    store.persist();
    res.json({ templates: store.notificationTemplates });
  });

  app.patch('/api/admin/notifications/settings', requireAdmin, (req, res) => {
    const enabled = Boolean(req.body?.enabled ?? store.notificationSettings.enabled);
    const minIntervalSec = Math.max(5, Math.min(30, Number(req.body?.minIntervalSec ?? 6)));
    const maxIntervalSec = Math.max(
      minIntervalSec,
      Math.min(60, Number(req.body?.maxIntervalSec ?? 13))
    );
    store.notificationSettings = { enabled, minIntervalSec, maxIntervalSec };
    store.persist();
    res.json({ notificationSettings: store.notificationSettings });
  });

  // --- Unknown API Route Fallback ---
  app.all('/api/{*splat}', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // --- Vite Dev Middleware / Production Static Assets ---
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PESAWAVE server listening on http://localhost:${PORT} (mode: ${getPaystackMode()})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PESAWAVE server:', err);
  process.exit(1);
});
