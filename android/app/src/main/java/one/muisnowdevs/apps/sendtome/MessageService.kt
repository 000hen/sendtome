package one.muisnowdevs.apps.sendtome

import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import one.muisnowdevs.apps.sendtome.data.Message
import one.muisnowdevs.apps.sendtome.data.MessageDatabase

class MessageService : FirebaseMessagingService() {
    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        val title = remoteMessage.data["title"] ?: return
        val body = remoteMessage.data["body"] ?: return
        val message = Message(title = title, body = body, receivedAt = remoteMessage.sentTime)
        val id = MessageDatabase.get(this).messages().insert(message)
        MessageNotifications(this).show(message.copy(id = id))
    }
}
