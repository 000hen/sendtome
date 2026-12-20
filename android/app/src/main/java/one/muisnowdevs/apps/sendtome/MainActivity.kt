package one.muisnowdevs.apps.sendtome

import android.Manifest
import android.app.AlertDialog
import android.content.ClipData
import android.content.ClipboardManager
import android.os.Build
import android.os.Bundle
import android.view.ContextMenu
import android.view.MenuItem
import android.view.View
import android.widget.AdapterView
import android.widget.ListView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.google.firebase.messaging.FirebaseMessaging
import kotlinx.coroutines.launch
import one.muisnowdevs.apps.sendtome.data.Message
import one.muisnowdevs.apps.sendtome.data.MessageDatabase
import one.muisnowdevs.apps.sendtome.ui.MessageAdapter

const val TOPIC = "message"

private const val MENU_COPY = 1
private const val MENU_DELETE = 2

class MainActivity : ComponentActivity() {
    private val dao by lazy { MessageDatabase.get(this).messages() }
    private val adapter = MessageAdapter()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        val status = findViewById<TextView>(R.id.status)
        val list = findViewById<ListView>(R.id.messages)
        list.adapter = adapter
        list.emptyView = findViewById(R.id.empty)
        registerForContextMenu(list)

        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                dao.observeAll().collect(adapter::submit)
            }
        }

        MessageNotifications(this).createChannel()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 0)
        }

        FirebaseMessaging.getInstance().subscribeToTopic(TOPIC).addOnCompleteListener { task ->
            status.setText(if (task.isSuccessful) R.string.status_subscribed else R.string.status_failed)
        }
    }

    override fun onCreateContextMenu(menu: ContextMenu, view: View, menuInfo: ContextMenu.ContextMenuInfo?) {
        menu.add(0, MENU_COPY, 0, R.string.copy)
        menu.add(0, MENU_DELETE, 1, R.string.delete)
    }

    override fun onContextItemSelected(item: MenuItem): Boolean {
        val position = (item.menuInfo as AdapterView.AdapterContextMenuInfo).position
        val message = adapter.getItem(position)
        when (item.itemId) {
            MENU_COPY -> copy(message)
            MENU_DELETE -> confirmDelete(message)
            else -> return super.onContextItemSelected(item)
        }
        return true
    }

    private fun copy(message: Message) {
        getSystemService(ClipboardManager::class.java)
            .setPrimaryClip(ClipData.newPlainText(message.title, message.body))
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            Toast.makeText(this, R.string.copied, Toast.LENGTH_SHORT).show()
        }
    }

    private fun confirmDelete(message: Message) {
        AlertDialog.Builder(this)
            .setMessage(R.string.delete_confirm)
            .setPositiveButton(R.string.delete) { _, _ ->
                lifecycleScope.launch { dao.delete(message.id) }
            }
            .setNegativeButton(android.R.string.cancel, null)
            .show()
    }
}
