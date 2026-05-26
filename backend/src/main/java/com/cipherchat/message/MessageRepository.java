package com.cipherchat.message;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Repository
public interface MessageRepository extends JpaRepository<Message, UUID> {

    @Query("""
        SELECT m FROM Message m
        WHERE m.conversation.id = :conversationId
          AND m.deletedAt IS NULL
        ORDER BY m.createdAt DESC
        """)
    List<Message> findLatestByConversation(UUID conversationId, Pageable pageable);

    @Query("""
        SELECT m FROM Message m
        WHERE m.conversation.id = :conversationId
          AND m.deletedAt IS NULL
          AND m.createdAt < :before
        ORDER BY m.createdAt DESC
        """)
    List<Message> findByConversationBefore(UUID conversationId, Instant before, Pageable pageable);

    @Query("SELECT m FROM Message m WHERE m.expiresAt < :now AND m.deletedAt IS NULL")
    List<Message> findExpired(Instant now);
}
