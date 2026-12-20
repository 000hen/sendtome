package one.muisnowdevs.apps.sendtome.ui

import android.text.format.DateUtils
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.TextView
import one.muisnowdevs.apps.sendtome.R
import one.muisnowdevs.apps.sendtome.data.Message

class MessageAdapter : BaseAdapter() {
    private var messages = emptyList<Message>()

    fun submit(messages: List<Message>) {
        this.messages = messages
        notifyDataSetChanged()
    }

    override fun getCount() = messages.size
    override fun getItem(position: Int) = messages[position]
    override fun getItemId(position: Int) = messages[position].id
    override fun hasStableIds() = true

    override fun getView(position: Int, convertView: View?, parent: ViewGroup): View {
        val view = convertView
            ?: LayoutInflater.from(parent.context).inflate(R.layout.item_message, parent, false)
        val message = messages[position]
        view.findViewById<TextView>(R.id.title).text = message.title
        view.findViewById<TextView>(R.id.body).text = message.body
        view.findViewById<TextView>(R.id.time).text = DateUtils.formatDateTime(
            parent.context,
            message.receivedAt,
            DateUtils.FORMAT_SHOW_DATE or DateUtils.FORMAT_SHOW_TIME or DateUtils.FORMAT_ABBREV_ALL,
        )
        return view
    }
}
