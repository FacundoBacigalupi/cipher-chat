package com.cipherchat.auth;

import com.cipherchat.auth.dto.*;
import com.cipherchat.device.Device;
import com.cipherchat.device.DeviceService;
import com.cipherchat.device.dto.DeviceResponse;
import com.cipherchat.device.dto.RegisterDeviceRequest;
import com.cipherchat.user.User;
import com.cipherchat.user.UserRepository;
import com.cipherchat.user.dto.UserResponse;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.List;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final DeviceService deviceService;
    private final JwtService jwtService;
    private final RefreshTokenService refreshTokenService;
    private final PasswordEncoder passwordEncoder;
    private final PasswordPolicyService passwordPolicyService;

    public AuthService(UserRepository userRepository,
                       DeviceService deviceService,
                       JwtService jwtService,
                       RefreshTokenService refreshTokenService,
                       PasswordEncoder passwordEncoder,
                       PasswordPolicyService passwordPolicyService) {
        this.userRepository = userRepository;
        this.deviceService = deviceService;
        this.jwtService = jwtService;
        this.refreshTokenService = refreshTokenService;
        this.passwordEncoder = passwordEncoder;
        this.passwordPolicyService = passwordPolicyService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        passwordPolicyService.validate(req.username(), req.password());

        if (userRepository.existsByEmail(req.email())) {
            throw new IllegalArgumentException("Email already registered");
        }

        User user = new User();
        user.setUsername(req.username());
        user.setUserTag(generateUniqueTag(req.username()));
        user.setEmail(req.email());
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        if (req.historyDhPublicKey() != null && !req.historyDhPublicKey().isBlank()) {
            user.setHistoryDhPublicKey(req.historyDhPublicKey());
        }
        user = userRepository.save(user);

        RegisterDeviceRequest deviceReq = new RegisterDeviceRequest(
            req.deviceName(), req.deviceType(),
            req.identitySigningPublicKey(), req.identityDhPublicKey(),
            req.fingerprint(), null
        );
        Device device = deviceService.registerDevice(user, deviceReq);

        String accessToken = jwtService.generateAccessToken(user, device.getId());
        String refreshToken = refreshTokenService.createRefreshToken(user, device);

        return new AuthResponse(accessToken, refreshToken, UserResponse.from(user), DeviceResponse.from(device), null);
    }

    public AuthResponse login(LoginRequest req) {
        User user = userRepository.findByEmail(req.email())
                .orElseThrow(() -> new IllegalArgumentException("Invalid credentials"));

        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid credentials");
        }
        if (!user.isEnabled()) {
            throw new IllegalArgumentException("Account disabled");
        }

        user.setUpdatedAt(Instant.now());
        userRepository.save(user);

        List<DeviceResponse> devices = deviceService.getActiveDevicesForUser(user.getId());

        String accessToken = jwtService.generateAccessToken(user, null);
        String refreshToken = refreshTokenService.createRefreshToken(user, null);

        return new AuthResponse(accessToken, refreshToken, UserResponse.from(user), null, devices);
    }

    @Transactional
    public AuthResponse refresh(String rawToken) {
        RefreshToken old = refreshTokenService.validateAndRotate(rawToken);
        User user = old.getUser();
        Device device = old.getDevice();

        String accessToken = jwtService.generateAccessToken(user, device != null ? device.getId() : null);
        String newRefreshToken = refreshTokenService.createRefreshToken(user, device);

        return new AuthResponse(accessToken, newRefreshToken, UserResponse.from(user), null, null);
    }

    @Transactional
    public void logout(String rawToken) {
        refreshTokenService.revokeByTokenHash(rawToken);
    }

    private static final SecureRandom RANDOM = new SecureRandom();

    private String generateUniqueTag(String username) {
        String base = username.toLowerCase().replaceAll("[^a-z0-9]", "");
        if (base.isBlank()) base = "user";
        if (base.length() > 20) base = base.substring(0, 20);
        for (int i = 0; i < 10; i++) {
            String candidate = base + String.format("%06d", RANDOM.nextInt(1_000_000));
            if (userRepository.findByUserTagIgnoreCase(candidate).isEmpty()) {
                return candidate;
            }
        }
        // Fallback: extremely unlikely to reach here
        return base + System.currentTimeMillis();
    }
}
