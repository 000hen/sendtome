package one.muisnowdevs.apps.sendtome

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import one.muisnowdevs.apps.sendtome.data.Message

class MessageNotifications(private val context: Context) {
    private val manager = context.getSystemService(NotificationManager::class.java)
    private val channelId = context.getString(R.string.channel_id)

    fun createChannel() {
        val channel = NotificationChannel(
            channelId,
            context.getString(R.string.channel_name),
            NotificationManager.IMPORTANCE_HIGH,
        )
        manager.createNotificationChannel(channel)
    }

    fun show(message: Message) {
        val openApp = PendingIntent.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE,
        )
        val notification = Notification.Builder(context, channelId)
            .setSmallIcon(android.R.drawable.ic_dialog_email)
            .setContentTitle(message.title)
            .setContentText(message.body)
            .setStyle(Notification.BigTextStyle().bigText(message.body))
            .setWhen(message.receivedAt)
            .setShowWhen(true)
            .setContentIntent(openApp)
            .setAutoCancel(true)
            .build()
        manager.notify(message.id.toInt(), notification)
    }
}
