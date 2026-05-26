package com.cipherchat.conversation;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ConversationRepository extends JpaRepository<Conversation, UUID> {

    @Query("""
        SELECT c FROM Conversation c
        JOIN ConversationMember m1 ON m1.conversation = c AND m1.user.id = :userId1
        JOIN ConversationMember m2 ON m2.conversation = c AND m2.user.id = :userId2
        WHERE c.type = 'DIRECT'
        """)
    Optional<Conversation> findDirectBetween(UUID userId1, UUID userId2);

    @Query("""
        SELECT c FROM Conversation c
        JOIN ConversationMember m ON m.conversation = c AND m.user.id = :userId
        WHERE m.leftAt IS NULL
        ORDER BY c.createdAt DESC
        """)
    List<Conversation> findByMemberUserId(UUID userId);
}
