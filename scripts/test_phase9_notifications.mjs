import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import crypto from 'crypto';
import { notificationService } from '../src/lib/services/notificationService.js';
import { pool as appPool } from '../src/lib/db/db.js';

const { Pool } = pg;
const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';
const pool = new Pool({ connectionString });

test('Phase 9 Verification: User Notifications & Preferences', async (t) => {
  const client = await pool.connect();
  const testRunId = crypto.randomBytes(4).toString('hex');
  const org1Id = `org-notif-1-${testRunId}`;
  const org2Id = `org-notif-2-${testRunId}`;
  const user1Id = crypto.randomUUID();
  const user2Id = crypto.randomUUID();

  // Setup test organizations & users
  await client.query(`
    INSERT INTO public.organizations (id, name, slug, industry, telephony_rate_per_min)
    VALUES 
      ($1, 'Acme Real Estate', 'acme-${testRunId}', 'REAL_ESTATE', 3.50),
      ($2, 'Nexus Healthcare', 'nexus-${testRunId}', 'HEALTHCARE', 3.50)
    ON CONFLICT (id) DO NOTHING
  `, [org1Id, org2Id]);

  await client.query(`
    INSERT INTO public.users (id, email, password_hash, full_name)
    VALUES 
      ($1, 'user1_${testRunId}@example.com', 'hash1', 'Test User 1'),
      ($2, 'user2_${testRunId}@example.com', 'hash2', 'Test User 2')
    ON CONFLICT (id) DO NOTHING
  `, [user1Id, user2Id]);

  t.after(async () => {
    try {
      await client.query('DELETE FROM public.notifications WHERE organization_id IN ($1, $2)', [org1Id, org2Id]);
      await client.query('DELETE FROM public.user_notification_preferences WHERE organization_id IN ($1, $2)', [org1Id, org2Id]);
      await client.query('DELETE FROM public.users WHERE id IN ($1, $2)', [user1Id, user2Id]);
      await client.query('DELETE FROM public.organizations WHERE id IN ($1, $2)', [org1Id, org2Id]);
    } catch (e) {
      console.error('Cleanup error:', e);
    } finally {
      client.release();
      await pool.end();
      await appPool.end();
    }
  });

  // -------------------------------------------------------------------------
  // TEST 1: Default Preferences Provisioning & User Customization
  // -------------------------------------------------------------------------
  await t.test('1. Default Preferences Provisioning & Updates', async () => {
    // Auto-provision default preferences
    const defaultPrefs = await notificationService.getPreferences(user1Id, org1Id);
    assert.ok(defaultPrefs, 'Preferences should be returned');
    assert.equal(defaultPrefs.userId, user1Id);
    assert.equal(defaultPrefs.organizationId, org1Id);
    assert.equal(defaultPrefs.inAppCampaigns, true, 'Default inAppCampaigns should be true');
    assert.equal(defaultPrefs.inAppCalls, true, 'Default inAppCalls should be true');
    assert.equal(defaultPrefs.emailCampaigns, false, 'Default emailCampaigns should be false');
    assert.equal(defaultPrefs.emailBilling, true, 'Default emailBilling should be true');

    // Update preferences (e.g. disable inAppCalls, enable emailCampaigns)
    const updated = await notificationService.updatePreferences(user1Id, org1Id, {
      inAppCalls: false,
      emailCampaigns: true,
    });

    assert.equal(updated.inAppCalls, false, 'inAppCalls must be updated to false');
    assert.equal(updated.emailCampaigns, true, 'emailCampaigns must be updated to true');
    assert.equal(updated.inAppCampaigns, true, 'inAppCampaigns must remain true');

    // Re-fetch to ensure database persistence
    const refetched = await notificationService.getPreferences(user1Id, org1Id);
    assert.equal(refetched.inAppCalls, false);
    assert.equal(refetched.emailCampaigns, true);
  });

  // -------------------------------------------------------------------------
  // TEST 2: In-App Notification Creation & Idempotency / Deduplication
  // -------------------------------------------------------------------------
  await t.test('2. Notification Creation & Idempotency / Deduplication', async () => {
    const idemKey = `campaign:camp-100:RUNNING:${testRunId}`;

    // First creation
    const res1 = await notificationService.createNotification({
      organizationId: org1Id,
      userId: user1Id,
      category: 'CAMPAIGN',
      type: 'CAMPAIGN_STARTED',
      title: 'Campaign Started: Festive Outreach',
      message: 'Campaign has started dispatching calls.',
      priority: 'INFO',
      link: '/dashboard/campaigns/camp-100',
      idempotencyKey: idemKey,
    });

    assert.equal(res1.created, true);
    assert.ok(res1.notification);
    assert.equal(res1.notification.title, 'Campaign Started: Festive Outreach');
    assert.equal(res1.notification.isRead, false);
    assert.equal(res1.notification.priority, 'INFO');

    // Duplicate creation with same idempotency key
    const res2 = await notificationService.createNotification({
      organizationId: org1Id,
      userId: user1Id,
      category: 'CAMPAIGN',
      type: 'CAMPAIGN_STARTED',
      title: 'Campaign Started: Festive Outreach',
      message: 'Campaign has started dispatching calls.',
      priority: 'INFO',
      link: '/dashboard/campaigns/camp-100',
      idempotencyKey: idemKey,
    });

    assert.equal(res2.created, false, 'Duplicate creation must be prevented');
    assert.equal(res2.reason, 'DUPLICATE_IDEMPOTENCY_KEY');
    assert.equal(res2.notification.id, res1.notification.id, 'Must return the existing notification');
  });

  // -------------------------------------------------------------------------
  // TEST 3: User Notification Preferences Enforcement
  // -------------------------------------------------------------------------
  await t.test('3. User Notification Preferences Enforcement', async () => {
    // In Test 1, we disabled inAppCalls for user1Id.
    // Creating a CALL notification should be rejected by user preference.
    const res = await notificationService.createNotification({
      organizationId: org1Id,
      userId: user1Id,
      category: 'CALL',
      type: 'CALL_COMPLETED',
      title: 'Call Completed: +919876543210',
      message: 'Call duration 45 seconds.',
    });

    assert.equal(res.created, false, 'Should not create notification when user disabled that category');
    assert.equal(res.reason, 'DISABLED_BY_USER_PREFERENCE');

    // Re-enable inAppCalls
    await notificationService.updatePreferences(user1Id, org1Id, { inAppCalls: true });

    // Now it should succeed
    const resAfterEnable = await notificationService.createNotification({
      organizationId: org1Id,
      userId: user1Id,
      category: 'CALL',
      type: 'CALL_COMPLETED',
      title: 'Call Completed: +919876543210',
      message: 'Call duration 45 seconds.',
    });
    assert.equal(resAfterEnable.created, true, 'Should create notification after preference re-enabled');
  });

  // -------------------------------------------------------------------------
  // TEST 4: Honest Email Provider Handling (Never Fake Delivery)
  // -------------------------------------------------------------------------
  await t.test('4. Honest Email Provider Handling (No False Delivery Claims)', async () => {
    // Enable email for appointments
    await notificationService.updatePreferences(user1Id, org1Id, { emailAppointments: true });

    // Create appointment notification without configured email credentials
    const res = await notificationService.createNotification({
      organizationId: org1Id,
      userId: user1Id,
      category: 'APPOINTMENT',
      type: 'APPOINTMENT_CONFIRMED',
      title: 'Appointment Booked: Product Demo',
      message: 'Scheduled for tomorrow at 2:00 PM IST',
      priority: 'SUCCESS',
    });

    assert.equal(res.created, true);
    assert.notEqual(res.notification.emailStatus, 'SENT', 'Must NEVER claim email was delivered when no provider is active');
    assert.equal(res.notification.emailStatus, 'NOT_CONFIGURED', 'Must record NOT_CONFIGURED when no email provider is present');
    assert.ok(res.notification.emailError?.includes('No outbound email provider'), 'Must log honest explanation');
  });

  // -------------------------------------------------------------------------
  // TEST 5: Real Event Types (Campaigns, Calls, Appointments, Billing, Integrations)
  // -------------------------------------------------------------------------
  await t.test('5. Lifecycle Event Types Creation & Metadata Persistence', async () => {
    // 5a. Billing Invoice
    const billNotif = await notificationService.createNotification({
      organizationId: org1Id,
      category: 'BILLING',
      type: 'INVOICE_GENERATED',
      title: 'Invoice Generated: INV-2026-001',
      message: 'Total amount due: ₹4,500.00',
      priority: 'INFO',
      link: '/dashboard/billing/invoices',
      metadata: { invoiceNumber: 'INV-2026-001', amountInr: 4500 },
    });
    assert.equal(billNotif.created, true);
    assert.equal(billNotif.notification.category, 'BILLING');
    assert.equal(billNotif.notification.metadata.amountInr, 4500);

    // 5b. Integration Failure Alert
    const intNotif = await notificationService.createNotification({
      organizationId: org1Id,
      category: 'INTEGRATION',
      type: 'INTEGRATION_FAILURE',
      title: 'CRM Webhook Delivery Failed',
      message: 'Destination URL https://api.crm.com/webhook returned 504 Gateway Timeout',
      priority: 'WARNING',
      link: '/dashboard/settings/integrations',
      metadata: { destinationUrl: 'https://api.crm.com/webhook', status: 504 },
    });
    assert.equal(intNotif.created, true);
    assert.equal(intNotif.notification.category, 'INTEGRATION');
    assert.equal(intNotif.notification.priority, 'WARNING');
  });

  // -------------------------------------------------------------------------
  // TEST 6: In-App Notification Center Listing & Unread Count
  // -------------------------------------------------------------------------
  await t.test('6. In-App Notification Center Listing & Unread Count', async () => {
    const list = await notificationService.listNotifications({
      organizationId: org1Id,
      userId: user1Id,
      limit: 20,
    });

    assert.ok(list.notifications.length >= 3, 'Should list notifications for this user/org');
    assert.ok(list.unreadCount >= 3, 'Unread count should reflect unread items');

    // Fast unread count query
    const unreadCount = await notificationService.getUnreadCount(org1Id, user1Id);
    assert.equal(unreadCount, list.unreadCount, 'getUnreadCount must match list unread count');

    // Filter by category
    const billingOnly = await notificationService.listNotifications({
      organizationId: org1Id,
      userId: user1Id,
      category: 'BILLING',
    });
    assert.ok(billingOnly.notifications.every((n) => n.category === 'BILLING'));
  });

  // -------------------------------------------------------------------------
  // TEST 7: Mark Single as Read & Mark All as Read
  // -------------------------------------------------------------------------
  await t.test('7. Mark Single as Read & Mark All as Read', async () => {
    const listBefore = await notificationService.listNotifications({
      organizationId: org1Id,
      userId: user1Id,
    });
    const firstUnread = listBefore.notifications.find((n) => !n.isRead);
    assert.ok(firstUnread, 'Should have at least one unread notification');

    // Mark single notification as read
    const marked = await notificationService.markAsRead(firstUnread.id, org1Id, user1Id);
    assert.ok(marked);
    assert.equal(marked.isRead, true);
    assert.ok(marked.readAt, 'readAt timestamp must be set');

    const countAfterOne = await notificationService.getUnreadCount(org1Id, user1Id);
    assert.equal(countAfterOne, listBefore.unreadCount - 1);

    // Mark all as read
    const updatedCount = await notificationService.markAllAsRead(org1Id, user1Id);
    assert.ok(updatedCount >= 1);

    const countAfterAll = await notificationService.getUnreadCount(org1Id, user1Id);
    assert.equal(countAfterAll, 0, 'Unread count must be 0 after marking all read');
  });

  // -------------------------------------------------------------------------
  // TEST 8: Notification Dismissal / Deletion
  // -------------------------------------------------------------------------
  await t.test('8. Notification Dismissal / Deletion', async () => {
    // Create temporary notification
    const temp = await notificationService.createNotification({
      organizationId: org1Id,
      userId: user1Id,
      category: 'SYSTEM',
      type: 'SYSTEM_ANNOUNCEMENT',
      title: 'Temporary Notice',
      message: 'This will be dismissed',
    });

    assert.equal(temp.created, true);

    // Delete it
    const deleted = await notificationService.deleteNotification(temp.notification.id, org1Id, user1Id);
    assert.equal(deleted, true);

    // Verify deletion
    const list = await notificationService.listNotifications({
      organizationId: org1Id,
      userId: user1Id,
    });
    const found = list.notifications.find((n) => n.id === temp.notification.id);
    assert.equal(found, undefined, 'Deleted notification must not appear in list');
  });

  // -------------------------------------------------------------------------
  // TEST 9: Strict Multi-Tenant Boundary Isolation Across All Endpoints
  // -------------------------------------------------------------------------
  await t.test('9. Strict Multi-Tenant Boundary Isolation Across All Endpoints', async () => {
    // Create notification in Org 2
    const org2Notif = await notificationService.createNotification({
      organizationId: org2Id,
      userId: user2Id,
      category: 'CAMPAIGN',
      type: 'CAMPAIGN_STARTED',
      title: 'Org 2 Confidential Campaign',
      message: 'Secret dispatch',
    });
    assert.equal(org2Notif.created, true);

    // Org 1 User queries notifications -> Org 2 notification MUST NOT appear
    const org1List = await notificationService.listNotifications({
      organizationId: org1Id,
      userId: user1Id,
    });
    const leak = org1List.notifications.find((n) => n.id === org2Notif.notification.id);
    assert.equal(leak, undefined, 'Org 2 notification must never leak to Org 1');

    // Org 1 User attempts to mark Org 2 notification as read
    const hackRead = await notificationService.markAsRead(org2Notif.notification.id, org1Id, user1Id);
    assert.equal(hackRead, null, 'Cross-tenant mark-read attempt must return null');

    // Org 1 User attempts to delete Org 2 notification
    const hackDelete = await notificationService.deleteNotification(org2Notif.notification.id, org1Id, user1Id);
    assert.equal(hackDelete, false, 'Cross-tenant delete attempt must fail');
  });
});
