package com.cipherchat.device;

import com.cipherchat.device.dto.*;
import com.cipherchat.realtime.RealtimeMessagePublisher;
import com.cipherchat.user.User;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class DeviceService {

    private final DeviceRepository deviceRepository;
    private final DeviceKeyAuditRepository deviceKeyAuditRepository;

    @Autowired
    @Lazy
    private RealtimeMessagePublisher realtimePublisher;

    public DeviceService(DeviceRepository deviceRepository,
                         DeviceKeyAuditRepository deviceKeyAuditRepository) {
        this.deviceRepository = deviceRepository;
        this.deviceKeyAuditRepository = deviceKeyAuditRepository;
    }

    @Transactional
    public Device registerDevice(User user, RegisterDeviceRequest req) {
        if (deviceRepository.existsByUserIdAndFingerprint(user.getId(), req.fingerprint())) {
            throw new IllegalArgumentException("Device with this fingerprint already registered");
        }

        Device device = new Device();
        device.setUser(user);
        device.setDeviceName(req.deviceName());
        device.setDeviceType(req.deviceType());
        device.setIdentitySigningPublicKey(req.identitySigningPublicKey());
        device.setIdentityDhPublicKey(req.identityDhPublicKey());
        device.setFingerprint(req.fingerprint());
        device.setLastSeenAt(Instant.now());
        device = deviceRepository.save(device);

        auditEvent(user, device, "DEVICE_REGISTERED", null, req.fingerprint());

        return device;
    }

    @Transactional
    public void revokeDevice(UUID deviceId, UUID userId) {
        Device device = deviceRepository.findByIdAndUserId(deviceId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Device not found"));
        device.setRevokedAt(Instant.now());
        deviceRepository.save(device);
        auditEvent(device.getUser(), device, "DEVICE_REVOKED", device.getFingerprint(), null);
    }

    public List<Device> getDeviceEntitiesForUser(UUID userId) {
        return deviceRepository.findByUserIdAndRevokedAtIsNull(userId);
    }

    public List<DeviceResponse> getActiveDevicesForUser(UUID userId) {
        return getDeviceEntitiesForUser(userId)
                .stream()
                .map(DeviceResponse::from)
                .toList();
    }

    public List<DeviceResponse> getMyDevices(UUID userId) {
        return getActiveDevicesForUser(userId);
    }

    public Device getDeviceById(UUID deviceId) {
        return deviceRepository.findById(deviceId)
                .orElseThrow(() -> new IllegalArgumentException("Device not found: " + deviceId));
    }

    public void assertDeviceBelongsToUser(UUID deviceId, UUID userId) {
        deviceRepository.findByIdAndUserId(deviceId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Device not found"));
    }

    public void touchLastSeen(UUID deviceId) {
        deviceRepository.findById(deviceId).ifPresent(d -> {
            d.setLastSeenAt(Instant.now());
            deviceRepository.save(d);
        });
    }

    private void auditEvent(User user, Device device, String eventType, String oldFp, String newFp) {
        DeviceKeyAudit audit = new DeviceKeyAudit();
        audit.setUser(user);
        audit.setDevice(device);
        audit.setEventType(eventType);
        audit.setOldFingerprint(oldFp);
        audit.setNewFingerprint(newFp);
        deviceKeyAuditRepository.save(audit);
    }
}
