package one.muisnowdevs.apps.sendtome

import android.app.Notification
import android.app.NotificationManager
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class MessageService : FirebaseMessagingService() {
    override fun onMessageReceived(message: RemoteMessage) {
        val content = message.notification ?: return
        val notification = Notification.Builder(this, getString(R.string.channel_id))
            .setSmallIcon(android.R.drawable.ic_dialog_email)
            .setContentTitle(content.title)
            .setContentText(content.body)
            .setStyle(Notification.BigTextStyle().bigText(content.body))
            .setAutoCancel(true)
            .build()
        getSystemService(NotificationManager::class.java)
            .notify(System.currentTimeMillis().toInt(), notification)
    }
}
