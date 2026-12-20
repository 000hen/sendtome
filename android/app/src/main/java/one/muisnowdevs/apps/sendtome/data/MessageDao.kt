package one.muisnowdevs.apps.sendtome.data

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface MessageDao {
    @Query("SELECT * FROM messages ORDER BY receivedAt DESC")
    fun observeAll(): Flow<List<Message>>

    @Insert
    fun insert(message: Message): Long

    @Query("DELETE FROM messages WHERE id = :id")
    suspend fun delete(id: Long)
}
