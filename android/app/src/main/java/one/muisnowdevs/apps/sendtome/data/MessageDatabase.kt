package one.muisnowdevs.apps.sendtome.data

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(entities = [Message::class], version = 1, exportSchema = false)
abstract class MessageDatabase : RoomDatabase() {
    abstract fun messages(): MessageDao

    companion object {
        @Volatile
        private var instance: MessageDatabase? = null

        fun get(context: Context): MessageDatabase = instance ?: synchronized(this) {
            instance ?: Room.databaseBuilder(context.applicationContext, MessageDatabase::class.java, "messages.db")
                .build()
                .also { instance = it }
        }
    }
}
