package com.cipherchat.device;

import com.cipherchat.user.User;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "device_key_audit")
public class DeviceKeyAudit {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "device_id", nullable = false)
    private Device device;

    @Column(name = "event_type", nullable = false, length = 80)
    private String eventType;

    @Column(name = "old_fingerprint")
    private String oldFingerprint;

    @Column(name = "new_fingerprint")
    private String newFingerprint;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public DeviceKeyAudit() {}

    public UUID getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public Device getDevice() { return device; }
    public void setDevice(Device device) { this.device = device; }
    public String getEventType() { return eventType; }
    public void setEventType(String eventType) { this.eventType = eventType; }
    public String getOldFingerprint() { return oldFingerprint; }
    public void setOldFingerprint(String f) { this.oldFingerprint = f; }
    public String getNewFingerprint() { return newFingerprint; }
    public void setNewFingerprint(String f) { this.newFingerprint = f; }
    public Instant getCreatedAt() { return createdAt; }
}
