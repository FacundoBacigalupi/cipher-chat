package com.cipherchat.device;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface DeviceKeyAuditRepository extends JpaRepository<DeviceKeyAudit, UUID> {}
