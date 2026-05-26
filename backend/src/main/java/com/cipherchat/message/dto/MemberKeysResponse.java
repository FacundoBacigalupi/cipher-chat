package com.cipherchat.message.dto;

import java.util.List;
import java.util.UUID;

public record MemberKeysResponse(
    List<DeviceKeyInfo> devices,
    List<UserHistoryKeyInfo> historyKeys
) {
    public record DeviceKeyInfo(UUID deviceId, UUID userId, String dhPublicKey) {}
    public record UserHistoryKeyInfo(UUID userId, String historyDhPublicKey) {}
}
