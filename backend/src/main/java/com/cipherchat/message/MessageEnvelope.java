package com.cipherchat.message;

import com.cipherchat.conversation.Conversation;
import com.cipherchat.device.Device;
import com.cipherchat.user.User;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@Entity
@Table(name = "message_envelopes")
public class MessageEnvelope {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "message_id", nullable = false)
    private Message message;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "conversation_id", nullable = false)
    private Conversation conversation;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "sender_user_id", nullable = false)
    private User senderUser;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "sender_device_id", nullable = false)
    private Device senderDevice;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "recipient_user_id", nullable = false)
    private User recipientUser;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "recipient_device_id")
    private Device recipientDevice;

    @Column(name = "is_history", nullable = false)
    private boolean isHistory = false;

    @Column(name = "protocol_version", nullable = false)
    private int protocolVersion;

    @Column(name = "session_id", nullable = false)
    private UUID sessionId;

    @Column(name = "header_json", nullable = false, columnDefinition = "jsonb")
    @JdbcTypeCode(SqlTypes.JSON)
    private Map<String, Object> headerJson;

    @Column(nullable = false)
    private String nonce;

    @Column(nullable = false, columnDefinition = "text")
    private String ciphertext;

    @Column(nullable = false, length = 80)
    private String algorithm;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "delivered_at")
    private Instant deliveredAt;

    @Column(name = "read_at")
    private Instant readAt;

    public MessageEnvelope() {}

    public UUID getId() { return id; }
    public Message getMessage() { return message; }
    public void setMessage(Message m) { this.message = m; }
    public Conversation getConversation() { return conversation; }
    public void setConversation(Conversation c) { this.conversation = c; }
    public User getSenderUser() { return senderUser; }
    public void setSenderUser(User u) { this.senderUser = u; }
    public Device getSenderDevice() { return senderDevice; }
    public void setSenderDevice(Device d) { this.senderDevice = d; }
    public User getRecipientUser() { return recipientUser; }
    public void setRecipientUser(User u) { this.recipientUser = u; }
    public Device getRecipientDevice() { return recipientDevice; }
    public void setRecipientDevice(Device d) { this.recipientDevice = d; }
    public int getProtocolVersion() { return protocolVersion; }
    public void setProtocolVersion(int v) { this.protocolVersion = v; }
    public UUID getSessionId() { return sessionId; }
    public void setSessionId(UUID id) { this.sessionId = id; }
    public Map<String, Object> getHeaderJson() { return headerJson; }
    public void setHeaderJson(Map<String, Object> h) { this.headerJson = h; }
    public String getNonce() { return nonce; }
    public void setNonce(String n) { this.nonce = n; }
    public String getCiphertext() { return ciphertext; }
    public void setCiphertext(String c) { this.ciphertext = c; }
    public String getAlgorithm() { return algorithm; }
    public void setAlgorithm(String a) { this.algorithm = a; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getDeliveredAt() { return deliveredAt; }
    public void setDeliveredAt(Instant t) { this.deliveredAt = t; }
    public Instant getReadAt() { return readAt; }
    public void setReadAt(Instant t) { this.readAt = t; }
    public boolean isHistory() { return isHistory; }
    public void setHistory(boolean h) { this.isHistory = h; }
}
