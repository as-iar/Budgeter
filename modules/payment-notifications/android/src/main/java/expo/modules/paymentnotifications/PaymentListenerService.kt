package expo.modules.paymentnotifications

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.os.Build
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import java.text.NumberFormat
import java.util.Locale

class PaymentListenerService : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification) {
    if (sbn.packageName == packageName) return
    val n = sbn.notification
    if (n.flags and Notification.FLAG_GROUP_SUMMARY != 0) return
    val e = n.extras
    val text = listOf(Notification.EXTRA_TITLE, Notification.EXTRA_TEXT, Notification.EXTRA_BIG_TEXT)
      .mapNotNull { e.getCharSequence(it)?.toString()?.takeIf(String::isNotBlank) }
      .distinct()
      .joinToString(" · ")
    val payment = PaymentParser.parse(text) ?: return
    val id = PaymentStore.add(this, payment, sbn.postTime, sbn.packageName, text) ?: return
    remind(this, id, payment)
  }

  companion object {
    private const val CHANNEL = "detected_payments"

    fun notificationId(id: String) = id.hashCode()

    fun remind(ctx: Context, id: String, p: DetectedPayment) {
      val nm = NotificationManagerCompat.from(ctx)
      if (!nm.areNotificationsEnabled()) return
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        nm.createNotificationChannel(
          NotificationChannel(CHANNEL, "Detected payments", NotificationManager.IMPORTANCE_DEFAULT),
        )
      }
      val launch = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: return
      val tap = PendingIntent.getActivity(ctx, 0, launch, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
      val rupees = NumberFormat.getCurrencyInstance(Locale("en", "IN")).format(p.amountPaise / 100.0)
      val title = if (p.payee != null) "$rupees to ${p.payee}" else "$rupees paid"
      val notification = NotificationCompat.Builder(ctx, CHANNEL)
        .setSmallIcon(ctx.applicationInfo.icon)
        .setContentTitle(title)
        .setContentText("Tap to add it to Budgeter")
        .setContentIntent(tap)
        .setAutoCancel(true)
        .build()
      try {
        nm.notify(notificationId(id), notification)
      } catch (_: SecurityException) {
        // POST_NOTIFICATIONS was denied; the payment still waits in the app.
      }
    }
  }
}
