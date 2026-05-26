package com.cipherchat.verification;

import com.cipherchat.security.CurrentUser;
import com.cipherchat.verification.dto.VerificationStatusResponse;
import com.cipherchat.verification.dto.VerifyUserRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/verifications")
public class UserVerificationController {

    private final UserVerificationService service;

    public UserVerificationController(UserVerificationService service) {
        this.service = service;
    }

    @GetMapping("/{userId}")
    public ResponseEntity<VerificationStatusResponse> getStatus(
            @AuthenticationPrincipal CurrentUser currentUser,
            @PathVariable UUID userId) {
        return ResponseEntity.ok(service.getStatus(currentUser.getUserId(), userId));
    }

    @PutMapping("/{userId}")
    public ResponseEntity<VerificationStatusResponse> verify(
            @AuthenticationPrincipal CurrentUser currentUser,
            @PathVariable UUID userId,
            @Valid @RequestBody VerifyUserRequest req) {
        return ResponseEntity.ok(service.verify(currentUser.getUserId(), userId, req.fingerprint()));
    }
}
