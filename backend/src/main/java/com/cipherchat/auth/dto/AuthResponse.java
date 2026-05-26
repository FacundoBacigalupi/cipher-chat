package com.cipherchat.auth.dto;

import com.cipherchat.device.dto.DeviceResponse;
import com.cipherchat.user.dto.UserResponse;
import java.util.List;

public record AuthResponse(
    String accessToken,
    String refreshToken,
    UserResponse user,
    DeviceResponse device,
    List<DeviceResponse> registeredDevices
) {}
