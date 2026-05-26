package com.cipherchat.device;

import com.cipherchat.device.dto.RegisterDeviceRequest;
import com.cipherchat.user.User;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class DeviceServiceTest {

    private final DeviceRepository deviceRepository = mock(DeviceRepository.class);
    private final DeviceKeyAuditRepository auditRepository = mock(DeviceKeyAuditRepository.class);
    private final DeviceService service = new DeviceService(deviceRepository, auditRepository);

    @Test
    void registerDeviceRejectsDuplicateFingerprintForUser() {
        User user = user(UUID.randomUUID());
        RegisterDeviceRequest req = registerRequest("fingerprint");
        when(deviceRepository.existsByUserIdAndFingerprint(user.getId(), "fingerprint")).thenReturn(true);

        assertThatThrownBy(() -> service.registerDevice(user, req))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("already registered");

        verify(deviceRepository, never()).save(any());
        verifyNoInteractions(auditRepository);
    }

    @Test
    void registerDeviceStoresDeviceAndAuditEvent() {
        User user = user(UUID.randomUUID());
        RegisterDeviceRequest req = registerRequest("fingerprint");
        when(deviceRepository.save(any(Device.class))).thenAnswer(invocation -> {
            Device device = invocation.getArgument(0);
            ReflectionTestUtils.setField(device, "id", UUID.randomUUID());
            return device;
        });

        Device device = service.registerDevice(user, req);

        assertThat(device.getUser()).isSameAs(user);
        assertThat(device.getDeviceName()).isEqualTo("Laptop");
        assertThat(device.getDeviceType()).isEqualTo("WEB");
        assertThat(device.getIdentitySigningPublicKey()).isEqualTo("signing");
        assertThat(device.getIdentityDhPublicKey()).isEqualTo("dh");
        assertThat(device.getFingerprint()).isEqualTo("fingerprint");
        assertThat(device.getLastSeenAt()).isNotNull();
        verify(auditRepository).save(argThat(audit ->
                audit.getUser() == user
                        && audit.getDevice() == device
                        && audit.getEventType().equals("DEVICE_REGISTERED")
                        && audit.getOldFingerprint() == null
                        && audit.getNewFingerprint().equals("fingerprint")
        ));
    }

    @Test
    void revokeDeviceMarksRevokedAndAudits() {
        UUID userId = UUID.randomUUID();
        UUID deviceId = UUID.randomUUID();
        User user = user(userId);
        Device device = new Device();
        ReflectionTestUtils.setField(device, "id", deviceId);
        device.setUser(user);
        device.setFingerprint("fingerprint");
        when(deviceRepository.findByIdAndUserId(deviceId, userId)).thenReturn(Optional.of(device));

        service.revokeDevice(deviceId, userId);

        assertThat(device.getRevokedAt()).isNotNull();
        verify(deviceRepository).save(device);
        verify(auditRepository).save(argThat(audit ->
                audit.getEventType().equals("DEVICE_REVOKED")
                        && audit.getOldFingerprint().equals("fingerprint")
                        && audit.getNewFingerprint() == null
        ));
    }

    private static RegisterDeviceRequest registerRequest(String fingerprint) {
        return new RegisterDeviceRequest("Laptop", "WEB", "signing", "dh", fingerprint, null);
    }

    private static User user(UUID id) {
        User user = new User();
        ReflectionTestUtils.setField(user, "id", id);
        user.setUsername("alice");
        user.setUserTag("alice");
        user.setEmail("alice@example.com");
        user.setPasswordHash("hash");
        return user;
    }
}
