package com.cipherchat.message;

import com.cipherchat.conversation.Conversation;
import com.cipherchat.device.Device;
import com.cipherchat.user.User;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "messages")
public class Message {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "conversation_id", nullable = false)
    private Conversation conversation;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "sender_user_id", nullable = false)
    private User senderUser;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "sender_device_id", nullable = false)
    private Device senderDevice;

    @Column(name = "client_message_id", nullable = false)
    private UUID clientMessageId;

    @Column(name = "message_type", nullable = false, length = 40)
    private String messageType = "TEXT";

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "expires_at")
    private Instant expiresAt;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    public Message() {}

    public UUID getId() { return id; }
    public Conversation getConversation() { return conversation; }
    public void setConversation(Conversation conversation) { this.conversation = conversation; }
    public User getSenderUser() { return senderUser; }
    public void setSenderUser(User u) { this.senderUser = u; }
    public Device getSenderDevice() { return senderDevice; }
    public void setSenderDevice(Device d) { this.senderDevice = d; }
    public UUID getClientMessageId() { return clientMessageId; }
    public void setClientMessageId(UUID id) { this.clientMessageId = id; }
    public String getMessageType() { return messageType; }
    public void setMessageType(String t) { this.messageType = t; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getExpiresAt() { return expiresAt; }
    public void setExpiresAt(Instant t) { this.expiresAt = t; }
    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant t) { this.deletedAt = t; }
}
