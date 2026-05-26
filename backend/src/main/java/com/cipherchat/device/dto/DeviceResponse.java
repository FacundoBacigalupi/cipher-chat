package com.cipherchat.device.dto;

import com.cipherchat.device.Device;
import java.time.Instant;
import java.util.UUID;

public record DeviceResponse(
    UUID id,
    UUID userId,
    String deviceName,
    String deviceType,
    String identitySigningPublicKey,
    String identityDhPublicKey,
    String fingerprint,
    Instant createdAt,
    Instant lastSeenAt
) {
    public static DeviceResponse from(Device d) {
        return new DeviceResponse(
            d.getId(),
            d.getUser().getId(),
            d.getDeviceName(),
            d.getDeviceType(),
            d.getIdentitySigningPublicKey(),
            d.getIdentityDhPublicKey(),
            d.getFingerprint(),
            d.getCreatedAt(),
            d.getLastSeenAt()
        );
    }
}
