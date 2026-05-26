package com.cipherchat.device;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface DeviceRepository extends JpaRepository<Device, UUID> {
    List<Device> findByUserIdAndRevokedAtIsNull(UUID userId);
    Optional<Device> findByIdAndUserId(UUID id, UUID userId);
    boolean existsByUserIdAndFingerprint(UUID userId, String fingerprint);
}
