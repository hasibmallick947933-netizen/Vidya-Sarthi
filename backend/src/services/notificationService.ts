import { NotificationDTO } from "@vidya-sarthi/shared";
import { getFirebaseAdminApp, isFirebaseConfigured } from "../config/firebase";
import { AppError } from "../middleware/errorHandler";
import { NotificationDocument, NotificationModel, UserModel } from "../models";

function mapNotification(doc: NotificationDocument): NotificationDTO {
  return {
    id: String(doc._id),
    title: doc.title,
    body: doc.body,
    category: doc.category,
    isRead: doc.isRead,
    readAt: doc.readAt?.toISOString(),
    createdAt: doc.createdAt.toISOString(),
  };
}

export async function dispatchNotification(input: {
  recipientUserIds: string[];
  title: string;
  body: string;
  category: NotificationDTO["category"];
  metadata?: Record<string, unknown>;
}): Promise<void> {
  if (input.recipientUserIds.length === 0) return;

  await NotificationModel.insertMany(
    input.recipientUserIds.map((uid) => ({
      recipientUserId: uid,
      title: input.title,
      body: input.body,
      category: input.category,
      metadata: input.metadata,
    }))
  );

  // Best-effort FCM push delivery when Firebase Admin is configured
  if (!isFirebaseConfigured()) return;
  try {
    const users = await UserModel.find({ _id: { $in: input.recipientUserIds } })
      .select("fcmTokens")
      .lean();
    const tokens = users.flatMap((u) => u.fcmTokens ?? []).filter(Boolean);
    if (tokens.length === 0) return;

    await getFirebaseAdminApp().messaging().sendEachForMulticast({
      tokens,
      notification: { title: input.title, body: input.body },
      data: { category: input.category },
    });
  } catch {
    // Do not fail primary transaction if FCM push fails
  }
}

export async function registerFcmToken(userId: string, token: string): Promise<void> {
  await UserModel.findByIdAndUpdate(userId, { $addToSet: { fcmTokens: token } });
}

export async function unregisterFcmToken(userId: string, token: string): Promise<void> {
  await UserModel.findByIdAndUpdate(userId, { $pull: { fcmTokens: token } });
}

export async function listNotificationsForUser(
  userId: string,
  unreadOnly = false
): Promise<{ items: NotificationDTO[]; unreadCount: number }> {
  const filter: Record<string, unknown> = { recipientUserId: userId };
  if (unreadOnly) filter.isRead = false;

  const [docs, unreadCount] = await Promise.all([
    NotificationModel.find(filter).sort({ createdAt: -1 }).limit(40),
    NotificationModel.countDocuments({ recipientUserId: userId, isRead: false }),
  ]);

  return { items: docs.map(mapNotification), unreadCount };
}

export async function markNotificationRead(
  userId: string,
  notificationId: string
): Promise<NotificationDTO> {
  const doc = await NotificationModel.findOneAndUpdate(
    { _id: notificationId, recipientUserId: userId },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  );
  if (!doc) {
    throw new AppError(404, "NOTIFICATION_NOT_FOUND", "Notification not found.");
  }
  return mapNotification(doc);
}

export async function markAllNotificationsRead(userId: string): Promise<{ updated: number }> {
  const res = await NotificationModel.updateMany(
    { recipientUserId: userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return { updated: res.modifiedCount };
}
