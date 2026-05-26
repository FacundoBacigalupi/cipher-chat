package com.cipherchat.device;

import com.cipherchat.device.dto.*;
import com.cipherchat.security.CurrentUser;
import com.cipherchat.user.User;
import com.cipherchat.user.UserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/devices")
public class DeviceController {

    private final DeviceService deviceService;
    private final DeviceVerificationService verificationService;
    private final UserService userService;

    public DeviceController(DeviceService deviceService,
                            DeviceVerificationService verificationService,
                            UserService userService) {
        this.deviceService = deviceService;
        this.verificationService = verificationService;
        this.userService = userService;
    }

    @PostMapping
    public ResponseEntity<DeviceResponse> addDevice(
            @AuthenticationPrincipal CurrentUser currentUser,
            @Valid @RequestBody RegisterDeviceRequest req) {
        if (!deviceService.getActiveDevicesForUser(currentUser.getUserId()).isEmpty()) {
            verificationService.verifyAndConsume(currentUser.getUserId(), req.verificationCode());
        }
        User user = userService.getById(currentUser.getUserId());
        Device device = deviceService.registerDevice(user, req);
        return ResponseEntity.ok(DeviceResponse.from(device));
    }


    @PostMapping("/verification-code")
    public ResponseEntity<DeviceVerificationCodeResponse> requestVerificationCode(
            @AuthenticationPrincipal CurrentUser currentUser) {
        String devCode = verificationService.sendCode(currentUser.getUserId());
        return ResponseEntity.ok(new DeviceVerificationCodeResponse("Verification code sent", devCode));
    }

    @GetMapping("/me")
    public ResponseEntity<List<DeviceResponse>> myDevices(@AuthenticationPrincipal CurrentUser currentUser) {
        return ResponseEntity.ok(deviceService.getMyDevices(currentUser.getUserId()));
    }

    @DeleteMapping("/{deviceId}")
    public ResponseEntity<Void> revokeDevice(
            @PathVariable UUID deviceId,
            @AuthenticationPrincipal CurrentUser currentUser,
            @Valid @RequestBody(required = false) RevokeDeviceRequest req) {
        deviceService.assertDeviceBelongsToUser(deviceId, currentUser.getUserId());
        verificationService.verifyAndConsume(
                currentUser.getUserId(),
                req != null ? req.verificationCode() : null
        );
        deviceService.revokeDevice(deviceId, currentUser.getUserId());
        return ResponseEntity.noContent().build();
    }
}
