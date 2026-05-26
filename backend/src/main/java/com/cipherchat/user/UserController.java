package com.cipherchat.user;

import com.cipherchat.device.DeviceService;
import com.cipherchat.device.dto.DeviceResponse;
import com.cipherchat.security.CurrentUser;
import com.cipherchat.user.dto.ChangePasswordRequest;
import com.cipherchat.user.dto.UpdateAvatarRequest;
import com.cipherchat.user.dto.UpdateProfileRequest;
import com.cipherchat.user.dto.UpdateStatusRequest;
import com.cipherchat.user.dto.UserResponse;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;
    private final DeviceService deviceService;

    public UserController(UserService userService, DeviceService deviceService) {
        this.userService = userService;
        this.deviceService = deviceService;
    }

    @GetMapping("/search")
    public ResponseEntity<List<UserResponse>> search(
            @RequestParam(required = false) String query,
            @RequestParam(required = false, name = "q") String q) {
        return ResponseEntity.ok(userService.search(query != null ? query : q));
    }

    @GetMapping("/{userId}")
    public ResponseEntity<UserResponse> getUser(@PathVariable UUID userId) {
        return ResponseEntity.ok(userService.getPublicProfile(userId));
    }

    @GetMapping("/{userId}/devices")
    public ResponseEntity<List<DeviceResponse>> getUserDevices(@PathVariable UUID userId) {
        return ResponseEntity.ok(deviceService.getActiveDevicesForUser(userId));
    }

    @PutMapping("/me/avatar")
    public ResponseEntity<UserResponse> updateAvatar(
            @AuthenticationPrincipal CurrentUser currentUser,
            @Valid @RequestBody UpdateAvatarRequest req) {
        return ResponseEntity.ok(userService.updateAvatar(currentUser.getUserId(), req.avatarDataUrl()));
    }

    @PutMapping("/me/profile")
    public ResponseEntity<UserResponse> updateProfile(
            @AuthenticationPrincipal CurrentUser currentUser,
            @Valid @RequestBody UpdateProfileRequest req) {
        return ResponseEntity.ok(userService.updateProfile(currentUser.getUserId(), req));
    }

    @PutMapping("/me/password")
    public ResponseEntity<Void> changePassword(
            @AuthenticationPrincipal CurrentUser currentUser,
            @Valid @RequestBody ChangePasswordRequest req) {
        userService.changePassword(currentUser.getUserId(), req.currentPassword(), req.newPassword());
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/me/status")
    public ResponseEntity<UserResponse> updateStatus(
            @AuthenticationPrincipal CurrentUser currentUser,
            @Valid @RequestBody UpdateStatusRequest req) {
        return ResponseEntity.ok(userService.updateStatus(currentUser.getUserId(), req.presenceStatus()));
    }
}
